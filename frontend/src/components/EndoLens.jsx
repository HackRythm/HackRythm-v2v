// frontend/src/components/EndoLens.jsx
import React, { useState } from "react";
import { postEndoLensInterpret } from "../utils/api";
import CycleTracker from "./CycleTracker";

const QUESTION_GROUPS = [
  {
    id: "dysmenorrhea",
    label: "Dysmenorrhea (Painful Periods)",
    icon: "🩸",
    items: [
      { id: "d1", text: "Pain begins before menstrual bleeding starts", weight: 2 },
      { id: "d2", text: "Pain is severe enough to miss school/work", weight: 3 },
      { id: "d3", text: "Over-the-counter pain relief provides little relief", weight: 2 },
      { id: "d4", text: "Pain radiates to the lower back or thighs", weight: 1 },
    ],
  },
  {
    id: "dyspareunia",
    label: "Dyspareunia (Pain During Intercourse)",
    icon: "⚡",
    items: [
      { id: "p1", text: "Deep pelvic pain during or after intercourse", weight: 3 },
      { id: "p2", text: "Pain that is consistently cyclical (worse near periods)", weight: 2 },
    ],
  },
  {
    id: "bowel",
    label: "Cyclic Bowel & Bladder Symptoms",
    icon: "🔄",
    items: [
      { id: "b1", text: "Painful bowel movements that worsen around periods", weight: 2 },
      { id: "b2", text: 'Cyclic bloating ("endo belly")', weight: 1 },
      { id: "b3", text: "Alternating constipation/diarrhea tied to cycle timing", weight: 2 },
      { id: "b4", text: "Painful urination that is cyclical rather than constant", weight: 1 },
    ],
  },
];

const MAX_SCORE = QUESTION_GROUPS.flatMap((g) => g.items).reduce(
  (sum, item) => sum + item.weight,
  0
);

function getBand(percentage) {
  if (percentage >= 60)
    return {
      label: "Higher Concern",
      sublabel: "Your symptom profile aligns significantly with endometriosis indicators.",
      advice: "We strongly recommend consulting a gynaecologist. Early diagnosis can prevent disease progression.",
      color: "red",
      bg: "bg-red-950",
      border: "border-red-600",
      text: "text-red-300",
      badge: "bg-red-800 text-red-200",
      icon: "🔴",
      barColor: "bg-red-500",
    };
  if (percentage >= 35)
    return {
      label: "Moderate Concern",
      sublabel: "Several symptoms match patterns commonly associated with endometriosis.",
      advice: "Consider discussing these symptoms with your GP or gynaecologist.",
      color: "amber",
      bg: "bg-amber-950",
      border: "border-amber-600",
      text: "text-amber-300",
      badge: "bg-amber-800 text-amber-200",
      icon: "🟡",
      barColor: "bg-amber-500",
    };
  return {
    label: "Lower Concern",
    sublabel: "Your current symptom profile shows fewer indicators for endometriosis.",
    advice: "Continue monitoring. If symptoms worsen, re-assess and seek medical advice.",
    color: "emerald",
    bg: "bg-emerald-950",
    border: "border-emerald-700",
    text: "text-emerald-300",
    badge: "bg-emerald-800 text-emerald-200",
    icon: "🟢",
    barColor: "bg-emerald-500",
  };
}

// ── LLM Narrative skeleton ────────────────────────────────────────────────────
function NarrativeSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-3 bg-slate-700 rounded w-full" />
      <div className="h-3 bg-slate-700 rounded w-5/6" />
      <div className="h-3 bg-slate-700 rounded w-4/6" />
      <div className="h-3 bg-slate-600 rounded w-full mt-2" />
      <div className="h-3 bg-slate-600 rounded w-3/4" />
    </div>
  );
}

export default function EndoLens({ user }) {
  const [activeTab, setActiveTab] = useState("triage");
  const [checked, setChecked] = useState({});
  const [result, setResult] = useState(null);
  const [narrative, setNarrative] = useState(null);
  const [isFetchingNarrative, setIsFetchingNarrative] = useState(false);
  const [narrativeError, setNarrativeError] = useState(null);

  const TABS = [
    { id: "triage", label: "🧬 Symptom Triage", desc: "Endometriosis screening" },
    { id: "cycle",  label: "🗓 Cycle Tracker",  desc: "AI menstrual predictions" },
  ];

  function toggleItem(id) {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function runEvaluation() {
    let score = 0;
    let cyclicalBowelHits = 0;

    QUESTION_GROUPS.forEach((group) => {
      group.items.forEach((item) => {
        if (checked[item.id]) {
          score += item.weight;
          if (group.id === "bowel") cyclicalBowelHits += 1;
        }
      });
    });

    const percentage = Math.round((score / MAX_SCORE) * 100);
    const band = getBand(percentage);

    setResult({ score, percentage, band, cyclicalBowelHits });
    setNarrative(null);
    setNarrativeError(null);

    // Persist EndoLens state to localStorage for UnifiedAnalyticsPanel
    try {
      const checkedCount = Object.values(checked).filter(Boolean).length;
      const deepPelvicFlag = !!checked["p1"];
      localStorage.setItem("heralink_endolens_state", JSON.stringify({
        checkedCount,
        cyclicalBowelHits,
        deepPelvicFlag,
      }));
    } catch { /* quota exceeded guard */ }

    // ── Fetch LLM narrative from Groq ──────────────────────────────────────
    setIsFetchingNarrative(true);
    try {
      const resp = await postEndoLensInterpret({
        score,
        maxScore: MAX_SCORE,
        percentage,
        riskBand: band.label,
        cyclicalBowelHits,
        userId: user?.user_id,
      });
      setNarrative(resp.narrative);
    } catch (err) {
      setNarrativeError(
        err.message.includes("Could not reach backend")
          ? "Backend offline — start FastAPI to get AI interpretation."
          : `AI interpretation unavailable: ${err.message}`
      );
    } finally {
      setIsFetchingNarrative(false);
    }
  }

  function handleReset() {
    setChecked({});
    setResult(null);
    setNarrative(null);
    setNarrativeError(null);
  }

  const totalChecked = Object.values(checked).filter(Boolean).length;

  return (
    <div className="max-w-3xl space-y-6">
      {/* ── Tab Pill Header ───────────────────────────────────────────────── */}
      <div className="flex gap-2 p-1 bg-slate-900 border border-slate-800 rounded-xl">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={[
              "flex-1 flex flex-col items-center gap-0.5 px-4 py-3 rounded-lg transition-colors duration-150 border",
              activeTab === tab.id
                ? "bg-slate-800 border-cyan-500/40 text-cyan-300 shadow-inner"
                : "bg-transparent border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200",
            ].join(" ")}
          >
            <span className="text-sm font-semibold">{tab.label}</span>
            <span className={`text-[10px] ${activeTab === tab.id ? "text-cyan-400/70" : "text-slate-600"}`}>{tab.desc}</span>
          </button>
        ))}
      </div>

      {/* ── Tab B: Cycle Tracker ─────────────────────────────────────────── */}
      {activeTab === "cycle" && <CycleTracker user={user} />}

      {/* ── Tab A: Symptom Triage (existing — unchanged) ─────────────────── */}
      {activeTab === "triage" && <>}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          🧬 EndoLens — Endometriosis Symptom Triage
        </h2>
        <p className="text-slate-500 text-sm">
          Select all symptoms you experience. This weighted screening tool generates a
          clinical concern score and an AI-powered interpretation from LLaMA 3.
        </p>
      </div>

      {/* ── Question Groups ─────────────────────────────────────────────────── */}
      {!result &&
        QUESTION_GROUPS.map((group) => (
          <div
            key={group.id}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5"
          >
            <h3 className="text-slate-200 font-semibold text-sm mb-4 flex items-center gap-2">
              <span>{group.icon}</span>
              {group.label}
            </h3>
            <div className="space-y-3">
              {group.items.map((item) => (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all duration-150 ${
                    checked[item.id]
                      ? "bg-cyan-950 border-cyan-700"
                      : "bg-slate-800 border-slate-700 hover:border-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!!checked[item.id]}
                    onChange={() => toggleItem(item.id)}
                    className="mt-0.5 accent-cyan-500 h-4 w-4 shrink-0"
                  />
                  <div className="flex-1">
                    <p className="text-slate-200 text-sm">{item.text}</p>
                    <p className="text-slate-500 text-xs mt-0.5">
                      Severity weight: {item.weight}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        ))}

      {/* ── Evaluate Button ─────────────────────────────────────────────────── */}
      {!result && (
        <button
          onClick={runEvaluation}
          disabled={totalChecked === 0}
          className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        >
          Evaluate Symptoms ({totalChecked} selected)
        </button>
      )}

      {/* ── Result Card ─────────────────────────────────────────────────────── */}
      {result && (
        <div
          className={`rounded-xl border p-6 space-y-5 ${result.band.bg} ${result.band.border}`}
        >
          {/* Score + Badge */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{result.band.icon}</span>
              <div>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${result.band.badge} mb-1`}>
                  {result.band.label}
                </span>
                <p className={`text-sm font-medium ${result.band.text}`}>
                  {result.band.sublabel}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-4xl font-mono font-bold ${result.band.text}`}>
                {result.percentage}%
              </p>
              <p className="text-xs text-slate-500">
                {result.score} / {MAX_SCORE} pts
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 rounded-full h-2.5">
            <div
              className={`h-2.5 rounded-full transition-all duration-700 ${result.band.barColor}`}
              style={{ width: `${result.percentage}%` }}
            />
          </div>

          {/* Deep Infiltrating Flag */}
          {result.cyclicalBowelHits >= 2 && (
            <div className="flex gap-2 bg-purple-950 border border-purple-700 rounded-lg p-3 text-purple-300 text-xs">
              <span>🔬</span>
              <span>
                <strong>Deep infiltrating pattern flagged:</strong> Multiple cyclic
                bowel/bladder symptoms detected — clinically associated with deep
                infiltrating endometriosis (DIE). Specialist evaluation recommended.
              </span>
            </div>
          )}

          {/* ── AI Clinical Narrative ──────────────────────────────────────── */}
          <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">🤖</span>
              <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold">
                AI Clinical Interpretation — LLaMA 3 via Groq
              </p>
            </div>

            {isFetchingNarrative && <NarrativeSkeleton />}

            {!isFetchingNarrative && narrative && (
              <div className="space-y-2">
                {narrative.split(/\n+/).filter(Boolean).map((para, i) => (
                  <p key={i} className="text-slate-300 text-sm leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            )}

            {!isFetchingNarrative && narrativeError && (
              <p className="text-amber-400 text-sm">⚠ {narrativeError}</p>
            )}
          </div>

          {/* Static guidance fallback */}
          <div className="bg-slate-900/40 rounded-lg p-4 border border-slate-700">
            <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">
              Screening Guidance
            </p>
            <p className="text-slate-400 text-sm leading-relaxed">
              {result.band.advice}
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-700 flex-wrap gap-3">
            <p className="text-xs text-slate-600">
              ⚕ Screening tool only — not a medical diagnosis.
            </p>
            <button
              onClick={handleReset}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              ↩ Re-evaluate
            </button>
          </div>
        </div>
      )}
      {/* ── End of Tab A ────────────────────────────────────────────────── */}
      </>
      }
    </div>
  );
}
