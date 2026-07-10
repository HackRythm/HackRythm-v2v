// frontend/src/components/HybridChat.jsx
import React, { useState } from "react";
import { postHybridChat } from "../utils/api";

export default function HybridChat({ user }) {
  const [query, setQuery] = useState("");
  const [trimester, setTrimester] = useState("third");
  const [useLiveFitData, setUseLiveFitData] = useState(true);
  const [messages, setMessages] = useState([
    {
      sender: "system",
      text: "Welcome to HeraLink Hybrid Chatbot. Ask a question regarding preeclampsia, medication safety, or postpartum sleep hygiene. I will cross-reference your smartwatch telemetry with ACOG & NIH databases.",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [latestReport, setLatestReport] = useState(null);
  const [error, setError] = useState(null);

  async function handleSend(e) {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    const userMsg = query.trim();
    setMessages((prev) => [...prev, { sender: "user", text: userMsg }]);
    setQuery("");
    setIsLoading(true);
    setError(null);

    // Mock live Fit data structure if selected, otherwise passing null triggers backend mock_google_fit.json loader
    const liveFitPayload = useLiveFitData
      ? {
          heart_rate: [{ value: 94 }, { value: 96 }],
          blood_pressure: [{ systolic: 155, diastolic: 100 }],
          sleep_session: [
            {
              start_time: "2026-07-10T22:00:00",
              end_time: "2026-07-11T06:00:00",
              interruptions: [
                { timestamp: "2026-07-11T01:30:00", duration_minutes: 25 },
                { timestamp: "2026-07-11T04:00:00", duration_minutes: 15 },
              ],
            },
          ],
          steps: [{ value: 1500 }],
        }
      : null;

    const chatPayload = {
      user_id: user?.user_id || "demo_mother",
      query: userMsg,
      trimester: trimester,
      latest_payload: liveFitPayload,
    };

    try {
      const response = await postHybridChat(chatPayload);
      
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: response.chatbot_response,
          citations: response.retrieved_context,
          vitals: response.vitals_summary,
          anomaly: response.anomaly_analysis,
        },
      ]);

      if (response.vitals_summary) {
        setLatestReport(response);
      }
    } catch (err) {
      setError(err.message || "Failed to query the Hybrid AI Engine.");
      setMessages((prev) => [
        ...prev,
        { sender: "system", text: `⚠️ Error communicating with HeraLink Core: ${err.message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      
      {/* ── Configuration Dashboard Panel ─────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-widest mb-1.5 font-mono">
            Gestation Trimester
          </label>
          <select
            value={trimester}
            onChange={(e) => setTrimester(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="first">First Trimester</option>
            <option value="second">Second Trimester</option>
            <option value="third">Third Trimester</option>
            <option value="postpartum">Postpartum (4th Trimester)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-widest mb-1.5 font-mono">
            Smartwatch Dataset Source
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setUseLiveFitData(true)}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${
                useLiveFitData
                  ? "bg-cyan-600/20 border-cyan-500 text-cyan-300"
                  : "bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              Live Streaming Fit
            </button>
            <button
              type="button"
              onClick={() => setUseLiveFitData(false)}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${
                !useLiveFitData
                  ? "bg-cyan-600/20 border-cyan-500 text-cyan-300"
                  : "bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              mock_google_fit.json
            </button>
          </div>
        </div>

        <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-850 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">
              Privacy Architecture
            </p>
            <p className="text-xs font-bold text-emerald-400 font-mono mt-0.5">
              🛡️ Zero-Knowledge Edge
            </p>
          </div>
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        </div>
      </div>

      {/* ── Main Chat Area ────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl h-[500px] flex flex-col justify-between">
        
        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
          {messages.map((msg, i) => {
            const isBot = msg.sender === "bot";
            const isSystem = msg.sender === "system";
            const isUser = msg.sender === "user";

            if (isSystem) {
              return (
                <div key={i} className="text-center">
                  <span className="inline-block px-3 py-1.5 rounded-lg bg-slate-950/50 border border-slate-850 text-slate-400 text-xs max-w-lg leading-relaxed">
                    {msg.text}
                  </span>
                </div>
              );
            }

            return (
              <div key={i} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-xl rounded-xl p-4 space-y-2 border text-sm leading-relaxed ${
                  isUser
                    ? "bg-slate-850 border-slate-700 text-slate-100"
                    : "bg-slate-950 border-slate-850 text-slate-200"
                }`}>
                  <p className="whitespace-pre-line">{msg.text}</p>
                  
                  {/* Citations Card inside Bot responses */}
                  {isBot && msg.citations && (
                    <div className="pt-2 border-t border-slate-900 text-xs space-y-1">
                      <p className="text-cyan-400 font-bold font-mono">📖 Grounding RAG Context:</p>
                      <p className="text-slate-500 italic select-text">{msg.citations}</p>
                    </div>
                  )}

                  {/* Wearable Indicators Card inside Bot responses */}
                  {isBot && msg.vitals && (
                    <div className="pt-2 border-t border-slate-900 text-[11px] text-slate-500 font-mono grid grid-cols-2 gap-2">
                      <p>📉 MAP: <span className="text-cyan-400">{msg.vitals.map} mmHg</span></p>
                      <p>🚨 Anomaly: <span className={msg.anomaly?.is_anomaly ? "text-rose-400 font-bold" : "text-emerald-400"}>
                        {msg.anomaly?.is_anomaly ? "YES" : "NO"} ({msg.anomaly?.anomaly_score}%)
                      </span></p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-950 border border-slate-850 rounded-xl p-4 text-xs text-slate-400 animate-pulse font-mono">
                ⏳ Processing vitals & querying grounded vector collection...
              </div>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSend} className="flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={isLoading}
            placeholder="Type your symptom concern (e.g. Why am I feeling so tired and dizzy today?)..."
            className="flex-1 bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg px-4 py-3 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            Send
          </button>
        </form>
      </div>

      {/* ── Telemetry Health Radar Snapshot Panel ─────────────────────────── */}
      {latestReport && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-850 text-center">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Mean Arterial Pres.</p>
            <p className={`text-xl font-bold font-mono mt-1 ${latestReport.vitals_summary?.map >= 105 ? "text-rose-400 animate-pulse" : "text-cyan-300"}`}>
              {latestReport.vitals_summary?.map} mmHg
            </p>
          </div>
          <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-850 text-center">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Sleep Fragment. Score</p>
            <p className={`text-xl font-bold font-mono mt-1 ${latestReport.vitals_summary?.sleep_fragmentation > 40 ? "text-amber-400" : "text-cyan-300"}`}>
              {latestReport.vitals_summary?.sleep_fragmentation}
            </p>
          </div>
          <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-850 text-center">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">ML Anomaly Flag</p>
            <p className={`text-xl font-bold font-mono mt-1 ${latestReport.anomaly_analysis?.is_anomaly ? "text-rose-400 font-bold" : "text-emerald-400"}`}>
              {latestReport.anomaly_analysis?.is_anomaly ? "DETECTED" : "NORMAL"}
            </p>
          </div>
          <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-850 text-center">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">SMS Alert Triggered</p>
            <p className={`text-xl font-bold font-mono mt-1 ${latestReport.care_team_alert?.sms_alert_triggered ? "text-rose-400 animate-pulse" : "text-slate-400"}`}>
              {latestReport.care_team_alert?.sms_alert_triggered ? "ALERT ACTIVE" : "STANDBY"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
