// frontend/src/components/UnifiedAnalyticsPanel.jsx
import React, { useState, useEffect } from "react";

// =============================================================================
// UnifiedAnalyticsPanel
// =============================================================================
// Cross-module analytics dashboard panel that connects to the three HeraLink
// product pillars: MaternaWatch, EndoLens, and MilkMap. Reads latest state
// snapshots from localStorage to render real-time derived clinical metrics.

export default function UnifiedAnalyticsPanel() {
  const [vitals, setVitals] = useState(null);
  const [endoState, setEndoState] = useState(null);
  const [milkMapState, setMilkMapState] = useState(null);

  // Hydrate from localStorage and re-poll every 2 seconds for live updates
  useEffect(() => {
    function syncFromStorage() {
      try {
        const v = localStorage.getItem("heralink_latest_vitals");
        if (v) setVitals(JSON.parse(v));
      } catch {
        /* ignore corrupt data */
      }
      try {
        const e = localStorage.getItem("heralink_endolens_state");
        if (e) setEndoState(JSON.parse(e));
      } catch {
        /* ignore corrupt data */
      }
      try {
        const m = localStorage.getItem("heralink_milkmap_state");
        if (m) setMilkMapState(JSON.parse(m));
      } catch {
        /* ignore corrupt data */
      }
    }

    syncFromStorage();
    const interval = setInterval(syncFromStorage, 2000);
    return () => clearInterval(interval);
  }, []);

  // ── MaternaWatch Metrics ──────────────────────────────────────────────────
  const sysBp = vitals?.sys_bp ?? 0;
  const diaBp = vitals?.dia_bp ?? 0;
  const currentHrv = vitals?.current_hrv ?? 50;
  const baselineHrv = vitals?.baseline_hrv ?? 50;

  // Mean Arterial Pressure formula: MAP = (sys_bp + 2 * dia_bp) / 3
  const mapValue = sysBp > 0 ? Math.round((sysBp + 2 * diaBp) / 3) : 0;
  const mapCritical = mapValue >= 105;

  // Autonomic Stability Score: max(0, 100 - ((baseline - current) / baseline * 100))
  const autonomicScore =
    baselineHrv > 0
      ? Math.max(0, Math.round(100 - ((baselineHrv - currentHrv) / baselineHrv) * 100))
      : 100;

  // ── EndoLens Metrics ──────────────────────────────────────────────────────
  const activeSymptoms = endoState?.checkedCount ?? 0;
  const cyclicalBowelHits = endoState?.cyclicalBowelHits ?? 0;
  const deepPelvicFlag = endoState?.deepPelvicFlag ?? false;

  // DIE coefficient trigger: 2+ symptoms from visceral/cyclic bowel/deep pelvic groups
  const dieCoefficient =
    cyclicalBowelHits >= 2 || (cyclicalBowelHits >= 1 && deepPelvicFlag);

  // ── MilkMap Metrics ───────────────────────────────────────────────────────
  const lastDrug = milkMapState?.lastQuery ?? "—";
  const groqLatency = milkMapState?.latencyMs ?? null;
  const groqResponse = milkMapState?.response ?? "";

  // Safety classification pill derivation: parse Groq response for keywords
  function deriveSafetyClass(responseText) {
    const lower = (responseText || "").toLowerCase();
    if (lower.includes("unsafe") || lower.includes("avoid") || lower.includes("contraindicated") || lower.includes("high risk")) {
      return { label: "🚫 Unsafe", color: "bg-red-950/60 border-red-600 text-red-400" };
    }
    if (lower.includes("caution") || lower.includes("monitor") || lower.includes("limited")) {
      return { label: "⚠️ Caution", color: "bg-amber-950/60 border-amber-600 text-amber-400" };
    }
    if (lower.includes("safe") || lower.includes("compatible") || lower.includes("low risk") || lower.includes("preferred")) {
      return { label: "✅ Safe", color: "bg-emerald-950/60 border-emerald-600 text-emerald-400" };
    }
    return { label: "— Pending", color: "bg-slate-800 border-slate-700 text-slate-400" };
  }

  const safetyClass = deriveSafetyClass(groqResponse);

  return (
    <div className="space-y-4">
      {/* ═══════════════════════════════════════════════════════════════════════
          ROW 1: MaternaWatch Pillar — MAP + Autonomic Score
          ═══════════════════════════════════════════════════════════════════════ */}
      <div
        className={[
          "bg-slate-900 border rounded-xl p-5 shadow-lg transition-all duration-300",
          mapCritical
            ? "border-rose-600 shadow-[0_0_18px_rgba(244,63,94,0.35)]"
            : "border-slate-800",
        ].join(" ")}
      >
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">🚨</span>
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-widest font-mono">
            MaternaWatch Hemodynamics
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          {/* MAP Card */}
          <div className="bg-slate-950/60 rounded-lg p-4 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mb-1">
              Mean Arterial Pressure
            </p>
            <p
              className={[
                "text-3xl font-bold font-mono",
                mapCritical ? "text-rose-400" : "text-cyan-300",
              ].join(" ")}
            >
              {mapValue > 0 ? mapValue : "—"}
              <span className="text-sm text-slate-500 ml-1">mmHg</span>
            </p>
            {mapCritical && (
              <p className="text-[10px] text-rose-400 font-bold mt-1 animate-pulse">
                ⚠ MAP ≥ 105 — HYPERTENSIVE CRISIS RISK
              </p>
            )}
          </div>

          {/* Autonomic Score Card */}
          <div className="bg-slate-950/60 rounded-lg p-4 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mb-1">
              Autonomic Stability
            </p>
            <p className="text-3xl font-bold font-mono text-cyan-300">
              {autonomicScore}
              <span className="text-sm text-slate-500 ml-1">%</span>
            </p>
          </div>
        </div>

        {/* Autonomic Stability Progress Bar */}
        <div>
          <div className="flex justify-between text-[10px] text-slate-500 mb-1 font-mono">
            <span>HRV Stability Index</span>
            <span>{autonomicScore}%</span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className={[
                "h-2 rounded-full transition-all duration-700 ease-out",
                autonomicScore >= 70
                  ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                  : autonomicScore >= 40
                  ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]"
                  : "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]",
              ].join(" ")}
              style={{ width: `${autonomicScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          ROW 2: EndoLens Pillar — Symptom Density + DIE Coefficient
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">🧬</span>
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-widest font-mono">
            EndoLens Triage Vector
          </h3>
        </div>

        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mb-1">
              Symptom Density
            </p>
            <p className="text-2xl font-bold font-mono text-cyan-300">
              {activeSymptoms}
              <span className="text-sm text-slate-500 ml-1">Active Triggers</span>
            </p>
          </div>
          {activeSymptoms > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-cyan-950/40 border border-cyan-800 text-cyan-400 text-xs font-bold font-mono">
              {activeSymptoms} / 10 flagged
            </span>
          )}
        </div>

        {dieCoefficient ? (
          <div className="flex items-center gap-3 bg-red-950 border-2 border-red-600 rounded-xl p-4 text-red-200 text-sm font-semibold shadow-lg shadow-red-950/50 animate-pulse">
            <span className="text-xl">⚠️</span>
            <span>High-Risk DIE Coefficient Flagged — Deep Infiltrating Endometriosis indicator detected.</span>
          </div>
        ) : (
          <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-slate-400 text-sm">
            <span className="text-lg">✅</span>
            <span>Baseline nominal — No elevated DIE coefficient detected.</span>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          ROW 3: MilkMap Groq Pillar — Inference Telemetry
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">💊</span>
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-widest font-mono">
            MilkMap Inference Core
          </h3>
        </div>

        <div className="space-y-3">
          {/* Last Screened Compound */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mb-1">
                Last Screened Compound
              </p>
              <p className="text-lg font-bold text-slate-200 font-mono">{lastDrug}</p>
            </div>
            {/* Safety Classification Pill */}
            <span
              className={[
                "inline-flex items-center px-3 py-1.5 rounded-full border text-xs font-bold",
                safetyClass.color,
              ].join(" ")}
            >
              {safetyClass.label}
            </span>
          </div>

          {/* Groq Engine Latency */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mb-0.5">
                Groq Engine Latency
              </p>
              <p className="text-xl font-bold font-mono text-emerald-400">
                {groqLatency !== null ? `${(groqLatency / 1000).toFixed(3)}s` : "— awaiting query"}
              </p>
            </div>
            {groqLatency !== null && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-950/40 border border-emerald-800 text-emerald-400 text-[10px] font-bold font-mono">
                {groqLatency < 500 ? "⚡ ULTRA-FAST" : groqLatency < 1500 ? "✅ NOMINAL" : "🐢 ELEVATED"}
              </span>
            )}
          </div>
        </div>

        {/* Powered by footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 text-center">
          <p className="text-[10px] text-slate-600 font-mono tracking-widest">
            ⚡ Powered by Groq Ultra-Fast Inference Core
          </p>
        </div>
      </div>
    </div>
  );
}
