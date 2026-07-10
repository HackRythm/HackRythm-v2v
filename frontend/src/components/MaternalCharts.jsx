// frontend/src/components/MaternalCharts.jsx
import React from "react";
import { createPortal } from "react-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceDot,
} from "recharts";
import { getVitalHistory } from "../utils/telemetryStorage";

// Custom bedside dark-mode Tooltip renderer
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const timeStr = new Date(data.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const isHbp = data.sys_bp >= 160 || data.dia_bp >= 110;
    const isTachy = data.heart_rate >= 115;
    const isHypoxia = data.spo2 <= 93;

    return (
      <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl shadow-2xl font-sans text-xs space-y-2">
        <p className="text-slate-400 font-semibold mb-1">⏱️ Reading Time: {timeStr}</p>
        <div className="space-y-1">
          <p className="text-cyan-300 font-mono">
            BP: {data.sys_bp}/{data.dia_bp} mmHg
          </p>
          <p className="text-orange-400 font-mono">HR: {data.heart_rate} bpm</p>
          <p className="text-emerald-400 font-mono">SpO₂: {data.spo2}%</p>
          <p className="text-slate-400 font-mono">Temp: {data.temperature}°C</p>
        </div>

        {(isHbp || isTachy || isHypoxia) && (
          <div className="pt-2 border-t border-slate-800 space-y-1">
            {isHbp && (
              <p className="text-rose-400 font-bold flex items-center gap-1">
                ⚠️ Severe Hypertension Spike ({data.sys_bp}/{data.dia_bp})
              </p>
            )}
            {isTachy && (
              <p className="text-amber-400 font-bold flex items-center gap-1">
                ⚠️ Tachycardia Spike ({data.heart_rate} bpm)
              </p>
            )}
            {isHypoxia && (
              <p className="text-red-400 font-bold flex items-center gap-1">
                ⚠️ Hypoxia Drop ({data.spo2}%)
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
  return null;
};

export default function MaternalCharts({ user }) {
  const history = getVitalHistory(user?.user_id);

  if (history.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 font-mono text-sm">
        ℹ️ No telemetry records available yet. Start the live generator to see chart analytics.
      </div>
    );
  }

  // Format X-axis timestamp labels
  const formatXAxis = (tickItem) => {
    return new Date(tickItem).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  // Build high-visibility anomaly warning reference dots on the chart
  const renderAnomalyMarkers = () => {
    return history.flatMap((item, idx) => {
      const markers = [];

      // Severe Hypertension Spike
      if (item.sys_bp >= 160) {
        markers.push(
          <ReferenceDot
            key={`sys-spike-${idx}`}
            x={item.timestamp}
            y={item.sys_bp}
            r={7}
            fill="#f43f5e"
            stroke="#ffffff"
            strokeWidth={1.5}
            isFront={true}
          />
        );
      }
      if (item.dia_bp >= 110) {
        markers.push(
          <ReferenceDot
            key={`dia-spike-${idx}`}
            x={item.timestamp}
            y={item.dia_bp}
            r={7}
            fill="#f43f5e"
            stroke="#ffffff"
            strokeWidth={1.5}
            isFront={true}
          />
        );
      }

      // Tachycardia Spike
      if (item.heart_rate >= 115) {
        markers.push(
          <ReferenceDot
            key={`hr-spike-${idx}`}
            x={item.timestamp}
            y={item.heart_rate}
            r={7}
            fill="#d97706"
            stroke="#ffffff"
            strokeWidth={1.5}
            isFront={true}
          />
        );
      }

      // Hypoxia Drop
      if (item.spo2 <= 93) {
        markers.push(
          <ReferenceDot
            key={`spo2-spike-${idx}`}
            x={item.timestamp}
            y={item.spo2}
            r={7}
            fill="#dc2626"
            stroke="#ffffff"
            strokeWidth={1.5}
            isFront={true}
          />
        );
      }

      return markers;
    });
  };

  // CSV Exporter
  const handleExportCSV = () => {
    const headers = [
      "Timestamp",
      "Systolic BP (mmHg)",
      "Diastolic BP (mmHg)",
      "Heart Rate (bpm)",
      "SpO2 (%)",
      "Temperature (C)",
      "HRV (ms)"
    ];

    const rows = history.map((item) => [
      new Date(item.timestamp).toISOString(),
      item.sys_bp,
      item.dia_bp,
      item.heart_rate,
      item.spo2,
      item.temperature,
      item.current_hrv
    ]);

    const csvContent = [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `heralink_telemetry_${user?.user_id || "mother"}_export.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // PDF / Printable Report trigger
  const handlePrintPDF = () => {
    window.print();
  };

  // Summary Math calculations
  const sysVals = history.map(h => h.sys_bp);
  const diaVals = history.map(h => h.dia_bp);
  const hrVals = history.map(h => h.heart_rate);
  const spo2Vals = history.map(h => h.spo2);

  const avgSys = Math.round(sysVals.reduce((a, b) => a + b, 0) / history.length);
  const avgDia = Math.round(diaVals.reduce((a, b) => a + b, 0) / history.length);
  const maxHr = Math.max(...hrVals);
  const minSpo2 = Math.min(...spo2Vals);

  // Critical Spike Totals
  const hbpSpikes = history.filter(h => h.sys_bp >= 160 || h.dia_bp >= 110).length;
  const hrSpikes = history.filter(h => h.heart_rate >= 115).length;
  const spo2Spikes = history.filter(h => h.spo2 <= 93).length;

  return (
    <>
      {/* ── Global Styles for print media overrides ─────────────────────────── */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Hide main app root completely */
          body > *:not(#heralink-printable-report) {
            display: none !important;
          }
          /* Display printable report at body level */
          #heralink-printable-report {
            display: block !important;
            background: white !important;
            color: black !important;
            padding: 2.5rem !important;
            width: 100% !important;
          }
        }
      `}} />

      {/* ── SCREEN VIEW: Main Interactive Dashboard Panel ───────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl space-y-4 print:hidden">
        <div className="flex justify-between items-center flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <h3 className="text-slate-300 text-sm font-semibold uppercase tracking-widest">
              📊 Maternal Vital Sign Analytics
            </h3>
            <div className="flex gap-2">
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all duration-200"
                title="Download CSV"
              >
                📥 CSV
              </button>
              <button
                onClick={handlePrintPDF}
                className="flex items-center gap-1.5 px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 hover:text-cyan-200 border border-cyan-800 rounded-lg text-[10px] font-bold tracking-wider uppercase transition-all duration-200"
                title="Print detailed medical file PDF"
              >
                📄 Medical File
              </button>
            </div>
          </div>
          <div className="flex gap-4 text-[10px] text-slate-500 font-mono">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> HBP Spike (≥160/110)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-600" /> Tachycardia (≥115)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-red-600" /> Hypoxia (≤93%)
            </span>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={history}
              margin={{ top: 15, right: 20, left: -10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={formatXAxis}
                stroke="#64748b"
                tick={{ fontSize: 9, fontFamily: "monospace" }}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 9, fontFamily: "monospace" }}
                domain={[40, 200]}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: "11px", fontFamily: "sans-serif", paddingTop: "10px" }}
              />
              
              <Line
                type="monotone"
                dataKey="sys_bp"
                name="Systolic BP"
                stroke="#06b6d4"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="dia_bp"
                name="Diastolic BP"
                stroke="#0891b2"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="heart_rate"
                name="Heart Rate"
                stroke="#fb923c"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="spo2"
                name="Oxygen SpO₂"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
              />
              {renderAnomalyMarkers()}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── PRINT VIEW: Clinical Medical Record (Rendered at body level via Portal) ─ */}
      {createPortal(
        <div id="heralink-printable-report" className="hidden font-sans bg-white text-black space-y-6">
          {/* Report Header */}
          <div className="border-b-4 border-cyan-800 pb-4 flex justify-between items-end">
            <div>
              <h1 className="text-3xl font-extrabold text-cyan-900 tracking-tight">Heralink Medical Record</h1>
              <p className="text-xs uppercase tracking-widest text-slate-500 font-mono mt-1">
                Maternal Health Registry & Time-Series Report
              </p>
            </div>
            <div className="text-right text-xs text-slate-500 font-mono">
              <p>Generated: {new Date().toLocaleString()}</p>
              <p>Device ID: HL-WATCH-V2</p>
            </div>
          </div>

          {/* Patient Info Card Grid */}
          <div className="grid grid-cols-3 gap-4 border border-slate-300 p-4 rounded-lg bg-slate-50">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Patient Name</p>
              <p className="text-sm font-bold text-slate-800">{user?.name || "Patient Profile"}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Patient ID</p>
              <p className="text-sm font-mono text-slate-800">{user?.user_id || "Unregistered"}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Age / Sex</p>
              <p className="text-sm font-bold text-slate-800">{user?.age || "—"} Years / {user?.sex || "Female"}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Weight / Height</p>
              <p className="text-sm font-bold text-slate-800">{user?.weight || "—"} kg / {user?.height || "—"} cm</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Gynaecologist Contact</p>
              <p className="text-sm font-bold text-slate-800">{user?.gyno_contact || "Not Configured"}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-mono">Emergency Contact</p>
              <p className="text-sm font-bold text-slate-800">{user?.alternative_number || "—"}</p>
            </div>
          </div>

          {/* Clinical Statistics Summaries */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-900 border-b border-slate-200 pb-1">
              📋 Telemetry Summary Statistics
            </h3>
            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="border border-slate-200 p-3 rounded-lg bg-slate-50">
                <p className="text-[10px] text-slate-500 uppercase font-mono">Avg Blood Pressure</p>
                <p className="text-lg font-bold text-slate-800">{avgSys}/{avgDia} <span className="text-xs font-normal">mmHg</span></p>
              </div>
              <div className="border border-slate-200 p-3 rounded-lg bg-slate-50">
                <p className="text-[10px] text-slate-500 uppercase font-mono">Max Heart Rate</p>
                <p className="text-lg font-bold text-orange-600">{maxHr} <span className="text-xs font-normal">bpm</span></p>
              </div>
              <div className="border border-slate-200 p-3 rounded-lg bg-slate-50">
                <p className="text-[10px] text-slate-500 uppercase font-mono">Min Oxygen SpO₂</p>
                <p className="text-lg font-bold text-emerald-600">{minSpo2} <span className="text-xs font-normal">%</span></p>
              </div>
              <div className="border border-slate-200 p-3 rounded-lg bg-slate-50">
                <p className="text-[10px] text-slate-500 uppercase font-mono">Data Records</p>
                <p className="text-lg font-bold text-slate-800">{history.length} <span className="text-xs font-normal">logs</span></p>
              </div>
            </div>
          </div>

          {/* The Graphic LineChart printed cleanly for paper with a fixed size constraint */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-900 border-b border-slate-200 pb-1">
              📈 Vital Signs Graphic Trace
            </h3>
            <div className="bg-white border border-slate-200 p-2 rounded-lg flex justify-center">
              <LineChart
                width={700}
                height={260}
                data={history}
                margin={{ top: 15, right: 20, left: -10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={formatXAxis}
                  stroke="#334155"
                  tick={{ fontSize: 8, fontFamily: "monospace" }}
                />
                <YAxis
                  stroke="#334155"
                  tick={{ fontSize: 8, fontFamily: "monospace" }}
                  domain={[40, 200]}
                />
                <Legend wrapperStyle={{ fontSize: "10px", paddingTop: "5px" }} />
                
                <Line
                  type="monotone"
                  dataKey="sys_bp"
                  name="Systolic BP"
                  stroke="#0891b2"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="dia_bp"
                  name="Diastolic BP"
                  stroke="#0e7490"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="heart_rate"
                  name="Heart Rate"
                  stroke="#ea580c"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="spo2"
                  name="Oxygen SpO₂"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                />
                {renderAnomalyMarkers()}
              </LineChart>
            </div>
          </div>

          {/* Diagnostic Status Alerts */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-900 border-b border-slate-200 pb-1">
              ⚠️ Clinical Diagnostic Alerts
            </h3>
            {(hbpSpikes > 0 || hrSpikes > 0 || spo2Spikes > 0) ? (
              <div className="grid grid-cols-3 gap-4">
                {hbpSpikes > 0 && (
                  <div className="border border-red-200 bg-red-50 p-3 rounded-lg text-xs">
                    <p className="font-bold text-red-800">🚨 Severe Hypertension Spike</p>
                    <p className="text-slate-600 mt-1">Crossed clinical cutoff thresholds (≥160/110) a total of <strong>{hbpSpikes}</strong> times.</p>
                  </div>
                )}
                {hrSpikes > 0 && (
                  <div className="border border-amber-200 bg-amber-50 p-3 rounded-lg text-xs">
                    <p className="font-bold text-amber-800">⚠️ Tachycardia Event</p>
                    <p className="text-slate-600 mt-1">Heart rate met or exceeded 115 bpm <strong>{hrSpikes}</strong> times.</p>
                  </div>
                )}
                {spo2Spikes > 0 && (
                  <div className="border border-red-200 bg-red-50 p-3 rounded-lg text-xs">
                    <p className="font-bold text-red-800">🚨 Hypoxia Drop Event</p>
                    <p className="text-slate-600 mt-1">Oxygen levels dropped below critical levels (≤93%) <strong>{spo2Spikes}</strong> times.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-emerald-200 bg-emerald-50 text-emerald-800 p-4 rounded-lg text-xs font-semibold">
                ✅ All historical vital telemetry records lie within standard physiological limits. No anomalies detected.
              </div>
            )}
          </div>

          {/* Clinician Signature Footer */}
          <div className="pt-12 grid grid-cols-2 gap-10 text-xs">
            <div>
              <p className="text-slate-500 uppercase font-mono">Patient / Guardian Signature</p>
              <div className="border-b border-slate-400 h-10 w-2/3" />
            </div>
            <div className="text-right">
              <p className="text-slate-500 uppercase font-mono">Attending Obstetrician Verification</p>
              <div className="border-b border-slate-400 h-10 w-2/3 ml-auto" />
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
