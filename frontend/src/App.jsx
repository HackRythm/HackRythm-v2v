import { useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import MaternaWatch from "./components/MaternaWatch.jsx";
import MilkMap from "./components/MilkMap.jsx";
import EndoLens from "./components/EndoLens.jsx";

const VIEWS = {
  maternawatch: MaternaWatch,
  milkmap: MilkMap,
  endolens: EndoLens,
};

export default function App() {
  const [activeView, setActiveView] = useState("maternawatch");
  const ActiveComponent = VIEWS[activeView];

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <Sidebar activeView={activeView} onSelect={setActiveView} />
      <main className="flex-1 px-5 sm:px-8 py-8">
        <ActiveComponent />
      </main>
    </div>
  );
}
