// frontend/src/components/MilkMap.jsx
import React, { useState } from "react";
import { postMilkMapQuery } from "../utils/api";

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

// ── Parse and render clinical sections from the RAG grounded payload ──────────
function ClinicalSummary({ groundedPrompt, sourceCitations }) {
  // Split on newlines and render as readable paragraphs/bullet sections
  const lines = (groundedPrompt || "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Drug name header — first line is usually the compound title */}
      {lines.length > 0 && (
        <h3 className="text-cyan-300 text-lg font-bold font-mono">
          {lines[0]}
        </h3>
      )}

      {/* Body lines */}
      <div className="space-y-2">
        {lines.slice(1).map((line, i) => {
          const isBullet = line.startsWith("-") || line.startsWith("•");
          const isHeading = line.endsWith(":") && line.length < 60;

          if (isHeading) {
            return (
              <p
                key={i}
                className="text-slate-300 text-sm font-semibold uppercase tracking-wide mt-4"
              >
                {line}
              </p>
            );
          }
          if (isBullet) {
            return (
              <div key={i} className="flex gap-2 text-slate-300 text-sm">
                <span className="text-cyan-500 mt-0.5 shrink-0">›</span>
                <span>{line.replace(/^[-•]\s*/, "")}</span>
              </div>
            );
          }
          return (
            <p key={i} className="text-slate-400 text-sm leading-relaxed">
              {line}
            </p>
          );
        })}
      </div>

      {/* Source Citations */}
      {sourceCitations && sourceCitations.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-700">
          <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">
            Clinical References
          </p>
          <ul className="space-y-1">
            {sourceCitations.map((src, i) => (
              <li key={i} className="flex gap-2 text-xs text-slate-400">
                <span className="text-cyan-600 font-mono shrink-0">[{i + 1}]</span>
                <span>{typeof src === "string" ? src : src?.text ?? JSON.stringify(src)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Safety badge ──────────────────────────────────────────────────────────────
function SafetyBadge({ text }) {
  const lower = (text || "").toLowerCase();
  const isUnsafe = lower.includes("unsafe") || lower.includes("avoid") || lower.includes("contraindicated");
  const isCaution = lower.includes("caution") || lower.includes("limited") || lower.includes("monitor");
  const isSafe = lower.includes("safe") || lower.includes("compatible") || lower.includes("low risk");

  if (isUnsafe)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-900/60 border border-red-600 text-red-300 text-xs font-semibold">
        🚫 Caution — Review Required
      </span>
    );
  if (isCaution)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/60 border border-amber-600 text-amber-300 text-xs font-semibold">
        ⚠️ Use With Caution
      </span>
    );
  if (isSafe)
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-900/60 border border-emerald-600 text-emerald-300 text-xs font-semibold">
        ✅ Generally Compatible
      </span>
    );
  return null;
}

// ── QUICK-SEARCH preset drugs ─────────────────────────────────────────────────
const QUICK_SEARCHES = [
  "Ibuprofen",
  "Amoxicillin",
  "Metformin",
  "Sertraline",
  "Paracetamol",
  "Metronidazole",
];

export default function MilkMap() {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState(null);
  const [groundedPrompt, setGroundedPrompt] = useState(null);
  const [sourceCitations, setSourceCitations] = useState(null);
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
    setGroundedPrompt(null);
    setSourceCitations(null);
    setLastQuery(q);

    try {
      const payload = await postMilkMapQuery(q);
      setGroundedPrompt(payload.grounded_prompt_payload ?? null);
      setSourceCitations(payload.source_citations ?? null);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* ── Search Box ───────────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          💊 MilkMap — Drug Safety for Breastfeeding
        </h2>
        <p className="text-slate-500 text-sm mb-4">
          Enter a medication or compound to retrieve lactation safety data from
          clinical guidelines.
        </p>

        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Ibuprofen, Sertraline, Metformin…"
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

        {/* Quick-search pills */}
        <div className="flex flex-wrap gap-2 mt-3">
          {QUICK_SEARCHES.map((drug) => (
            <button
              key={drug}
              onClick={() => {
                setQuery(drug);
                handleSubmit(null, drug);
              }}
              className="px-3 py-1 text-xs rounded-full bg-slate-800 border border-slate-700 text-slate-400 hover:border-cyan-600 hover:text-cyan-300 transition-colors"
            >
              {drug}
            </button>
          ))}
        </div>
      </div>

      {/* ── Error ────────────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-3 bg-red-950 border border-red-700 rounded-xl px-5 py-3 text-red-300 text-sm">
          <span>⚠</span> {error}
        </div>
      )}

      {/* ── Results Panel ────────────────────────────────────────────────────── */}
      {(isSearching || groundedPrompt) && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          {/* Header */}
          {!isSearching && lastQuery && (
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">
                  Results for
                </p>
                <p className="text-slate-200 font-semibold">{lastQuery}</p>
              </div>
              <SafetyBadge text={groundedPrompt} />
            </div>
          )}

          <div className="border-t border-slate-800 pt-4">
            {isSearching ? (
              <ResultSkeleton />
            ) : (
              <ClinicalSummary
                groundedPrompt={groundedPrompt}
                sourceCitations={sourceCitations}
              />
            )}
          </div>

          {/* Disclaimer */}
          {!isSearching && (
            <p className="mt-5 text-xs text-slate-600 border-t border-slate-800 pt-3">
              ⚕ This information is AI-assisted and sourced from clinical databases. 
              Always consult a licensed healthcare provider before making medication decisions.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
