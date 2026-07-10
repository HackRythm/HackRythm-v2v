// frontend/src/components/MaternaWatch.jsx
import React, { useState, useEffect, useRef } from "react";
import MaternalTelemetrySimulator from "../utils/telemetryGenerator";
import { postTelemetry } from "../utils/api";
import VitalWave from "./VitalWave";
import FetalWatch from "./FetalWatch";

// ── Skeleton loader for vital cards ──────────────────────────────────────────
function VitalCardSkeleton() {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 animate-pulse">
      <div className="h-3 w-20 bg-slate-700 rounded mb-3" />
      <div className="h-7 w-16 bg-slate-700 rounded mb-1" />
      <div className="h-2 w-12 bg-slate-600 rounded" />
    </div>
  );
}

// ── Single vital display card ─────────────────────────────────────────────────
function VitalCard({ label, value, unit, status }) {
  const statusColor =
    status === "CRITICAL"
      ? "border-red-500 shadow-red-500/20"
      : status === "MODERATE"
      ? "border-amber-500 shadow-amber-500/20"
      : status === "ELEVATED"
      ? "border-yellow-400 shadow-yellow-400/20"
      : "border-slate-700";

  return (
    <div
      className={`bg-slate-900 border rounded-xl p-4 shadow-md transition-all duration-300 ${statusColor}`}
    >
      <p className="text-slate-400 text-xs uppercase tracking-widest mb-1">
        {label}
      </p>
      <p className="text-cyan-300 text-2xl font-bold font-mono">
        {value ?? "—"}
      </p>
      <p className="text-slate-500 text-xs mt-0.5">{unit}</p>
    </div>
  );
}

export default function MaternaWatch() {
  const [riskProfile, setRiskProfile] = useState("low");
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [latestVitals, setLatestVitals] = useState(null);
  const [alert, setAlert] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [isLive, setIsLive] = useState(false);
  const [backendOffline, setBackendOffline] = useState(false);
  const intervalRef = useRef(null);

  // ── Core fetch handler ──────────────────────────────────────────────────────
  async function handlePullLiveVitals() {
    if (isFetching) return;
    setIsFetching(true);
    setFetchError(null);

    const reading = MaternalTelemetrySimulator.generateReading(riskProfile);

    try {
      const payload = await postTelemetry(reading);
      setBackendOffline(false);
      setLatestVitals(reading);
      setVitalsHistory((prev) => [...prev, reading].slice(-30));

      const riskStatus = payload.risk_status;
      if (riskStatus === "CRITICAL" || riskStatus === "MODERATE") {
        setAlert({
          level: riskStatus,
          anomalies: payload.anomalies_detected || [],
        });
      } else {
        setAlert(null);
      }
    } catch (err) {
      // Detect network-level backend offline vs server error
      if (err.message.includes("Could not reach backend")) {
        setBackendOffline(true);
        setIsLive(false);
      } else {
        setFetchError(err.message);
      }
    } finally {
      setIsFetching(false);
    }
  }

  // ── Auto-poll toggle ────────────────────────────────────────────────────────
  useEffect(() => {
    if (isLive) {
      handlePullLiveVitals(); // immediate first fetch
      intervalRef.current = setInterval(handlePullLiveVitals, 5000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLive, riskProfile]);

  const VITAL_CARDS = latestVitals
    ? [
        { label: "Systolic BP",     value: latestVitals.sys_bp,           unit: "mmHg" },
        { label: "Diastolic BP",    value: latestVitals.dia_bp,           unit: "mmHg" },
        { label: "Heart Rate",      value: latestVitals.heart_rate,       unit: "bpm"  },
        { label: "SpO₂",            value: latestVitals.spo2,             unit: "%"    },
        { label: "Respiratory Rate",value: latestVitals.respiratory_rate, unit: "br/min"},
        { label: "Temperature",     value: latestVitals.temperature,      unit: "°C"   },
        { label: "Blood Glucose",   value: latestVitals.blood_glucose,    unit: "mg/dL"},
        { label: "HRV",             value: latestVitals.current_hrv,      unit: "ms"   },
      ]
    : [];

  return (
    <div className="space-y-6">

      {/* ── Backend Offline Banner ──────────────────────────────────────────── */}
      {backendOffline && (
        <div className="flex items-center gap-3 bg-red-950 border border-red-700 rounded-xl px-5 py-3 text-red-300 text-sm">
          <span className="text-lg">🔌</span>
          <span>
            <strong>Backend Offline.</strong> Start the FastAPI server at{" "}
            <code className="font-mono text-red-200">localhost:8000</code> and
            then resume live monitoring.
          </span>
        </div>
      )}

      {/* ── Alert Banner ───────────────────────────────────────────────────── */}
      {alert && (
        <div
          className={`flex items-start gap-3 rounded-xl px-5 py-4 border text-sm ${
            alert.level === "CRITICAL"
              ? "bg-red-950 border-red-600 text-red-200"
              : "bg-amber-950 border-amber-600 text-amber-200"
          }`}
        >
          <span className="text-xl mt-0.5">
            {alert.level === "CRITICAL" ? "🚨" : "⚠️"}
          </span>
          <div>
            <p className="font-semibold text-base mb-1">
              {alert.level} RISK DETECTED
            </p>
            {alert.anomalies.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 text-xs opacity-80">
                {alert.anomalies.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ── Controls Row ───────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs text-slate-400 uppercase tracking-widest mb-1">
            Simulation Profile
          </label>
          <select
            value={riskProfile}
            onChange={(e) => setRiskProfile(e.target.value)}
            disabled={isLive}
            className="bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500 disabled:opacity-50"
          >
            <option value="low">Low Risk (Healthy)</option>
            <option value="moderate">Moderate Risk</option>
            <option value="high">High Risk</option>
          </select>
        </div>

        {/* LIVE toggle */}
        <button
          onClick={() => setIsLive((v) => !v)}
          disabled={backendOffline}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 ${
            isLive
              ? "bg-red-600 hover:bg-red-700 text-white focus:ring-red-500 shadow-lg shadow-red-600/30"
              : "bg-cyan-600 hover:bg-cyan-700 text-white focus:ring-cyan-500"
          } disabled:opacity-40`}
        >
          {isLive ? (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
              </span>
              LIVE — Stop
            </>
          ) : (
            <>▶ Start Live Monitor</>
          )}
        </button>

        {/* Manual single pull */}
        <button
          onClick={handlePullLiveVitals}
          disabled={isFetching || isLive}
          className="px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm font-medium transition-colors disabled:opacity-40"
        >
          {isFetching ? "Pulling…" : "Pull Once"}
        </button>

        {isLive && (
          <span className="text-xs text-slate-500 italic self-center">
            Auto-refreshing every 5 s
          </span>
        )}
      </div>

      {fetchError && (
        <p className="text-red-400 text-sm px-1">⚠ {fetchError}</p>
      )}

      {/* ── Vital Cards Grid ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {isFetching && !latestVitals
          ? Array.from({ length: 8 }).map((_, i) => <VitalCardSkeleton key={i} />)
          : VITAL_CARDS.map((c) => (
              <VitalCard
                key={c.label}
                label={c.label}
                value={c.value}
                unit={c.unit}
                status={alert?.level}
              />
            ))}
      </div>

      {/* ── Waveform Chart ─────────────────────────────────────────────────── */}
      {vitalsHistory.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-300 text-sm font-semibold uppercase tracking-widest mb-3">
            BP Waveform Trace
          </h3>
          <VitalWave data={vitalsHistory} />
        </div>
      )}

      {/* ── Fetal Watch Panel ──────────────────────────────────────────────── */}
      <FetalWatch />
    </div>
  );
}
