// frontend/src/components/MilkMap.jsx
import React, { useState } from "react";
import { postMilkMapQuery, API_BASE } from "../utils/api";

// ── Skeleton loader ───────────────────────────────────────────────────────────
function ResultSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[80, 60, 90, 50].map((w, i) => (
        <div key={i} className={`h-3 bg-slate-700 rounded`} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

// ── Parse and render clinical sections from the RAG simulated LLM response payload ──
function ClinicalSummary({ simulatedResponse }) {
  if (!simulatedResponse) return null;

  const lines = simulatedResponse.split("\n");

  return (
    <div className="space-y-4 text-justify select-text">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-2" />;

        // Custom Markdown headings parsing
        if (trimmed.startsWith("###")) {
          return (
            <h3 key={idx} className="text-cyan-300 text-sm font-bold font-mono border-b border-slate-800 pb-1 mt-6">
              {trimmed.replace(/^###\s*/, "")}
            </h3>
          );
        }
        if (trimmed.startsWith("##")) {
          return (
            <h2 key={idx} className="text-cyan-450 text-base font-bold font-mono mt-8">
              {trimmed.replace(/^##\s*/, "")}
            </h2>
          );
        }
        if (trimmed.startsWith("#")) {
          return (
            <h1 key={idx} className="text-cyan-400 text-lg font-bold font-mono mt-8">
              {trimmed.replace(/^#\s*/, "")}
            </h1>
          );
        }

        // Bullet points / lists parsing
        if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
          return (
            <div key={idx} className="flex gap-2 text-slate-300 text-sm ml-4 leading-relaxed">
              <span className="text-cyan-500 mt-1 shrink-0">•</span>
              <span>{trimmed.replace(/^[-*]\s*/, "")}</span>
            </div>
          );
        }

        // Citations highlight parsing
        if (trimmed.startsWith("[Verified via") && trimmed.endsWith("]")) {
          return (
            <div key={idx} className="text-xs text-cyan-500/80 font-semibold italic mt-2 pl-1">
              {trimmed}
            </div>
          );
        }

        // Regular justified paragraph text
        return (
          <p key={idx} className="text-slate-300 text-sm leading-relaxed">
            {trimmed}
          </p>
        );
      })}
    </div>
  );
}

// ── Dynamic Safety Status Pill Badges ──────────────────────────────────────────
function SafetyBadge({ text }) {
  const lower = (text || "").toLowerCase();
  
  // Keyword isolating logic
  const isUnsafe = lower.includes("unsafe") || lower.includes("avoid") || lower.includes("contraindicated") || lower.includes("high risk");
  const isCaution = lower.includes("caution") || lower.includes("monitor") || lower.includes("limited");
  const isSafe = lower.includes("safe") || lower.includes("compatible") || lower.includes("low risk") || lower.includes("preferred");

  if (isUnsafe)
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/60 border border-red-600 text-red-400 text-xs font-bold shadow-md shadow-red-950/40">
        🚫 Unsafe / Avoid
      </span>
    );
  if (isCaution)
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/60 border border-amber-600 text-amber-400 text-xs font-bold shadow-md shadow-amber-950/40">
        ⚠️ Caution / Monitor
      </span>
    );
  if (isSafe)
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-600 text-emerald-400 text-xs font-bold shadow-md shadow-emerald-950/40">
        ✅ Safe / Compatible
      </span>
    );
  return null;
}

// Seeded medication pills array
const QUICK_SEARCHES = [
  "Ibuprofen",
  "Sertraline",
  "Acetaminophen",
  "Amoxicillin",
  "Azithromycin",
  "Aspirin",
];

export default function MilkMap({ user }) {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState(null);
  const [simulatedResponse, setSimulatedResponse] = useState(null);
  const [sourceCitations, setSourceCitations] = useState(null);
  const [cacheStatus, setCacheStatus] = useState(null);
  const [latencyMs, setLatencyMs] = useState(null);
  const [lastQuery, setLastQuery] = useState("");

  async function handleSubmit(e, overrideQuery) {
    if (e) e.preventDefault();
    const q = (overrideQuery ?? query).trim();
    if (!q) {
      setError("Enter a compound or medication name to look up.");
      return;
    }

    setIsSearching(true);
    setError(null);
    setSimulatedResponse(null);
    setSourceCitations(null);
    setCacheStatus(null);
    setLatencyMs(null);
    setLastQuery(q);

    try {
      const payload = await postMilkMapQuery(q, user?.user_id);
      setSimulatedResponse(payload.simulated_llm_response ?? null);
      setSourceCitations(payload.source_citations ?? null);
      setCacheStatus(payload.cache_status ?? null);
      setLatencyMs(payload.execution_latency_ms ?? null);

      // Persist to localStorage for UnifiedAnalyticsPanel Groq telemetry row
      try {
        localStorage.setItem("heralink_milkmap_state", JSON.stringify({
          lastQuery: q,
          latencyMs: payload.execution_latency_ms ?? null,
          response: payload.simulated_llm_response ?? "",
        }));
      } catch { /* quota exceeded guard */ }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* ── Search Box ───────────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          💊 MilkMap — Drug Safety for Breastfeeding
        </h2>
        <p className="text-slate-500 text-sm mb-4">
          Enter a medication or compound to retrieve lactation safety data from
          clinical guidelines.
        </p>

        {/* Quick-search pill row (placed right above the input bar) */}
        <div className="flex flex-wrap gap-2 mb-4">
          {QUICK_SEARCHES.map((drug) => (
            <button
              key={drug}
              type="button"
              onClick={() => {
                setQuery(drug);
                handleSubmit(null, drug);
              }}
              className="px-3 py-1 text-xs rounded-full bg-slate-800 border border-slate-700 text-slate-400 hover:border-cyan-600 hover:text-cyan-300 transition-colors font-medium"
            >
              {drug}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Ibuprofen, Sertraline, Acetaminophen…"
            className="flex-1 bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg px-4 py-2.5 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            {isSearching ? "Looking up…" : "Look Up"}
          </button>
        </form>
      </div>

      {/* ── Error ────────────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-3 bg-red-950 border border-red-700 rounded-xl px-5 py-3 text-red-300 text-sm">
          <span>⚠</span> {error}
        </div>
      )}

      {/* ── Results Panel ────────────────────────────────────────────────────── */}
      {(isSearching || simulatedResponse) && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl">
          {/* Header */}
          {!isSearching && lastQuery && (
            <div className="flex items-center justify-between flex-wrap gap-4 mb-4 pb-4 border-b border-slate-850">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">
                  Results for
                </p>
                <p className="text-slate-200 font-semibold">{lastQuery}</p>
              </div>
              
              {/* Badges container */}
              <div className="flex items-center gap-3 flex-wrap">
                <SafetyBadge text={simulatedResponse} />
                
                {/* Tech-style Cache Latency Badge */}
                {cacheStatus && latencyMs !== null && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-950 border border-slate-850 text-emerald-400 text-xs font-mono font-bold shadow-md">
                    ⏱️ {latencyMs}ms | {cacheStatus === "HIT" ? "CACHE HIT ⚡" : "CACHE MISS 🔍"}
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            {isSearching ? (
              <ResultSkeleton />
            ) : (
              <ClinicalSummary simulatedResponse={simulatedResponse} />
            )}
          </div>

          {/* Numbered Citations Detail Panel */}
          {!isSearching && sourceCitations && sourceCitations.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-800">
              <p className="text-xs text-slate-500 uppercase tracking-widest mb-3 font-semibold">
                Indexed Source References
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sourceCitations.map((src, i) => {
                  const title = src.display_name || src.title || `Source Block #${i + 1}`;
                  const category = src.category || "General Clinical Source";
                  const rating = src.lactation_rating || "Unrated";
                  return (
                    <div key={i} className="bg-slate-950/60 border border-slate-850 rounded-lg p-3 text-xs space-y-1">
                      <div className="flex justify-between items-center border-b border-slate-900 pb-1.5 mb-1.5">
                        <span className="text-cyan-400 font-bold font-mono">[{i + 1}] {title}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-400 font-semibold">{rating}</span>
                      </div>
                      <p className="text-slate-400"><strong className="text-slate-500">Category:</strong> {category}</p>
                      {src.alternative_recommendations && (
                        <p className="text-slate-500 italic"><strong className="text-slate-500">Alt Rec:</strong> {src.alternative_recommendations}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Disclaimer (placed at the absolute bottom of the frame) */}
          {!isSearching && (
            <p className="mt-8 text-[11px] text-slate-500 italic text-center border-t border-slate-850 pt-4">
              Disclaimer: Mapped output parameters function as an educational support check conduit and do not constitute an official clinical diagnosis.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
