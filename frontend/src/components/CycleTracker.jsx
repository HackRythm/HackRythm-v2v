// frontend/src/components/CycleTracker.jsx
import React, { useState, useEffect, useCallback } from "react";
import { postCycleLog, getCycleHistory, postCyclePredict } from "../utils/api";

// ── Helpers ──────────────────────────────────────────────────────────────────
function isoToDisplay(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
      day: "numeric", month: "short", year: "numeric",
    });
  } catch { return iso; }
}

function daysBetween(a, b) {
  try {
    return Math.abs(
      Math.round((new Date(b) - new Date(a)) / 86400000)
    );
  } catch { return 0; }
}

const FLOW_OPTIONS = ["Light", "Moderate", "Heavy", "Very Heavy"];
const SYMPTOM_OPTIONS = [
  "Cramps", "Bloating", "Headache", "Back pain", "Mood swings",
  "Fatigue", "Breast tenderness", "Nausea", "Acne", "Food cravings",
];

// ── Calendar ─────────────────────────────────────────────────────────────────
function MiniCalendar({ history, prediction }) {
  const today = new Date();
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Build sets of highlighted dates
  const cycleRanges = history.map(e => ({
    start: e.start_date ? new Date(e.start_date + "T00:00:00") : null,
    end: e.end_date ? new Date(e.end_date + "T00:00:00") : null,
  })).filter(r => r.start);

  const predStart = prediction?.predicted_next_start ? new Date(prediction.predicted_next_start + "T00:00:00") : null;
  const predEnd = prediction?.predicted_next_end ? new Date(prediction.predicted_next_end + "T00:00:00") : null;
  const ovStart = prediction?.ovulation_window_start ? new Date(prediction.ovulation_window_start + "T00:00:00") : null;
  const ovEnd = prediction?.ovulation_window_end ? new Date(prediction.ovulation_window_end + "T00:00:00") : null;

  function getClass(d) {
    const date = new Date(year, month, d);
    const dateStr = date.toISOString().split("T")[0];

    // Today
    if (date.toDateString() === today.toDateString())
      return "bg-cyan-600 text-white font-bold rounded-full";

    // Past cycles
    for (const r of cycleRanges) {
      if (r.start && date >= r.start && (!r.end || date <= r.end))
        return "bg-rose-800/70 text-rose-200 rounded-md";
    }
    // Predicted period
    if (predStart && predEnd && date >= predStart && date <= predEnd)
      return "bg-purple-700/60 text-purple-200 rounded-md";
    // Ovulation window
    if (ovStart && ovEnd && date >= ovStart && date <= ovEnd)
      return "bg-teal-700/60 text-teal-200 rounded-md";

    return "text-slate-400 hover:bg-slate-700 rounded-md";
  }

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const blanks = Array(firstDay).fill(null);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="text-slate-400 hover:text-cyan-400 px-2 py-1 rounded transition-colors">‹</button>
        <p className="text-sm font-semibold text-slate-200">
          {viewDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </p>
        <button onClick={nextMonth} className="text-slate-400 hover:text-cyan-400 px-2 py-1 rounded transition-colors">›</button>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {DAY_LABELS.map(d => (
          <div key={d} className="text-center text-[10px] text-slate-500 font-semibold">{d}</div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-1">
        {blanks.map((_, i) => <div key={`b${i}`} />)}
        {days.map(d => (
          <div key={d} className={`text-center text-xs py-1.5 cursor-default transition-colors ${getClass(d)}`}>
            {d}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-slate-700">
        <span className="flex items-center gap-1 text-[10px] text-slate-400">
          <span className="w-3 h-3 rounded-sm bg-rose-800/70 inline-block" /> Past cycles
        </span>
        <span className="flex items-center gap-1 text-[10px] text-slate-400">
          <span className="w-3 h-3 rounded-sm bg-purple-700/60 inline-block" /> Predicted period
        </span>
        <span className="flex items-center gap-1 text-[10px] text-slate-400">
          <span className="w-3 h-3 rounded-sm bg-teal-700/60 inline-block" /> Ovulation window
        </span>
        <span className="flex items-center gap-1 text-[10px] text-slate-400">
          <span className="w-3 h-3 rounded-full bg-cyan-600 inline-block" /> Today
        </span>
      </div>
    </div>
  );
}

// ── SVG Trend Graph ───────────────────────────────────────────────────────────
function TrendGraph({ history }) {
  const dated = history
    .filter(e => e.start_date && e.end_date)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const lengths = [];
  for (let i = 1; i < dated.length; i++) {
    const diff = daysBetween(dated[i - 1].start_date, dated[i].start_date);
    if (diff >= 14 && diff <= 60) lengths.push({ label: dated[i].start_date.slice(0, 7), value: diff });
  }

  if (lengths.length < 2) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center text-slate-500 text-sm py-8">
        Log at least 2 cycles to see the trend graph.
      </div>
    );
  }

  const W = 380, H = 120, PAD = 28;
  const values = lengths.map(l => l.value);
  const minV = Math.min(...values) - 2;
  const maxV = Math.max(...values) + 2;
  const range = maxV - minV || 1;

  const pts = lengths.map((l, i) => ({
    x: PAD + (i / (lengths.length - 1)) * (W - PAD * 2),
    y: H - PAD - ((l.value - minV) / range) * (H - PAD * 2),
    label: l.label,
    value: l.value,
  }));

  const polyline = pts.map(p => `${p.x},${p.y}`).join(" ");

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-3">Cycle Length Trend (days)</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28">
        {/* Grid lines */}
        {[0, 0.5, 1].map(t => (
          <line key={t}
            x1={PAD} x2={W - PAD}
            y1={PAD + t * (H - PAD * 2)} y2={PAD + t * (H - PAD * 2)}
            stroke="#334155" strokeWidth="1" />
        ))}
        {/* Y-axis labels */}
        {[0, 0.5, 1].map(t => (
          <text key={t} x={PAD - 4} y={PAD + t * (H - PAD * 2) + 4}
            textAnchor="end" fontSize="9" fill="#64748b">
            {Math.round(maxV - t * range)}
          </text>
        ))}
        {/* Area fill */}
        <polygon
          points={`${pts[0].x},${H - PAD} ${polyline} ${pts[pts.length - 1].x},${H - PAD}`}
          fill="rgba(139,92,246,0.12)" />
        {/* Line */}
        <polyline points={polyline} fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinejoin="round" />
        {/* Dots */}
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="4" fill="#7c3aed" stroke="#1e293b" strokeWidth="2" />
            <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="9" fill="#c4b5fd">{p.value}d</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function CycleTracker({ user }) {
  const userId = user?.user_id;

  // Form state
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flow, setFlow] = useState("Moderate");
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null);

  // Data state
  const [history, setHistory] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [predLoading, setPredLoading] = useState(false);
  const [predError, setPredError] = useState(null);

  const loadHistory = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await getCycleHistory(userId);
      setHistory(Array.isArray(data) ? data : []);
    } catch { setHistory([]); }
  }, [userId]);

  const runPrediction = useCallback(async () => {
    if (!userId) return;
    setPredLoading(true);
    setPredError(null);
    try {
      const result = await postCyclePredict(userId);
      setPrediction(result);
    } catch (e) {
      setPredError(e.message || "Prediction failed");
    } finally {
      setPredLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (history.length > 0) runPrediction();
  }, [history.length]);

  function toggleSymptom(s) {
    setSelectedSymptoms(prev =>
      prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]
    );
  }

  async function handleSave() {
    if (!startDate) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      await postCycleLog({
        user_id: userId,
        start_date: startDate,
        end_date: endDate || null,
        flow_intensity: flow,
        symptoms: selectedSymptoms.join(", "),
        notes,
      });
      setSaveMsg("✓ Cycle logged successfully.");
      setStartDate(""); setEndDate(""); setFlow("Moderate");
      setSelectedSymptoms([]); setNotes("");
      await loadHistory();
    } catch (e) {
      setSaveMsg(`⚠ ${e.message}`);
    } finally {
      setSaving(false);
    }
  }

  const CONFIDENCE_COLOR = {
    High: "bg-emerald-900 text-emerald-300 border-emerald-700",
    Medium: "bg-amber-900 text-amber-300 border-amber-700",
    Low: "bg-slate-700 text-slate-300 border-slate-600",
  };
  const TREND_ICON = { Stable: "→", Lengthening: "↗", Shortening: "↘", "Insufficient data": "—" };

  return (
    <div className="space-y-6">

      {/* ── Calendar + Prediction side-by-side ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <MiniCalendar history={history} prediction={prediction} />

        {/* AI Prediction Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold">AI Cycle Prediction</p>
            <button
              onClick={runPrediction}
              disabled={predLoading}
              className="text-xs px-3 py-1.5 bg-purple-700 hover:bg-purple-600 text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {predLoading ? "Analyzing…" : "↻ Refresh"}
            </button>
          </div>

          {predLoading && (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-slate-700 rounded w-full" />
              <div className="h-3 bg-slate-700 rounded w-4/5" />
              <div className="h-3 bg-slate-700 rounded w-3/5" />
            </div>
          )}

          {predError && <p className="text-amber-400 text-sm">⚠ {predError}</p>}

          {prediction && !predLoading && (
            <div className="space-y-3">
              {/* Confidence + trend */}
              <div className="flex gap-2 flex-wrap">
                <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${CONFIDENCE_COLOR[prediction.confidence] || CONFIDENCE_COLOR.Low}`}>
                  Confidence: {prediction.confidence}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full border border-slate-600 bg-slate-800 text-slate-300 font-semibold">
                  {TREND_ICON[prediction.trend] || "—"} {prediction.trend}
                </span>
                {prediction.irregular_pattern_detected && (
                  <span className="text-xs px-2.5 py-1 rounded-full border border-rose-700 bg-rose-950 text-rose-300 font-semibold">
                    ⚠ Irregular pattern detected
                  </span>
                )}
              </div>

              {/* Windows */}
              <div className="grid grid-cols-1 gap-2">
                <div className="bg-purple-950/50 border border-purple-800/60 rounded-lg p-3">
                  <p className="text-[10px] text-purple-400 uppercase tracking-wider mb-1">Next Period Window</p>
                  <p className="text-sm font-semibold text-purple-200">
                    {isoToDisplay(prediction.predicted_next_start)} → {isoToDisplay(prediction.predicted_next_end)}
                  </p>
                </div>
                <div className="bg-teal-950/50 border border-teal-800/60 rounded-lg p-3">
                  <p className="text-[10px] text-teal-400 uppercase tracking-wider mb-1">Ovulation Window</p>
                  <p className="text-sm font-semibold text-teal-200">
                    {isoToDisplay(prediction.ovulation_window_start)} → {isoToDisplay(prediction.ovulation_window_end)}
                  </p>
                </div>
              </div>

              {/* Mean cycle */}
              <p className="text-xs text-slate-500">
                Mean cycle: <span className="text-slate-300 font-semibold">{prediction.mean_cycle_length} days</span>
                {prediction.stddev > 0 && <> ± {prediction.stddev} days</>}
                {" · "}{prediction.cycle_count} cycle{prediction.cycle_count !== 1 ? "s" : ""} logged
              </p>
            </div>
          )}

          {!prediction && !predLoading && !predError && (
            <p className="text-slate-500 text-sm">Log your first cycle below to generate AI predictions.</p>
          )}
        </div>
      </div>

      {/* ── Trend Graph ─────────────────────────────────────────────────────── */}
      <TrendGraph history={history} />

      {/* ── AI Insights ─────────────────────────────────────────────────────── */}
      {prediction?.ai_insights && !predLoading && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span>🤖</span>
            <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold">AI Health Insights — LLaMA 3</p>
          </div>
          <div className="space-y-2">
            {prediction.ai_insights.split(/\n+/).filter(Boolean).map((para, i) => (
              <p key={i} className="text-slate-300 text-sm leading-relaxed">{para}</p>
            ))}
          </div>

          {prediction.influencing_factors?.length > 0 && (
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 mt-3">Influencing Factors</p>
              <div className="flex flex-wrap gap-2">
                {prediction.influencing_factors.map((f, i) => (
                  <span key={i} className="text-xs px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-full text-slate-300">{f}</span>
                ))}
              </div>
            </div>
          )}

          {prediction.recommendations?.length > 0 && (
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 mt-3">Personalized Recommendations</p>
              <ul className="space-y-1">
                {prediction.recommendations.map((r, i) => (
                  <li key={i} className="text-sm text-slate-300 flex gap-2">
                    <span className="text-purple-400 shrink-0">•</span>{r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {prediction.consult_advice && (
            <div className="bg-amber-950/40 border border-amber-800/50 rounded-lg p-3 mt-2">
              <p className="text-xs text-amber-400 uppercase tracking-wider mb-1">Medical Consultation Advisory</p>
              <p className="text-sm text-amber-200">{prediction.consult_advice}</p>
            </div>
          )}

          <p className="text-[10px] text-slate-600 pt-2 border-t border-slate-800">
            ⚕ AI-generated predictions only — not a confirmed medical diagnosis.
          </p>
        </div>
      )}

      {/* ── Log New Cycle ────────────────────────────────────────────────────── */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="text-slate-200 font-semibold text-sm flex items-center gap-2">
          🗓 Log a New Cycle
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Period Start Date *</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-sm focus:outline-none focus:border-cyan-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Period End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              min={startDate}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-sm focus:outline-none focus:border-cyan-500 transition-colors"
            />
          </div>
        </div>

        {/* Flow intensity */}
        <div>
          <label className="block text-xs text-slate-400 mb-2">Flow Intensity</label>
          <div className="flex gap-2 flex-wrap">
            {FLOW_OPTIONS.map(opt => (
              <button
                key={opt}
                onClick={() => setFlow(opt)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors font-medium ${
                  flow === opt
                    ? "bg-purple-800 border-purple-600 text-purple-200"
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Symptoms */}
        <div>
          <label className="block text-xs text-slate-400 mb-2">Symptoms (optional)</label>
          <div className="flex flex-wrap gap-2">
            {SYMPTOM_OPTIONS.map(s => (
              <button
                key={s}
                onClick={() => toggleSymptom(s)}
                className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                  selectedSymptoms.includes(s)
                    ? "bg-rose-900 border-rose-700 text-rose-300"
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Notes (optional)</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={2}
            placeholder="Any additional observations..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 text-sm focus:outline-none focus:border-cyan-500 transition-colors resize-none"
          />
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={handleSave}
            disabled={!startDate || saving}
            className="px-5 py-2.5 bg-purple-700 hover:bg-purple-600 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save Cycle"}
          </button>
          {saveMsg && (
            <p className={`text-sm ${saveMsg.startsWith("✓") ? "text-emerald-400" : "text-amber-400"}`}>
              {saveMsg}
            </p>
          )}
        </div>
      </div>

      {/* ── Cycle History Table ──────────────────────────────────────────────── */}
      {history.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-200 font-semibold text-sm mb-4">📋 Cycle History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-left text-slate-500 font-semibold py-2 pr-4">Start</th>
                  <th className="text-left text-slate-500 font-semibold py-2 pr-4">End</th>
                  <th className="text-left text-slate-500 font-semibold py-2 pr-4">Duration</th>
                  <th className="text-left text-slate-500 font-semibold py-2 pr-4">Flow</th>
                  <th className="text-left text-slate-500 font-semibold py-2">Symptoms</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((entry, i) => (
                  <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 pr-4 text-slate-300">{isoToDisplay(entry.start_date)}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{entry.end_date ? isoToDisplay(entry.end_date) : "—"}</td>
                    <td className="py-2.5 pr-4 text-slate-300">
                      {entry.start_date && entry.end_date ? `${daysBetween(entry.start_date, entry.end_date)}d` : "—"}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="px-2 py-0.5 bg-rose-950 border border-rose-800 rounded-full text-rose-300">
                        {entry.flow_intensity || "—"}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-500 max-w-xs truncate">{entry.symptoms || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
