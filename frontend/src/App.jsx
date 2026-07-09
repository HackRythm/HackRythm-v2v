// frontend/src/App.jsx
import React, { useState } from "react";
import Sidebar from "./components/Sidebar";
import MaternaWatch from "./components/MaternaWatch";
import MilkMap from "./components/MilkMap";
import EndoLens from "./components/EndoLens";

const TAB_TITLES = {
  maternawatch: "MaternaWatch — Live Telemetry",
  milkmap: "MilkMap — Drug Safety Checker",
  endolens: "EndoLens — Triage Tool",
};

export default function App() {
  const [activeTab, setActiveTab] = useState("maternawatch");

  function renderActiveView() {
    switch (activeTab) {
      case "maternawatch":
        return <MaternaWatch />;
      case "milkmap":
        return <MilkMap />;
      case "endolens":
        return <EndoLens />;
      default:
        return <MaternaWatch />;
    }
  }

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen flex">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 overflow-y-auto">
        <header className="px-8 py-6 border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-10">
          <h1 className="text-2xl font-bold text-slate-100">
            {TAB_TITLES[activeTab]}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            HeraLink Workspace · connected to live FastAPI backend
          </p>
        </header>

        <section className="p-8">{renderActiveView()}</section>
      </main>
    </div>
  );
}