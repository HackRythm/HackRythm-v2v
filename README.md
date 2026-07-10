# 🩺 HeraLink — Maternal Digital Twin + Multi-Vector RAG Platform

> **Vibe2Vision Hackathon — IEEE WIE VSSUT · IEEE SHE Aspire 3.0**  
> Built by **HackRythm** · [GitHub](https://github.com/HackRythm/HackRythm-v2v)

HeraLink is an AI-powered maternal health dashboard that combines live biometric telemetry simulation, RAG-based clinical knowledge retrieval, and a weighted symptom triage engine to address real-world challenges in women's health.

---

## 🧩 Modules

| Module | Description |
|--------|-------------|
| **🚨 MaternaWatch** | Real-time maternal vitals telemetry with auto-polling, risk escalation alerts, and a live BP waveform trace |
| **💊 MilkMap** | Drug/compound lactation safety checker powered by ChromaDB RAG + clinical guidelines |
| **🧬 EndoLens** | Weighted symptom triage wizard for endometriosis screening with colour-coded clinical guidance |

---

## 🏗 Tech Stack

```
frontend/   → React + Vite + TailwindCSS
backend/    → FastAPI (Python) + ChromaDB + sentence-transformers
```

---

## ⚡ Quick Start

### 1. Clone the repo

```bash
git clone https://github.com/HackRythm/HackRythm-v2v.git
cd HackRythm-v2v
```

### 2. Start the Backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# Install dependencies
pip install -r requirements.txt

# Pre-populate the vector database (run once)
python core/preprocess_knowledge.py

# Start the FastAPI server
uvicorn core.main:app --reload --host 127.0.0.1 --port 8000
```

Backend will be live at: **http://127.0.0.1:8000**  
API docs at: **http://127.0.0.1:8000/docs**

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend will be live at: **http://localhost:5173**

---

## 📡 API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/analyze-vitals` | Evaluate maternal biometric telemetry |
| `POST` | `/fetal-check` | Analyse fetal kick count against historical baseline |
| `POST` | `/milkmap-query` | RAG-powered lactation drug safety lookup |

---

## 📁 Project Structure

```
HackRythm-v2v/
├── backend/
│   ├── core/
│   │   ├── main.py                  # FastAPI server + route definitions
│   │   ├── analytics_engine.py      # Vitals triage & risk escalation logic
│   │   ├── rag_engine.py            # ChromaDB vector store + sentence embeddings
│   │   └── preprocess_knowledge.py  # Knowledge base ingestion script
│   ├── data/
│   │   └── vector_db/               # Persistent ChromaDB store (auto-generated)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MaternaWatch.jsx     # Live telemetry dashboard
│   │   │   ├── MilkMap.jsx          # Drug safety checker
│   │   │   ├── EndoLens.jsx         # Endometriosis screening
│   │   │   ├── VitalWave.jsx        # Canvas-based waveform chart
│   │   │   ├── FetalWatch.jsx       # Fetal kick counter
│   │   │   └── Sidebar.jsx          # Navigation
│   │   ├── utils/
│   │   │   ├── api.js               # Centralized API layer
│   │   │   └── telemetryGenerator.js # Maternal vitals simulator
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
└── README.md
```

---

## 🔬 How the RAG Engine Works

1. **Preprocessing** — `preprocess_knowledge.py` ingests clinical PDFs and guidelines, chunks them, generates 384-dimensional embeddings using `all-MiniLM-L6-v2`, and stores them in a persistent ChromaDB collection.
2. **Query** — When a user submits a drug name in MilkMap, the query is embedded and cosine-similarity searched against the vector store.
3. **Retrieval** — The top matching clinical passages are returned as context for the grounded response.

---

## ⚕ Disclaimer

HeraLink is a research and demonstration tool built for a hackathon. It is **not a certified medical device** and should not be used as a substitute for professional medical advice, diagnosis, or treatment.

---

*Built with ❤️ for women's health — Vibe2Vision 2026*
