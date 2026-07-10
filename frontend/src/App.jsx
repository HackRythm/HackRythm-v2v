// frontend/src/App.jsx
import React, { useState } from "react";
import Sidebar from "./components/Sidebar";
import MaternaWatch from "./components/MaternaWatch";
import MilkMap from "./components/MilkMap";
import EndoLens from "./components/EndoLens";
import LoginPortal from "./components/LoginPortal";
import UserProfile from "./components/UserProfile";

const TAB_TITLES = {
  maternawatch: "MaternaWatch — Live Telemetry",
  milkmap: "MilkMap — Drug Safety Checker",
  endolens: "EndoLens — Triage Tool",
};

export default function App() {
  // Dynamic Hydration Check: Initialize state directly from local storage
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("user_metadata")) || null);
  const [activeTab, setActiveTab] = useState("maternawatch");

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
    
    // Reset state
    setUser(null);
  };

  // If user data is missing, completely override view layers to mount LoginPortal.jsx
  if (!user) {
    return <LoginPortal onLoginSuccess={handleLoginSuccess} />;
  }

  function renderActiveView() {
    switch (activeTab) {
      case "maternawatch":
        return <MaternaWatch user={user} />;
      case "milkmap":
        return <MilkMap user={user} />;
      case "endolens":
        return <EndoLens user={user} />;
      default:
        return <MaternaWatch user={user} />;
    }
  }

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen flex">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} user={user} onLogout={handleLogout} />

      <main className="flex-1 overflow-y-auto">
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

        <section className="p-8">{renderActiveView()}</section>
      </main>
    </div>
  );
}