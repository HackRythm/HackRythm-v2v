// frontend/src/components/LoginPortal.jsx
import React, { useState } from "react";
import { API_BASE } from "../utils/api";

export default function LoginPortal({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  // Form fields state
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("Female");
  const [gynoContact, setGynoContact] = useState("");
  const [alternativeNumber, setAlternativeNumber] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");

  const handleToggle = () => {
    setIsRegister(!isRegister);
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    if (!userId || !password) {
      setError("User ID and Password are required fields.");
      setLoading(false);
      return;
    }

    try {
      if (isRegister) {
        if (!name || !age || !alternativeNumber || !weight || !height) {
          setError("All non-optional registration fields are required.");
          setLoading(false);
          return;
        }

        const payload = {
          user_id: userId,
          password: password,
          name: name,
          age: parseInt(age, 10),
          sex: sex,
          gyno_contact: gynoContact || "",
          alternative_number: alternativeNumber,
          weight: parseFloat(weight),
          height: parseFloat(height),
        };

        const res = await fetch(`${API_BASE}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Registration failed.");
        }

        setSuccessMsg("Maternal profile registered successfully! Proceeding to Sign-In.");
        setIsRegister(false);
      } else {
        const payload = {
          user_id: userId,
          password: password,
        };

        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Invalid credentials.");
        }

        // Commit authentication state + metadata object to localStorage
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("user_metadata", JSON.stringify(data.user));

        // Unlock layout dashboard tabs
        onLoginSuccess(data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-950 min-h-screen flex items-center justify-center p-4 font-sans selection:bg-cyan-500 selection:text-slate-900">
      {/* Glow Effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-900/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-rose-900/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl relative z-10">
        {/* Medical Theme Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 rounded-full bg-cyan-950 border border-cyan-800 text-cyan-400 mb-3 shadow-md shadow-cyan-950/50">
            <span className="text-3xl">🩺</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">HeraLink Portal</h1>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest font-mono">
            Maternal Digital Twin Platform
          </p>
        </div>

        {/* Status Message Banners */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-950/40 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
            <span>🚨</span>
            <p className="font-semibold">{error}</p>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
            <span>✅</span>
            <p className="font-semibold">{successMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono flex items-center gap-2">
            {isRegister ? "📝 Maternal Registration" : "🔑 Account Sign-In"}
          </h2>

          <div className="space-y-3">
            {/* User ID Field */}
            <div>
              <label className="block text-xs text-slate-400 font-medium mb-1">
                User ID / Email
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="maternal_twin_01"
                className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                required
              />
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-xs text-slate-400 font-medium mb-1">
                Security Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                required
              />
            </div>

            {/* Registration Specific Fields */}
            {isRegister && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-xs text-slate-400 font-medium mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 font-medium mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      placeholder="28"
                      className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 font-medium mb-1">
                      Sex
                    </label>
                    <select
                      value={sex}
                      onChange={(e) => setSex(e.target.value)}
                      className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 font-medium mb-1">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="65.5"
                      className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 font-medium mb-1">
                      Height (cm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                      placeholder="165.0"
                      className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 font-medium mb-1">
                    Obstetrician/Gyno Contact (Optional)
                  </label>
                  <input
                    type="text"
                    value={gynoContact}
                    onChange={(e) => setGynoContact(e.target.value)}
                    placeholder="Dr. Sarah Johnson (555-0199)"
                    className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 font-medium mb-1">
                    Alternative Emergency Number
                  </label>
                  <input
                    type="text"
                    value={alternativeNumber}
                    onChange={(e) => setAlternativeNumber(e.target.value)}
                    placeholder="555-0144 (Spouse / Partner)"
                    className="w-full bg-slate-800/80 border border-slate-700 text-slate-100 text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-cyan-600 hover:bg-cyan-700 text-slate-100 text-sm font-semibold rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-lg shadow-cyan-950/40 disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-4 w-4 rounded-full border-2 border-slate-100 border-t-transparent animate-spin" />
                  Synchronizing Platform...
                </span>
              ) : isRegister ? (
                "Complete Maternal Registration"
              ) : (
                "Authorize & Access Dashboard"
              )}
            </button>
          </div>
        </form>

        {/* Toggle Switch */}
        <div className="mt-6 text-center border-t border-slate-850 pt-4">
          <button
            onClick={handleToggle}
            className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold focus:outline-none"
          >
            {isRegister
              ? "Already have an account? 🔑 Account Sign-In"
              : "New mother or patient? 📝 Maternal Registration"}
          </button>
        </div>
      </div>
    </div>
  );
}
