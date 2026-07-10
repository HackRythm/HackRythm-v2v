// frontend/src/components/MaternalCharts.jsx
import React from "react";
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

  const handleExportCSV = () => {
    if (history.length === 0) return;
    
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

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <h3 className="text-slate-300 text-sm font-semibold uppercase tracking-widest">
            📊 Maternal Vital Sign Analytics
          </h3>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 rounded-lg text-xs font-semibold tracking-wider uppercase font-sans transition-all duration-200"
            title="Download full history as CSV"
          >
            📥 Export CSV
          </button>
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
            
            {/* Vitals Lines */}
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

            {/* Anomaly Reference Warning Circles Overlay */}
            {renderAnomalyMarkers()}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
