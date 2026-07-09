// frontend/src/components/VitalWave.jsx
//
// A hand-rolled <canvas> bedside-monitor trace. Deliberately not a charting
// library component: this is meant to look like the sweeping cyan line on a
// real vitals monitor, including the grid backdrop and a moving sweep head.

import React, { useEffect, useRef } from "react";

const GRID_COLOR = "rgba(56, 189, 248, 0.08)"; // faint cyan grid
const AXIS_LABEL_COLOR = "#475569"; // slate-600

const DEFAULT_SERIES = [
  { key: "sys_bp", color: "#22d3ee", label: "Systolic" },
  { key: "dia_bp", color: "#0e7490", label: "Diastolic" },
];

export default function VitalWave({
  data = [],
  series = DEFAULT_SERIES,
  height = 260,
  emptyLabel = "Pull a live reading to begin plotting the trace.",
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const sweepRef = useRef(0);
  const animationFrameRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;

    function resizeCanvas() {
      const width = container.clientWidth;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();

    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, [height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    function draw() {
      const width = canvas.clientWidth;
      const h = canvas.clientHeight;

      ctx.clearRect(0, 0, width, h);

      // --- grid backdrop ---
      ctx.strokeStyle = GRID_COLOR;
      ctx.lineWidth = 1;
      const cols = 12;
      const rows = 5;
      for (let c = 0; c <= cols; c++) {
        const x = (width / cols) * c;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        const y = (h / rows) * r;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      if (!data || data.length === 0) {
        ctx.fillStyle = AXIS_LABEL_COLOR;
        ctx.font = "13px ui-sans-serif, system-ui";
        ctx.textAlign = "center";
        ctx.fillText(emptyLabel, width / 2, h / 2);
        animationFrameRef.current = requestAnimationFrame(draw);
        return;
      }

      // --- compute shared scale across all series ---
      const allValues = series.flatMap((s) =>
        data.map((d) => Number(d[s.key])).filter((v) => !Number.isNaN(v))
      );
      const min = Math.min(...allValues);
      const max = Math.max(...allValues);
      const paddedMin = min - (max - min || 10) * 0.15;
      const paddedMax = max + (max - min || 10) * 0.15;

      const paddingX = 12;
      const plotWidth = width - paddingX * 2;

      function toXY(index, value) {
        const x =
          paddingX +
          (data.length === 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
        const norm = (value - paddedMin) / (paddedMax - paddedMin || 1);
        const y = h - norm * (h - 20) - 10;
        return [x, y];
      }

      series.forEach((s) => {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.lineJoin = "round";
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();

        data.forEach((point, idx) => {
          const value = Number(point[s.key]);
          if (Number.isNaN(value)) return;
          const [x, y] = toXY(idx, value);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });

        ctx.stroke();
        ctx.shadowBlur = 0;

        // marker dot on the latest point
        const lastPoint = data[data.length - 1];
        const lastValue = Number(lastPoint[s.key]);
        if (!Number.isNaN(lastValue)) {
          const [lx, ly] = toXY(data.length - 1, lastValue);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // --- sweep head (purely decorative bedside-monitor feel) ---
      sweepRef.current = (sweepRef.current + 1.2) % width;
      const sweepX = sweepRef.current;
      const sweepGradient = ctx.createLinearGradient(sweepX - 40, 0, sweepX, 0);
      sweepGradient.addColorStop(0, "rgba(34, 211, 238, 0)");
      sweepGradient.addColorStop(1, "rgba(34, 211, 238, 0.15)");
      ctx.fillStyle = sweepGradient;
      ctx.fillRect(Math.max(0, sweepX - 40), 0, 40, h);

      animationFrameRef.current = requestAnimationFrame(draw);
    }

    animationFrameRef.current = requestAnimationFrame(draw);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [data, series, emptyLabel]);

  return (
    <div ref={containerRef} className="w-full" style={{ height }}>
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="flex gap-4 mt-2">
        {series.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5 text-xs text-slate-400">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            {s.label}
          </div>
        ))}
      </div>
    </div>
  );
}
