// frontend/src/components/HealthCompanion.jsx
import React, { useState, useEffect, useRef } from "react";
import { postCompanionChat, getCompanionProfile, updateCompanionProfile } from "../utils/api";

export default function HealthCompanion({ user }) {
  const [profile, setProfile] = useState({
    pregnancy_status: "Pregnant",
    pregnancy_trimester: "Third",
    medical_history: "",
    current_medications: "",
    allergies: "",
    existing_health_conditions: "",
    food_preferences: ""
  });

  const [activeSubTab, setActiveSubTab] = useState("chat"); // "chat" | "profile"
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);

  // Profile Form States
  const [profileForm, setProfileForm] = useState({ ...profile });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);

  // Emergency Modal State
  const [emergencyWarning, setEmergencyWarning] = useState(null);
  const [emergencyAcknowledged, setEmergencyAcknowledged] = useState(true);

  const messagesEndRef = useRef(null);

  // Fetch updated user profile parameters on mount
  useEffect(() => {
    async function fetchProfile() {
      try {
        const data = await getCompanionProfile(user?.user_id);
        if (data) {
          setProfile(data);
          setProfileForm(data);
        }
      } catch (err) {
        console.error("Failed to load clinical profile:", err);
      }
    }
    if (user?.user_id) {
      fetchProfile();
    }
  }, [user]);

  // Retrieve cached chat messages from localStorage if available
  useEffect(() => {
    const key = `heralink_companion_chat_${user?.user_id}`;
    const cached = localStorage.getItem(key);
    if (cached) {
      try {
        setMessages(JSON.parse(cached));
      } catch {
        setMessages([]);
      }
    }
  }, [user]);

  // Auto scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;

    if (!emergencyAcknowledged) {
      setError("Please acknowledge the active medical emergency alert before continuing.");
      return;
    }

    // Add user message locally
    const newMsg = { sender: "user", text: trimmedQuery, timestamp: new Date().toISOString() };
    const updatedMessages = [...messages, newMsg];
    setMessages(updatedMessages);
    setQuery("");
    setIsSending(true);
    setError(null);

    // Save user message to localStorage
    const storageKey = `heralink_companion_chat_${user?.user_id}`;
    localStorage.setItem(storageKey, JSON.stringify(updatedMessages));

    try {
      const response = await postCompanionChat(user?.user_id, trimmedQuery);
      
      const aiMsg = {
        sender: "ai",
        text: response.response,
        risk_level: response.risk_level,
        affected_system: response.affected_system,
        specialist: response.specialist,
        emergency_alert: response.emergency_alert,
        timestamp: new Date().toISOString()
      };

      const finalMessages = [...updatedMessages, aiMsg];
      setMessages(finalMessages);
      localStorage.setItem(storageKey, JSON.stringify(finalMessages));

      // Trigger emergency lock overlay if flagged
      if (response.emergency_alert) {
        setEmergencyWarning({
          title: "🚨 CRITICAL CLINICAL ALARM DETECTED",
          message: response.response,
          risk: response.risk_level,
          specialist: response.specialist
        });
        setEmergencyAcknowledged(false);
      }
    } catch (err) {
      setError(
        err.message.includes("Could not reach backend")
          ? "Backend offline. Please start FastAPI to chat with your AI companion."
          : `Failed to communicate with companion: ${err.message}`
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      const resp = await updateCompanionProfile({
        user_id: user?.user_id,
        ...profileForm
      });
      if (resp.status === "success") {
        setProfile(resp.profile);
        setProfileMessage({ type: "success", text: "Clinical history profile updated successfully!" });
      }
    } catch (err) {
      setProfileMessage({ type: "error", text: `Failed to save profile details: ${err.message}` });
    } finally {
      setProfileSaving(false);
    }
  };

  const clearChatHistory = () => {
    setMessages([]);
    localStorage.removeItem(`heralink_companion_chat_${user?.user_id}`);
  };

  return (
    <div className="max-w-4xl space-y-6 relative">
      {/* ── EMERGENCY BLOCK OVERLAY ── */}
      {!emergencyAcknowledged && emergencyWarning && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in">
          <div className="max-w-xl w-full bg-slate-900 border-2 border-red-500 rounded-2xl p-6 shadow-2xl space-y-6 text-center">
            <div className="flex flex-col items-center space-y-2">
              <span className="text-5xl animate-bounce">⚠️</span>
              <h2 className="text-red-500 text-lg font-bold uppercase tracking-widest font-mono">
                {emergencyWarning.title}
              </h2>
            </div>
            
            <div className="bg-red-950/40 p-4 rounded-xl border border-red-900/60 max-h-[300px] overflow-y-auto pr-1">
              <p className="text-slate-200 text-sm leading-relaxed text-left whitespace-pre-line">
                {emergencyWarning.message}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 text-left text-xs bg-slate-950 p-4 rounded-xl border border-slate-850 font-mono">
              <div>
                <span className="text-slate-500 uppercase block text-[9px]">Triage Risk Level</span>
                <span className="text-red-400 font-bold">{emergencyWarning.risk} Risk</span>
              </div>
              <div>
                <span className="text-slate-500 uppercase block text-[9px]">Recommended Care</span>
                <span className="text-cyan-400 font-bold">{emergencyWarning.specialist}</span>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-normal">
              * By clicking acknowledge, you confirm that you have read this emergency triage advice and will seek urgent clinical assistance.
            </p>

            <button
              onClick={() => setEmergencyAcknowledged(true)}
              className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm uppercase rounded-xl transition-all shadow-lg shadow-red-900/20"
            >
              Acknowledge Warning & Unblock Companion
            </button>
          </div>
        </div>
      )}

      {/* ── Sub Header Tab navigation ── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex justify-between items-center flex-wrap gap-4 shadow-xl">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveSubTab("chat")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeSubTab === "chat"
                ? "bg-cyan-950 border border-cyan-800 text-cyan-300"
                : "bg-transparent border border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            💬 Chat Dialogue
          </button>
          <button
            onClick={() => setActiveSubTab("profile")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeSubTab === "profile"
                ? "bg-cyan-950 border border-cyan-800 text-cyan-300"
                : "bg-transparent border border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            📋 Clinical Context Profile
          </button>
        </div>
        {activeSubTab === "chat" && messages.length > 0 && (
          <button
            onClick={clearChatHistory}
            className="text-[10px] text-rose-450 hover:text-rose-350 hover:underline uppercase font-bold tracking-wider mr-2"
          >
            Clear Memory Log
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 bg-rose-950/40 border border-rose-800 text-rose-300 text-xs rounded-xl flex items-center gap-2">
          <span>⚠️</span>
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {/* ── VIEW 1: CHAT DIALOGUE ── */}
      {activeSubTab === "chat" && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl flex flex-col justify-between min-h-[500px]">
          {/* Chat log body */}
          <div className="flex-1 space-y-4 max-h-[450px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
            {messages.length === 0 ? (
              <div className="text-center py-16 space-y-4 max-w-md mx-auto">
                <span className="text-5xl">🩺</span>
                <h3 className="text-slate-200 font-semibold text-sm">HeraLink AI Health Companion</h3>
                <p className="text-slate-500 text-xs leading-relaxed">
                  Welcome to your personalized maternal health helper. This dialogue maintains long-term memory of your conditions, preferences, and symptoms to guide you through pregnancy, postpartum wellness, triage concerns, and clinical checks.
                </p>
                <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850 text-[11px] text-slate-550 italic">
                  * Automatically integrates recent metrics from MaternaWatch, MilkMap compound screenings, and EndoLens screenings.
                </div>
              </div>
            ) : (
              messages.map((m, idx) => {
                const isUser = m.sender === "user";
                return (
                  <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"} space-y-2`}>
                    <div className={`max-w-[85%] rounded-xl p-4 text-xs leading-relaxed space-y-3 ${
                      isUser
                        ? "bg-cyan-950/50 border border-cyan-800/60 text-slate-200"
                        : "bg-slate-950/50 border border-slate-850 text-slate-300"
                    }`}>
                      {/* Message Content */}
                      <div className="whitespace-pre-line select-text">
                        {m.text}
                      </div>

                      {/* AI Clinical Diagnostic Flags */}
                      {!isUser && (m.risk_level || m.affected_system || m.specialist) && (
                        <div className="grid grid-cols-3 gap-2 border-t border-slate-850/80 pt-3 text-[10px] font-mono mt-2">
                          <div>
                            <span className="text-slate-550 block uppercase text-[8px] font-semibold tracking-wider">Clinical Risk</span>
                            <span className={`font-bold ${
                              m.risk_level === "High" ? "text-red-400" : m.risk_level === "Moderate" ? "text-amber-400" : "text-emerald-400"
                            }`}>{m.risk_level || "Low"}</span>
                          </div>
                          <div>
                            <span className="text-slate-550 block uppercase text-[8px] font-semibold tracking-wider">Target System</span>
                            <span className="text-cyan-400 font-bold truncate block">{m.affected_system || "Systemic"}</span>
                          </div>
                          <div>
                            <span className="text-slate-550 block uppercase text-[8px] font-semibold tracking-wider">Referral Specialist</span>
                            <span className="text-purple-400 font-bold truncate block">{m.specialist || "General Physician"}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat input box */}
          <form onSubmit={handleSendMessage} className="mt-4 pt-4 border-t border-slate-850 flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask the health companion about symptoms, vitals, wellness..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-600 focus:ring-1 focus:ring-cyan-600"
              disabled={isSending}
            />
            <button
              type="submit"
              disabled={isSending || !query.trim()}
              className="px-5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
              {isSending ? (
                <span className="h-4.5 w-4.5 rounded-full border-2 border-slate-100 border-t-transparent animate-spin" />
              ) : (
                "Send"
              )}
            </button>
          </form>
        </div>
      )}

      {/* ── VIEW 2: CLINICAL CONTEXT PROFILE ── */}
      {activeSubTab === "profile" && (
        <form onSubmit={handleSaveProfile} className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl space-y-6">
          <div>
            <h3 className="text-slate-100 font-semibold text-sm mb-1">📋 Demographic & Clinical Profile Context</h3>
            <p className="text-slate-500 text-xs">
              Complete your profile coordinates to provide full safety context when generating AI health assessments.
            </p>
          </div>

          {profileMessage && (
            <div className={`p-3 rounded-lg text-xs font-semibold ${
              profileMessage.type === "success" ? "bg-emerald-950/40 border border-emerald-800 text-emerald-300" : "bg-rose-950/40 border border-rose-800 text-rose-300"
            }`}>
              {profileMessage.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pregnancy Status */}
            <div className="space-y-1">
              <label className="text-slate-400 text-xs font-semibold">Pregnancy Status</label>
              <select
                value={profileForm.pregnancy_status}
                onChange={(e) => setProfileForm({ ...profileForm, pregnancy_status: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-600"
              >
                <option value="Not Pregnant">Not Pregnant</option>
                <option value="Pregnant">Pregnant</option>
                <option value="Postpartum">Postpartum</option>
              </select>
            </div>

            {/* Trimester */}
            <div className="space-y-1">
              <label className="text-slate-400 text-xs font-semibold">Trimester (if applicable)</label>
              <select
                value={profileForm.pregnancy_trimester}
                onChange={(e) => setProfileForm({ ...profileForm, pregnancy_trimester: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-600"
              >
                <option value="N/A">N/A</option>
                <option value="First">First Trimester</option>
                <option value="Second">Second Trimester</option>
                <option value="Third">Third Trimester</option>
              </select>
            </div>

            {/* Medical History */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-slate-400 text-xs font-semibold">Medical History</label>
              <textarea
                value={profileForm.medical_history}
                onChange={(e) => setProfileForm({ ...profileForm, medical_history: e.target.value })}
                placeholder="e.g. History of high blood pressure, gestational diabetes, thyroid conditions..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 h-16 focus:outline-none focus:border-cyan-600"
              />
            </div>

            {/* Medications */}
            <div className="space-y-1">
              <label className="text-slate-400 text-xs font-semibold">Current Medications</label>
              <input
                type="text"
                value={profileForm.current_medications}
                onChange={(e) => setProfileForm({ ...profileForm, current_medications: e.target.value })}
                placeholder="e.g. Levothyroxine, Iron supplements..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-600"
              />
            </div>

            {/* Allergies */}
            <div className="space-y-1">
              <label className="text-slate-400 text-xs font-semibold">Allergies</label>
              <input
                type="text"
                value={profileForm.allergies}
                onChange={(e) => setProfileForm({ ...profileForm, allergies: e.target.value })}
                placeholder="e.g. Penicillin, Peanuts, Lactose intolerant..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-600"
              />
            </div>

            {/* Existing Health Conditions */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-slate-400 text-xs font-semibold">Existing Chronic Health Conditions</label>
              <textarea
                value={profileForm.existing_health_conditions}
                onChange={(e) => setProfileForm({ ...profileForm, existing_health_conditions: e.target.value })}
                placeholder="e.g. Asthma, Hypothyroidism, PCOS..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 h-16 focus:outline-none focus:border-cyan-600"
              />
            </div>

            {/* Diet preferences */}
            <div className="space-y-1 md:col-span-2">
              <label className="text-slate-400 text-xs font-semibold">Food & Diet Preferences (optional)</label>
              <input
                type="text"
                value={profileForm.food_preferences}
                onChange={(e) => setProfileForm({ ...profileForm, food_preferences: e.target.value })}
                placeholder="e.g. Vegetarian, South Indian style, low sodium..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-600"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-850">
            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-slate-100 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
            >
              {profileSaving ? (
                <span className="h-4 w-4 rounded-full border-2 border-slate-100 border-t-transparent animate-spin" />
              ) : (
                "Save Profile Changes"
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
