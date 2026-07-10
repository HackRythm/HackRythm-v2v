// frontend/src/App.jsx
import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import MaternaWatch from "./components/MaternaWatch";
import MilkMap from "./components/MilkMap";
import EndoLens from "./components/EndoLens";
import LoginPortal from "./components/LoginPortal";
import UserProfile from "./components/UserProfile";
import UnifiedAnalyticsPanel from "./components/UnifiedAnalyticsPanel";
import HybridChat from "./components/HybridChat";
import DietPlanner from "./components/DietPlanner";
import HealthCompanion from "./components/HealthCompanion";
import { API_BASE } from "./utils/api";

const TAB_TITLES = {
  maternawatch: "MaternaWatch — Live Telemetry",
  milkmap: "MilkMap — Drug Safety Checker",
  endolens: "EndoLens — Triage Tool",
  hybridchat: "HeraLink Hybrid Chatbot",
  dietplanner: "Personalized Maternal Diet Planner",
  healthcompanion: "HeraLink AI Health Companion",
};

export default function App() {
  // Dynamic Hydration Check: Initialize state directly from local storage
  // Prevents flash layout drops or uninitialized template flashes during browser refresh
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("user_metadata")) || null);
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem("heralink_active_tab") || "maternawatch");
  const [backendOffline, setBackendOffline] = useState(false);

  // ── Tab Switching Cache ───────────────────────────────────────────────────
  // Cache active tab into localStorage on every switch so layout state persists
  const handleTabSwitch = (tabId) => {
    setActiveTab(tabId);
    localStorage.setItem("heralink_active_tab", tabId);
  };

  const handleLoginSuccess = (userData) => {
    setUser(userData);
  };

  const handleLogout = (clearPollsCallback) => {
    // Stop background auto-polling loop
    if (clearPollsCallback && typeof clearPollsCallback === "function") {
      clearPollsCallback();
    }

    // Clear localStorage
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("user_metadata");
    localStorage.removeItem("heralink_active_tab");
    localStorage.removeItem("heralink_latest_vitals");
    localStorage.removeItem("heralink_endolens_state");
    localStorage.removeItem("heralink_milkmap_state");

    // Reset state
    setUser(null);
  };

  // ── Defensive Network Resiliency Guard ────────────────────────────────────
  // Periodically ping the backend health endpoint; if it fails, set offline flag
  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    async function checkBackendHealth() {
      try {
        const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) });
        if (res.ok && isMounted) {
          setBackendOffline(false);
        } else if (isMounted) {
          setBackendOffline(true);
        }
      } catch {
        if (isMounted) setBackendOffline(true);
      }
    }

    checkBackendHealth();
    const healthInterval = setInterval(checkBackendHealth, 15000);
    return () => {
      isMounted = false;
      clearInterval(healthInterval);
    };
  }, [user]);

  // If user data is missing, completely override view layers to mount LoginPortal.jsx
  if (!user) {
    return <LoginPortal onLoginSuccess={handleLoginSuccess} />;
  }

  function renderActiveView() {
    switch (activeTab) {
      case "maternawatch":
        return <MaternaWatch user={user} onBackendStatusChange={setBackendOffline} />;
      case "milkmap":
        return <MilkMap user={user} />;
      case "endolens":
        return <EndoLens user={user} />;
      case "hybridchat":
        return <HybridChat user={user} />;
      case "dietplanner":
        return <DietPlanner user={user} />;
      case "healthcompanion":
        return <HealthCompanion user={user} />;
      default:
        return <MaternaWatch user={user} onBackendStatusChange={setBackendOffline} />;
    }
  }

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen flex">
      <Sidebar activeTab={activeTab} setActiveTab={handleTabSwitch} user={user} onLogout={handleLogout} />

      <main className="flex-1 overflow-y-auto">
        {/* ── Backend Offline Alert Banner ──────────────────────────────────── */}
        {backendOffline && (
          <div className="w-full bg-amber-500 border-b border-amber-600 text-slate-950 font-bold px-4 py-2 text-center text-sm shadow-md animate-pulse">
            ⚠️ Backend Offline Backup Mode Active — Reading from local cache
          </div>
        )}

        <header className="px-8 py-6 border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-10 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">
              {TAB_TITLES[activeTab]}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              HeraLink Workspace · connected to live FastAPI backend
            </p>
          </div>
          <UserProfile user={user} />
        </header>

        <div className="flex gap-6 p-8">
          {/* Main content area */}
          <section className="flex-1 min-w-0">{renderActiveView()}</section>

          {/* Right analytics sidebar panel */}
          <aside className="w-80 shrink-0 hidden xl:block">
            <div className="sticky top-28">
              <h3 className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-bold font-mono mb-3">
                Unified Analytics Console
              </h3>
              <UnifiedAnalyticsPanel />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}