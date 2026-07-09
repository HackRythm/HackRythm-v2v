import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// HackRythm-v2v frontend — served as a static SPA so judges can run it
// with zero backend dependency; MilkMap reads its data contract via fetch()
// against a relative path (see src/components/MilkMap.jsx).
export default defineConfig({
  plugins: [react()],
  base: "./",
});
