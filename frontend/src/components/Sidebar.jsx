const NAV_ITEMS = [
  { id: "maternawatch", icon: "🚨", label: "MaternaWatch", sub: "Telemetry Tracking" },
  { id: "milkmap", icon: "💊", label: "MilkMap", sub: "Drug Checker" },
  { id: "endolens", icon: "🧬", label: "EndoLens", sub: "Triage Tool" },
];

export default function Sidebar({ activeView, onSelect }) {
  return (
    <aside className="w-full md:w-64 shrink-0 md:h-screen md:sticky md:top-0 bg-panel border-b md:border-b-0 md:border-r border-hairline flex md:flex-col">
      <div className="px-5 pt-6 pb-4 hidden md:block">
        <div className="font-display font-semibold text-lg tracking-tight text-ink">HeraLink</div>
        <div className="text-xs text-muted mt-0.5">HackRythm-v2v console</div>
      </div>

      <nav
        role="radiogroup"
        aria-label="Dashboard view"
        className="flex md:flex-col w-full md:gap-1 md:px-3 md:pb-6 overflow-x-auto md:overflow-visible"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(item.id)}
              className={`flex-1 md:flex-none flex items-center gap-3 px-4 md:px-3 py-3 md:rounded-lg text-left transition-colors border-b-2 md:border-b-0 md:border-l-2 ${
                active
                  ? "bg-panel2 border-pulse text-ink"
                  : "border-transparent text-muted hover:text-ink hover:bg-panel2/60"
              }`}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span className="hidden sm:block">
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block text-[11px] text-muted">{item.sub}</span>
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
