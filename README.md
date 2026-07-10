# 🩺 HeraLink — Maternal Digital Twin + Multi-Vector RAG Platform

> **Vibe2Vision Hackathon — IEEE WIE VSSUT · IEEE SHE Aspire 3.0**  
> Built by **HackRythm** · [GitHub](https://github.com/HackRythm/HackRythm-v2v)

HeraLink is an AI-powered maternal health dashboard that combines live biometric telemetry simulation, RAG-based clinical knowledge retrieval, and a weighted symptom triage engine to address real-world challenges in women's health.

---

## 🧩 Modules

| Module | Description |
|--------|-------------|
| **🚨 MaternaWatch** | Real-time maternal vitals telemetry with auto-polling, risk escalation alerts, a live BP waveform trace, and terminal clinical logs |
| **💊 MilkMap** | Drug/compound lactation safety checker powered by ChromaDB RAG + local latency and cache status tracking |
| **🧬 EndoLens** | Weighted symptom triage wizard for endometriosis screening with color-coded risk bands and DIE indicators |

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

### 2. Configure Environment Variables

Create `.env` files from the templates:
```bash
# In backend/
cp backend/.env.example backend/.env

# In frontend/
cp frontend/.env.example frontend/.env
```

### 3. Start the Backend (Manual CLI Execution)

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

# Start the FastAPI server:
# Option A: From inside the backend/ folder:
python -m uvicorn core.main:app --reload --host 127.0.0.1 --port 8000

# Option B: From the repository root directory (D:\#\HackRythm-v2v):
python -m uvicorn backend.core.main:app --reload --host 127.0.0.1 --port 8000
```

Backend will be live at: **http://127.0.0.1:8000**  
API docs at: **http://127.0.0.1:8000/docs**

### 4. Start the Frontend (Manual CLI Execution)

```bash
cd frontend

# Install package dependencies
npm install

# Start Vite application server
npm run dev
```

Frontend will be live at: **http://localhost:5173**

### 5. Containerized Deploy (Docker Compose)

To automatically boot the synchronized backend API cluster and Vite application server simultaneously in a closed production network workspace, simply execute:

```bash
docker-compose up --build
```

---

## 📡 API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/health` | Basic service health verification status |
| `POST` | `/api/telemetry` | Ingest maternal smartwatch vitals & log evaluations |
| `POST` | `/api/fetal` | Analyze fetal kick count against baseline metrics |
| `POST` | `/api/milkmap` | RAG-powered drug lactation safety & latency checks |
| `GET`  | `/api/logs` | Retrieve historical vitals clinical log stream |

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
│   │   ├── vector_db/               # Persistent ChromaDB store (auto-generated)
│   │   └── telemetry_log.json       # Pruned time-stamped history logs
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MaternaWatch.jsx     # Live telemetry dashboard & clinical audit logs
│   │   │   ├── MilkMap.jsx          # Drug safety checker & latency performance tracker
│   │   │   ├── EndoLens.jsx         # Endometriosis screening triage wizard
│   │   │   ├── VitalWave.jsx        # Canvas-based BP waveform chart
│   │   │   ├── FetalWatch.jsx       # Fetal kick counter & variance validator
│   │   │   └── Sidebar.jsx          # Sidebar navigation panel
│   │   ├── utils/
│   │   │   ├── api.js               # Centralized Axios API loop layer
│   │   │   └── telemetryGenerator.js # Maternal smartwatch telemetry simulator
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
4. **Caching** — Subsequent query matches hit the response dictionary cache layer instantly (sub-millisecond latency).

---

## ⚕ Disclaimer

HeraLink is a research and demonstration tool built for a hackathon. It is **not a certified medical device** and should not be used as a substitute for professional medical advice, diagnosis, or treatment.

---

*Built with ❤️ for women's health — Vibe2Vision 2026*
