// frontend/src/components/EndoLens.jsx
import React, { useState } from "react";

const QUESTION_GROUPS = [
  {
    id: "dysmenorrhea",
    label: "Dysmenorrhea (Painful Periods)",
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
    items: [
      { id: "p1", text: "Deep pelvic pain during or after intercourse", weight: 3 },
      { id: "p2", text: "Pain that is consistently cyclical (worse near periods)", weight: 2 },
    ],
  },
  {
    id: "bowel",
    label: "Cyclic Bowel & Bladder Symptoms",
    items: [
      { id: "b1", text: "Painful bowel movements that worsen around periods", weight: 2 },
      { id: "b2", text: "Cyclic bloating (\"endo belly\")", weight: 1 },
      { id: "b3", text: "Alternating constipation/diarrhea tied to cycle timing", weight: 2 },
      { id: "b4", text: "Painful urination that is cyclical rather than constant", weight: 1 },
    ],
  },
];

const MAX_SCORE = QUESTION_GROUPS.flatMap((g) => g.items).reduce(
  (sum, item) => sum + item.weight,
  0
);

export default function EndoLens() {
  const [checked, setChecked] = useState({});
  const [result, setResult] = useState(null);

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

    let band;
    if (percentage >= 60) {
      band = {
        label: "Higher Concordance with Endometriosis Pattern",
        tone: "high",
      };
    } else if (percentage >= 30) {
      band = { label: "Moderate / Mixed Symptom Pattern", tone: "moderate" };
    } else {
      band = { label: "Lower Concordance with Screened Pattern", tone: "low" };
    }

    const differential =
      cyclicalBowelHits >= 2
        ? "Bowel-predominant symptoms that track with the menstrual cycle (rather than being constant) point away from a pure IBS picture and warrant discussion of endometriosis alongside IBS/PID differentials with a clinician."
        : "Bowel symptoms here are limited, so this screen leans more toward gynecologic pain patterns than a bowel-driven differential — still worth discussing with a clinician alongside PID and other pelvic pain causes.";

    setResult({ score, percentage, band, differential });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          EndoLens Triage Tool
        </h2>
        <p className="text-sm text-slate-500">
          A self-report screening checklist to help organize a conversation
          with a clinician. This tool does not diagnose any condition.
        </p>
      </div>

      {QUESTION_GROUPS.map((group) => (
        <div
          key={group.id}
          className="bg-slate-900 border border-slate-800 rounded-xl p-5"
        >
          <h3 className="text-slate-200 font-semibold mb-3">{group.label}</h3>
          <div className="space-y-2">
            {group.items.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={!!checked[item.id]}
                  onChange={() => toggleItem(item.id)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500"
                />
                {item.text}
              </label>
            ))}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={runEvaluation}
        className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-medium rounded-lg px-4 py-2.5 transition-colors"
      >
        Evaluate Checklist
      </button>

      {result && (
        <div
          className={[
            "rounded-xl p-5 border",
            result.band.tone === "high"
              ? "bg-amber-950/40 border-amber-600 text-amber-100"
              : "bg-slate-900 border-slate-800 text-slate-200",
          ].join(" ")}
        >
          <h3 className="font-bold text-lg mb-1">{result.band.label}</h3>
          <p className="text-sm text-slate-400 mb-3">
            Weighted symptom score: {result.score} / {MAX_SCORE} (
            {result.percentage}%)
          </p>
          <p className="text-sm mb-3">{result.differential}</p>
          <p className="text-xs text-slate-500 italic">
            This is an educational self-screen, not a diagnosis. Please bring
            these results to a licensed clinician for proper evaluation.
          </p>
        </div>
      )}
    </div>
  );
}
