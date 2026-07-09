import { useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { MaternalTelemetrySimulator } from "../utils/telemetryGenerator.js";
import VitalWave from "./VitalWave.jsx";

const simulator = new MaternalTelemetrySimulator();

const CHART_SPECS = [
  { key: "sysBp", label: "Systolic BP", unit: "mmHg" },
  { key: "diaBp", label: "Diastolic BP", unit: "mmHg" },
  { key: "heartRate", label: "Heart Rate", unit: "bpm" },
  { key: "spo2", label: "SpO₂", unit: "%" },
  { key: "respRate", label: "Respiratory Rate", unit: "breaths/min" },
  { key: "temperature", label: "Temperature", unit: "°C" },
  { key: "bloodGlucose", label: "Blood Glucose", unit: "mg/dL" },
];

export default function MaternaWatch() {
  // st.session_state.vitals_history equivalent — persists for the life of the tab session
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [feedType, setFeedType] = useState("low");

  const latest = vitalsHistory[vitalsHistory.length - 1];
  const activeAlerts = latest ? MaternalTelemetrySimulator.evaluateAlerts(latest) : [];

  const chartData = useMemo(
    () =>
      vitalsHistory.map((r, i) => ({
        ...r,
        label: `#${i + 1}`,
      })),
    [vitalsHistory]
  );

  function captureReading() {
    const reading = simulator.generateReading(feedType);
    setVitalsHistory((prev) => [...prev, reading]);
  }

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">MaternaWatch Telemetry Tracking</h1>
            <p className="text-sm text-muted mt-1">
              Engine 1 — Maternal Digital Twin. Simulated smartwatch vitals, refreshed on demand.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <VitalWave status={activeAlerts.length ? "alert" : "steady"} />
          </div>
        </div>
      </header>

      {/* Critical alert banners — fire whenever the latest capture crosses a clinical threshold */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2" role="alert">
          {activeAlerts.map((msg) => (
            <div
              key={msg}
              className="flex items-start gap-3 bg-alert/10 border border-alert/40 text-ink px-4 py-3 rounded-lg"
            >
              <span className="text-alert text-lg leading-none mt-0.5">⚠</span>
              <p className="text-sm">{msg}</p>
            </div>
          ))}
        </div>
      )}

      {/* Feed controls */}
      <div className="bg-panel border border-hairline rounded-xl p-5 panel-texture flex flex-col sm:flex-row sm:items-end gap-4">
        <label className="flex-1">
          <span className="block text-xs uppercase tracking-wide text-muted mb-2">Simulated feed</span>
          <select
            value={feedType}
            onChange={(e) => setFeedType(e.target.value)}
            className="w-full bg-panel2 border border-hairline rounded-lg px-3 py-2 text-sm text-ink focus:border-pulse outline-none"
          >
            <option value="low">Low Risk Baseline</option>
            <option value="high">High Risk (Preeclampsia / Sepsis Anomaly)</option>
          </select>
        </label>
        <button
          onClick={captureReading}
          className="bg-pulse text-void font-medium text-sm px-5 py-2.5 rounded-lg hover:brightness-95 active:brightness-90 transition"
        >
          Capture Smartwatch Data Stream
        </button>
        {vitalsHistory.length > 0 && (
          <button
            onClick={() => setVitalsHistory([])}
            className="text-sm text-muted hover:text-ink px-3 py-2.5 transition"
          >
            Clear history
          </button>
        )}
      </div>

      {/* Live charts */}
      {vitalsHistory.length === 0 ? (
        <div className="text-center py-16 text-muted text-sm border border-dashed border-hairline rounded-xl">
          No readings captured yet. Choose a feed above and capture your first data point.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {CHART_SPECS.map((spec) => (
            <div key={spec.key} className="bg-panel border border-hairline rounded-xl p-4 panel-texture">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-xs uppercase tracking-wide text-muted">{spec.label}</span>
                <span className="font-mono text-sm text-ink">
                  {latest ? latest[spec.key] : "—"}
                  <span className="text-muted text-xs ml-1">{spec.unit}</span>
                </span>
              </div>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#223047" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" hide />
                  <YAxis width={30} tick={{ fill: "#8CA0B8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#182640", border: "1px solid #223047", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#8CA0B8" }}
                  />
                  <Line
                    type="monotone"
                    dataKey={spec.key}
                    stroke="#4CE0D2"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
