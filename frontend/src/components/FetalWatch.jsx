// frontend/src/components/FetalWatch.jsx
import React, { useState } from "react";
import { postFetalCheck } from "../utils/api";

const INITIAL_HISTORY = [12, 10, 11];

export default function FetalWatch() {
  const [fetalHistory, setFetalHistory] = useState(INITIAL_HISTORY);
  const [kickCount, setKickCount] = useState("");
  const [alert, setAlert] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState(null);

  async function handleEvaluate() {
    if (kickCount === "" || Number.isNaN(Number(kickCount))) {
      setError("Enter a numeric 12-hour kick count before evaluating.");
      return;
    }

    setIsEvaluating(true);
    setError(null);

    try {
      const payload = await postFetalCheck(Number(kickCount), fetalHistory);

      if (payload.status === "CRITICAL_REDUCTION_ALERT") {
        setAlert(payload.clinical_alert_flag);
      } else {
        setAlert(null);
        setFetalHistory((prev) => [...prev, Number(kickCount)].slice(-14));
        setKickCount("");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsEvaluating(false);
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <h2 className="text-slate-100 font-semibold text-lg mb-1">
        FetalWatch — Kick Count Velocity
      </h2>
      <p className="text-xs text-slate-500 mb-4">
        Rolling baseline history: {fetalHistory.join(", ")}
      </p>

      <label className="block text-sm text-slate-400 mb-1">
        Current 12-hour kick count
      </label>
      <input
        type="number"
        min="0"
        value={kickCount}
        onChange={(e) => setKickCount(e.target.value)}
        placeholder="e.g. 11"
        className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-cyan-500"
      />

      <button
        type="button"
        onClick={handleEvaluate}
        disabled={isEvaluating}
        className="w-full bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-500 text-slate-100 font-medium rounded-lg px-4 py-2.5 transition-colors"
      >
        {isEvaluating ? "Evaluating…" : "Run Baseline Variance Velocity Evaluation"}
      </button>

      {error && <p className="text-amber-400 text-xs mt-3">{error}</p>}

      {alert && (
        <div className="mt-4 rounded-lg border border-red-500 bg-red-950/60 text-red-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl">⚠️</span>
            <h4 className="font-bold text-sm tracking-wide">
              CRITICAL REDUCTION ALERT
            </h4>
          </div>
          <p className="text-sm">{alert}</p>
        </div>
      )}
    </div>
  );
}
