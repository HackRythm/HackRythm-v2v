// frontend/src/components/MaternaWatch.jsx
import React, { useState } from "react";
import MaternalTelemetrySimulator from "../utils/telemetryGenerator";
import { postTelemetry } from "../utils/api";
import VitalWave from "./VitalWave";
import FetalWatch from "./FetalWatch";

export default function MaternaWatch() {
  const [riskProfile, setRiskProfile] = useState("low");
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [latestVitals, setLatestVitals] = useState(null);
  const [alert, setAlert] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  async function handlePullLiveVitals() {
    setIsFetching(true);
    setFetchError(null);

    const reading = MaternalTelemetrySimulator.generateReading(riskProfile);

    try {
      const payload = await postTelemetry(reading);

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
      setFetchError(err.message);
    } finally {
      setIsFetching(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Column 1: Controls */}
      <div className="space-y-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-slate-100 font-semibold text-lg mb-4">
            Telemetry Controls
          </h2>

          <label className="block text-sm text-slate-400 mb-1">
            Simulation Profile
          </label>
          <select
            value={riskProfile}
            onChange={(e) => setRiskProfile(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          >
            <option value="low">Low Risk Baseline</option>
            <option value="high">High Risk Anomaly Spikes</option>
          </select>

          <button
            type="button"
            onClick={handlePullLiveVitals}
            disabled={isFetching}
            className="w-full bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-medium rounded-lg px-4 py-2.5 transition-colors"
          >
            {isFetching ? "Pulling stream…" : "Pull Live Smartwatch Vital Stream"}
          </button>

          {fetchError && (
            <p className="text-amber-400 text-xs mt-3">{fetchError}</p>
          )}
        </div>

        {alert && (
          <div
            className={[
              "relative rounded-xl p-5 border shadow-lg",
              alert.level === "CRITICAL"
                ? "bg-red-950/60 border-red-500 text-red-200"
                : "bg-amber-950/50 border-amber-500 text-amber-200",
            ].join(" ")}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">
                {alert.level === "CRITICAL" ? "🚨" : "⚠️"}
              </span>
              <h3 className="font-bold tracking-wide">
                {alert.level} RISK STATUS DETECTED
              </h3>
            </div>
            <ul className="list-disc list-inside space-y-1 text-sm">
              {alert.anomalies.length > 0 ? (
                alert.anomalies.map((item, i) => <li key={i}>{item}</li>)
              ) : (
                <li>Anomalies flagged by backend without detail payload.</li>
              )}
            </ul>
          </div>
        )}

        <FetalWatch />
      </div>

      {/* Column 2: Visualization */}
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <MetricCell label="Systolic BP" value={latestVitals?.sys_bp} unit="mmHg" />
          <MetricCell label="Diastolic BP" value={latestVitals?.dia_bp} unit="mmHg" />
          <MetricCell label="SpO2" value={latestVitals?.spo2} unit="%" />
          <MetricCell label="Core Temp" value={latestVitals?.temperature} unit="°C" />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-slate-100 font-semibold text-lg mb-4">
            Rolling Blood Pressure Trace
          </h2>
          <VitalWave data={vitalsHistory} />
        </div>
      </div>
    </div>
  );
}

function MetricCell({ label, value, unit }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs text-slate-500 uppercase tracking-wide">
        {label}
      </span>
      <span className="text-2xl font-bold text-cyan-300">
        {value !== undefined && value !== null ? value : "—"}
        <span className="text-sm text-slate-500 ml-1 font-normal">{unit}</span>
      </span>
    </div>
  );
}
