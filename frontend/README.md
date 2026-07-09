# HeraLink — HackRythm-v2v Frontend

Dashboard layer for the two-engine HeraLink architecture:

- **Engine 1 — Maternal Digital Twin** → `MaternaWatch` view. Simulated smartwatch
  vitals (`src/utils/telemetryGenerator.js`), live-charted, with clinical alert
  banners when readings cross critical thresholds.
- **Engine 2 — Multi-Vector RAG Core** → `MilkMap` view. Reads the backend's
  `processed_knowledge.json` data contract and filters to `scope: "lactation_safety"`
  entries, citing source document + page for every answer.
- **EndoLens** — a checkbox-driven symptom triage aid with IBS/PID differential framing.

Built with React + Vite + Tailwind + Recharts, rather than Streamlit — this ships
as a static SPA, so judges can open it with zero Python backend running, and it
matches what a real product frontend would use post-hackathon.

## Run locally

```bash
npm install
npm run dev
```

## Build for deployment (e.g. GitHub Pages / Vercel / Netlify)

```bash
npm run build
npm run preview   # sanity-check the production build locally
```

## Wiring up the real backend data contract

`MilkMap` currently fetches a **sample** knowledge file at
`public/data/processed_knowledge.sample.json`, shaped to match the schema your
backend emits at `backend/data/processed/processed_knowledge.json`.

To point it at the real file:

1. Copy or symlink the backend's `processed_knowledge.json` into
   `public/data/` (Vite serves everything in `public/` at the app root).
2. In `src/components/MilkMap.jsx`, update:
   ```js
   const DATA_URL = `${import.meta.env.BASE_URL}data/processed_knowledge.json`;
   ```
3. If the backend instead exposes this over an API (e.g. FastAPI/Flask
   endpoint), swap the `fetch()` call to hit that endpoint instead of a
   static file — no other component logic needs to change.

## Project structure

```
frontend/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── public/
│   └── data/processed_knowledge.sample.json
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── components/
    │   ├── Sidebar.jsx
    │   ├── VitalWave.jsx
    │   ├── MaternaWatch.jsx
    │   ├── MilkMap.jsx
    │   └── EndoLens.jsx
    └── utils/
        └── telemetryGenerator.js
```
