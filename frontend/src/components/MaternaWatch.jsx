import React, { useState, useEffect, useRef } from "react";
import MaternalTelemetrySimulator from "../utils/telemetryGenerator";
import { postTelemetry, API_BASE } from "../utils/api";
import MaternalCharts from "./MaternalCharts";
import FetalWatch from "./FetalWatch";
import { saveVitalRecord, getVitalHistory } from "../utils/telemetryStorage";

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
  const isGlowMetric = ["Systolic BP", "Diastolic BP", "SpO₂", "Temperature"].includes(label);
  const statusColor =
    isGlowMetric && status === "CRITICAL"
      ? "border-rose-600 shadow-[0_0_15px_rgba(244,63,94,0.5)] shadow-rose-600/50"
      : isGlowMetric && status === "MODERATE"
      ? "border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)] shadow-amber-500/50"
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

export default function MaternaWatch({ user }) {
  const [riskProfile, setRiskProfile] = useState("low");
  const [vitalsHistory, setVitalsHistory] = useState(() => getVitalHistory(user?.user_id));
  const [latestVitals, setLatestVitals] = useState(null);
  const [alert, setAlert] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [isLive, setIsLive] = useState(false);
  const [backendOffline, setBackendOffline] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const intervalRef = useRef(null);

  // ── Fetch Audit Logs ────────────────────────────────────────────────────────
  async function fetchAuditLogs() {
    const userId = user?.user_id;
    if (!userId) return;
    try {
      const res = await fetch(`${API_BASE}/api/logs?user_id=${encodeURIComponent(userId)}`, {
        headers: {
          "bypass-tunnel-reminder": "true",
          "X-Tunnel-Skip-AntiPhishing-Page": "true",
        },
      });
      if (res.ok) {
        const logs = await res.json();
        setAuditLogs(logs);
      }
    } catch (err) {
      console.warn("Failed to fetch clinical audit logs:", err);
    }
  }

  // ── Core fetch handler ──────────────────────────────────────────────────────
  async function handlePullLiveVitals() {
    if (isFetching) return;
    setIsFetching(true);
    setFetchError(null);

    const reading = MaternalTelemetrySimulator.generateReading(riskProfile);
    
    // Save to Local Storage Data Persistence Layer
    if (user?.user_id) {
      saveVitalRecord(user.user_id, reading);
    }

    setLatestVitals(reading);
    setVitalsHistory(getVitalHistory(user?.user_id));

    // Persist latest vitals to localStorage for UnifiedAnalyticsPanel
    try {
      localStorage.setItem("heralink_latest_vitals", JSON.stringify(reading));
    } catch { /* quota exceeded guard */ }

    const readingWithUser = { ...reading, user_id: user?.user_id };

    try {
      const payload = await postTelemetry(readingWithUser);
      setBackendOffline(false);

      const riskStatus = payload.risk_status;
      if (riskStatus === "CRITICAL" || riskStatus === "MODERATE") {
        setAlert({
          level: riskStatus,
          anomalies: payload.anomalies_detected || [],
        });
      } else {
        setAlert(null);
      }
      
      // Sync the clinical logs feed on successfully posting telemetry
      await fetchAuditLogs();

    } catch (err) {
      // Detect network-level backend offline vs server error
      setBackendOffline(true);
    } finally {
      setIsFetching(false);
    }
  }

  // ── Auto-poll toggle ────────────────────────────────────────────────────────
  useEffect(() => {
    if (user?.user_id) {
      fetchAuditLogs(); // load initial logs
    }
  }, [user?.user_id]);

  useEffect(() => {
    if (isLive) {
      handlePullLiveVitals(); // immediate first fetch
      intervalRef.current = setInterval(handlePullLiveVitals, 5000);
      window.maternaWatchInterval = intervalRef.current;
    } else {
      clearInterval(intervalRef.current);
      if (window.maternaWatchInterval === intervalRef.current) {
        window.maternaWatchInterval = null;
      }
    }
    return () => {
      clearInterval(intervalRef.current);
      if (window.maternaWatchInterval === intervalRef.current) {
        window.maternaWatchInterval = null;
      }
    };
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
        <div className="w-full bg-amber-500 border border-amber-600 text-slate-950 font-bold px-4 py-2 text-center text-sm shadow-md animate-pulse rounded-xl">
          ⚠️ Backend Offline Backup Mode Active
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

        {/* Prominent 🔴 LIVE Toggle Button */}
        <button
          onClick={() => setIsLive((v) => !v)}
          disabled={backendOffline}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 ${
            isLive
              ? "bg-red-600 hover:bg-red-700 text-white focus:ring-red-500 shadow-lg shadow-red-600/30"
              : "bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700"
          } disabled:opacity-40`}
        >
          🔴 LIVE
          {isLive && (
            <span className="relative flex h-2 w-2 ml-1">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
            </span>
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
        {!latestVitals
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

      {/* ── Visual Graph Interface ─────────────────────────────────────────── */}
      <MaternalCharts user={user} />

      {/* ── System Clinical Audit Logs Feed ────────────────────────────────── */}
      <div className="bg-slate-950 border border-slate-850 rounded-xl p-5 font-mono text-xs shadow-2xl">
        <h3 className="text-slate-400 text-sm font-semibold uppercase tracking-widest mb-3 flex items-center gap-2">
          <span>📁</span> System Clinical Audit Logs
        </h3>
        <div className="h-40 overflow-y-auto space-y-1.5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent pr-2">
          {auditLogs.length === 0 ? (
            <p className="text-slate-600 italic">No clinical audit log entries retrieved.</p>
          ) : (
            [...auditLogs].reverse().map((log, idx) => {
              const dateStr = new Date(log.timestamp).toLocaleString();
              const alerts = log.analysis?.anomalies_detected?.join(", ") || "None";
              const risk = log.analysis?.risk_status || "LOW";
              const riskColor = risk === "CRITICAL" ? "text-rose-400" : risk === "MODERATE" ? "text-amber-400" : "text-emerald-400";
              return (
                <div key={idx} className="border-b border-slate-900 pb-1.5 last:border-0 last:pb-0">
                  <span className="text-slate-500">[{dateStr}]</span>{" "}
                  <span className={`font-bold ${riskColor}`}>[{risk}]</span>{" "}
                  <span className="text-slate-300">Vitals: BP={log.vitals?.sys_bp}/{log.vitals?.dia_bp} HR={log.vitals?.heart_rate} SpO₂={log.vitals?.spo2} Temp={log.vitals?.temperature}°C</span>{" "}
                  {log.analysis?.anomalies_detected?.length > 0 && (
                    <span className="text-rose-400 font-semibold ml-2">⚠️ {alerts}</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── Fetal Watch Panel ──────────────────────────────────────────────── */}
      <FetalWatch />
    </div>
  );
}
