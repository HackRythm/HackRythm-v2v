import { useState, useEffect, useMemo } from "react";

const DATA_URL = `${import.meta.env.BASE_URL}data/processed_knowledge.sample.json`;

function classificationStyle(classification) {
  const c = (classification || "").toLowerCase();
  if (c.includes("high risk") || c.includes("avoid")) {
    return { box: "bg-alert/10 border-alert/40", badge: "bg-alert text-void", icon: "✕" };
  }
  if (c.includes("moderate") || c.includes("caution")) {
    return { box: "bg-caution/10 border-caution/40", badge: "bg-caution text-void", icon: "!" };
  }
  return { box: "bg-calm/10 border-calm/40", badge: "bg-calm text-void", icon: "✓" };
}

export default function MilkMap() {
  const [knowledge, setKnowledge] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(DATA_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setKnowledge(data);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter to the lactation_safety scope from the data contract, as specified
  const lactationEntries = useMemo(
    () => knowledge.filter((entry) => entry.scope === "lactation_safety"),
    [knowledge]
  );

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.trim().toLowerCase();
    return lactationEntries.filter((entry) => entry.term.toLowerCase().includes(q));
  }, [query, lactationEntries]);

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="font-display text-2xl font-semibold text-ink">MilkMap Drug Checker</h1>
        <p className="text-sm text-muted mt-1">
          Engine 2 — Multi-Vector RAG Core. Answers are anchored to indexed clinical source pages, not generated freeform.
        </p>
      </header>

      <div className="bg-panel border border-hairline rounded-xl p-5 panel-texture">
        <label className="block">
          <span className="block text-xs uppercase tracking-wide text-muted mb-2">Search a medication</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. ibuprofen, sertraline, codeine…"
            className="w-full bg-panel2 border border-hairline rounded-lg px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:border-pulse outline-none"
            disabled={status !== "ready"}
          />
        </label>

        {status === "loading" && <p className="text-sm text-muted mt-3">Loading knowledge index…</p>}
        {status === "error" && (
          <p className="text-sm text-alert mt-3">
            Couldn't load processed_knowledge.json. Confirm the backend's data contract is mounted at{" "}
            <code className="font-mono">public/data/processed_knowledge.sample.json</code> (or update{" "}
            <code className="font-mono">DATA_URL</code> in MilkMap.jsx to point at the real contract path).
          </p>
        )}
      </div>

      {status === "ready" && query.trim() && (
        <div className="space-y-3">
          {results.length === 0 ? (
            <p className="text-sm text-muted">
              No lactation-safety entry found for "{query}". Try a different spelling, or this medication may not
              be indexed yet.
            </p>
          ) : (
            results.map((entry) => {
              const style = classificationStyle(entry.classification);
              return (
                <div key={entry.id} className={`border rounded-xl p-5 ${style.box}`}>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h2 className="font-display font-semibold text-ink text-lg">{entry.term}</h2>
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${style.badge}`}>
                      {style.icon} {entry.classification}
                    </span>
                  </div>
                  <p className="text-sm text-ink/90 leading-relaxed">{entry.summary}</p>
                  <p className="text-xs text-muted mt-3 font-mono">
                    Source: {entry.source_doc} · p.{entry.page}
                  </p>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
