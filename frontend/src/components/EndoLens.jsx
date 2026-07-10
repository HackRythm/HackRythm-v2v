// frontend/src/components/EndoLens.jsx
import React, { useState, useEffect } from "react";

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

// ── Result band config ─────────────────────────────────────────────────────────
function getBand(percentage) {
  if (percentage >= 60)
    return {
      label: "Higher Concern",
      sublabel: "Your symptom profile aligns significantly with endometriosis indicators.",
      advice: "We strongly recommend consulting a gynaecologist. Early diagnosis can prevent disease progression.",
      color: "red",
      bg: "bg-red-950/80",
      border: "border-red-600",
      text: "text-red-300",
      badge: "bg-red-800 text-red-200",
      icon: "🔴",
      barColor: "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]",
    };
  if (percentage >= 35)
    return {
      label: "Moderate Concern",
      sublabel: "Several symptoms match patterns commonly associated with endometriosis.",
      advice: "Consider discussing these symptoms with your GP or gynaecologist, especially if they are worsening.",
      color: "amber",
      bg: "bg-amber-950/80",
      border: "border-amber-600",
      text: "text-amber-300",
      badge: "bg-amber-800 text-amber-200",
      icon: "🟡",
      barColor: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]",
    };
  return {
    label: "Lower Concern",
    sublabel: "Your current symptom profile shows fewer indicators for endometriosis.",
    advice: "Continue monitoring. If symptoms change or worsen, re-assess and seek medical advice.",
    color: "emerald",
    bg: "bg-emerald-950/80",
    border: "border-emerald-700",
    text: "text-emerald-300",
    badge: "bg-emerald-800 text-emerald-200",
    icon: "🟢",
    barColor: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]",
  };
}

export default function EndoLens() {
  const [checked, setChecked] = useState({});
  const [result, setResult] = useState(null);
  const [animatedWidth, setAnimatedWidth] = useState(0);

  function toggleItem(id) {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function runEvaluation() {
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
    const checkedCount = Object.values(checked).filter(Boolean).length;

    setResult({ score, percentage, band, cyclicalBowelHits, checkedCount });
  }

  function handleReset() {
    setChecked({});
    setResult(null);
  }

  // Effect to trace smooth width transitions on the progress fill scale
  useEffect(() => {
    if (result) {
      const timer = setTimeout(() => setAnimatedWidth(result.percentage), 150);
      return () => clearTimeout(timer);
    } else {
      setAnimatedWidth(0);
    }
  }, [result]);

  const totalChecked = Object.values(checked).filter(Boolean).length;

  return (
    <div className="max-w-3xl space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          🧬 EndoLens — Endometriosis Symptom Triage
        </h2>
        <p className="text-slate-500 text-sm">
          Select all symptoms you experience. This weighted screening tool
          generates a clinical concern score to guide your next steps. It is
          not a diagnosis.
        </p>
      </div>

      {/* ── Question Groups ──────────────────────────────────────────────────── */}
      {!result &&
        QUESTION_GROUPS.map((group) => (
          <div
            key={group.id}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl"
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
                      ? "bg-cyan-950/60 border-cyan-700 shadow-md shadow-cyan-950/30"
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

      {/* ── Evaluate Button ──────────────────────────────────────────────────── */}
      {!result && (
        <div className="flex items-center gap-4">
          <button
            onClick={runEvaluation}
            disabled={totalChecked === 0}
            className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-lg shadow-cyan-600/20"
          >
            Evaluate Symptoms ({totalChecked} selected)
          </button>
        </div>
      )}

      {/* ── Result Card ──────────────────────────────────────────────────────── */}
      {result && (
        <div
          className={`rounded-xl border p-6 space-y-5 shadow-2xl transition-all duration-300 ${
            result.band.bg
          } ${
            result.band.color === "red"
              ? "border-rose-600 shadow-[0_0_15px_rgba(244,63,94,0.3)]"
              : result.band.color === "amber"
              ? "border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
              : "border-emerald-600 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
          }`}
        >
          {/* Badge + Score */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{result.band.icon}</span>
              <div>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${result.band.badge} mb-1`}
                >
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

          {/* Smooth animated progress scale bar widget */}
          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
            <div
              className={`h-2.5 rounded-full transition-all duration-700 ease-out ${result.band.barColor}`}
              style={{ width: `${animatedWidth}%` }}
            />
          </div>

          {/* Clinical Note */}
          <div className="bg-slate-900/60 rounded-lg p-4 border border-slate-800">
            <p className="text-xs text-slate-400 uppercase tracking-widest mb-1 font-semibold">
              Clinical Guidance
            </p>
            <p className="text-slate-300 text-sm leading-relaxed">
              {result.band.advice}
            </p>
          </div>

          {/* Deep Infiltrating Endometriosis High-Alert Interceptor (Bowel symptoms >= 2) */}
          {result.cyclicalBowelHits >= 2 && (
            <div className="flex items-center gap-3 bg-red-950 border-2 border-red-600 rounded-xl p-4 text-red-200 text-sm font-semibold shadow-lg shadow-red-950/50 animate-pulse">
              <span className="text-xl">⚠️</span>
              <span>
                High-Probability Indicator Flagged for Deep Infiltrating Endometriosis (DIE).
              </span>
            </div>
          )}

          {/* Disclaimer + Reset Control */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-850 flex-wrap gap-4">
            <p className="text-xs text-slate-600">
              ⚕ This is a screening tool only, not a medical diagnosis.
            </p>
            <button
              onClick={handleReset}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700"
            >
              Re-evaluate Screening Metrics
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
