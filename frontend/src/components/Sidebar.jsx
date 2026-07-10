// frontend/src/components/Sidebar.jsx
import React from "react";

const NAV_ITEMS = [
  {
    id: "maternawatch",
    label: "🚨 MaternaWatch Telemetry",
    description: "Live vitals & fetal monitoring",
  },
  {
    id: "milkmap",
    label: "💊 MilkMap Drug Checker",
    description: "Lactation safety lookup",
  },
  {
    id: "endolens",
    label: "🧬 EndoLens Triage Tool",
    description: "Symptom screening wizard",
  },
  {
    id: "hybridchat",
    label: "💬 Hybrid AI Chatbot",
    description: "Vital-aware clinical RAG dialogue",
  },
  {
    id: "dietplanner",
    label: "🥗 Personalized Diet Planner",
    description: "7-day customized pregnancy menu",
  },
  {
    id: "healthcompanion",
    label: "🩺 AI Health Companion",
    description: "Empathetic health triage & memory",
  },
];

export default function Sidebar({ activeTab, setActiveTab, user, onLogout }) {
  const handleLogoutClick = () => {
    // Clear global polling loops if registered on window
    const clearPolls = () => {
      if (window.maternaWatchInterval) {
        clearInterval(window.maternaWatchInterval);
        window.maternaWatchInterval = null;
      }
    };
    onLogout(clearPolls);
  };

  return (
    <aside className="w-72 shrink-0 bg-slate-900 border-r border-slate-800 min-h-screen flex flex-col justify-between">
      <div>
        <div className="px-6 py-6 border-b border-slate-800">
          <h1 className="text-xl font-bold text-cyan-400 tracking-tight flex items-center gap-2">
            <span>🛡️</span> HeraLink
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            HackRythm · Workspace Module
          </p>
        </div>

        <nav className="px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={[
                  "w-full text-left px-4 py-3 rounded-lg transition-colors duration-150",
                  "flex flex-col gap-0.5 border",
                  isActive
                    ? "bg-slate-800 border-cyan-500/40 text-cyan-300 shadow-inner"
                    : "bg-transparent border-transparent text-slate-300 hover:bg-slate-800/60 hover:text-slate-100",
                ].join(" ")}
              >
                <span className="text-sm font-semibold">{item.label}</span>
                <span
                  className={[
                    "text-xs",
                    isActive ? "text-cyan-400/70" : "text-slate-500",
                  ].join(" ")}
                >
                  {item.description}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800">
        {/* User Summary Card at the footer */}
        {user && (
          <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-cyan-900 border border-cyan-700 flex items-center justify-center text-cyan-400 font-bold text-xs shrink-0">
                {user.name ? user.name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-300 truncate">{user.name}</p>
                <p className="text-[10px] text-slate-500 truncate font-mono">{user.user_id}</p>
              </div>
            </div>
            <button
              onClick={handleLogoutClick}
              className="text-[10px] uppercase tracking-wider font-bold text-rose-400 hover:text-rose-300 bg-rose-950/30 hover:bg-rose-950/60 px-2 py-1 rounded border border-rose-900/40 transition-colors shrink-0"
            >
              Log Out
            </button>
          </div>
        )}

        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Backend: 127.0.0.1:8000
          </div>
          <span className="text-[10px] font-mono text-slate-650">v3.0.0</span>
        </div>
      </div>
    </aside>
  );
}

