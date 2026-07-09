/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        void: "#0B1220",     // page background — the "screen" of the monitor
        panel: "#121B2E",    // card/panel surface
        panel2: "#182640",   // raised/hover panel surface
        hairline: "#223047", // borders, dividers
        pulse: "#4CE0D2",    // primary trace / brand accent (cyan)
        calm: "#7FE3A3",     // safe / compatible states
        caution: "#FFB74D",  // moderate risk
        alert: "#FF5D5D",    // critical alert
        ink: "#E8EEF5",      // primary text
        muted: "#8CA0B8",    // secondary text
      },
      fontFamily: {
        display: ["'Space Grotesk'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
      boxShadow: {
        panel: "0 1px 0 rgba(255,255,255,0.03) inset, 0 12px 30px -18px rgba(0,0,0,0.6)",
      },
      keyframes: {
        sweep: {
          "0%": { strokeDashoffset: "0" },
          "100%": { strokeDashoffset: "-1000" },
        },
        blink: {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.35 },
        },
      },
      animation: {
        sweep: "sweep 6s linear infinite",
        blink: "blink 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
