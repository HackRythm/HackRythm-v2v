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
];

export default function Sidebar({ activeTab, setActiveTab }) {
  return (
    <aside className="w-72 shrink-0 bg-slate-900 border-r border-slate-800 min-h-screen flex flex-col">
      <div className="px-6 py-6 border-b border-slate-800">
        <h1 className="text-xl font-bold text-cyan-400 tracking-tight">
          HeraLink
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          HackRythm · Workspace Module
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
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

      <div className="px-6 py-4 border-t border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          Backend: 127.0.0.1:8000
        </div>
      </div>
    </aside>
  );
}
