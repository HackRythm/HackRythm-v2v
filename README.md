# 🩺 HeraLink — Maternal Digital Twin & Hybrid RAG Intelligence Platform

> **Vibe2Vision Hackathon — IEEE WIE VSSUT · IEEE SHE Aspire 3.0**  
> Built by **HackRythm** · [GitHub](https://github.com/HackRythm/HackRythm-v2v)

HeraLink is an AI-powered maternal health digital twin dashboard. It fuses live biometric telemetry simulation, unsupervised machine learning anomaly detection, Google Fit wearable logs, and clinical RAG guidelines with a Groq LLaMA 3 chatbot to provide real-time maternal care triage and screening.

---

## 🧩 Key Platform Modules

| Module | Technical Features |
|--------|--------------------|
| **🔐 Authentication Portal** | SQLite-backed registration & login session manager (`heralink_auth.db`) with local persistence across browser refreshes |
| **🚨 MaternaWatch** | Smartwatch telemetry simulation, risk alerts, offline-reliable `localStorage` time-series data layer, and interactive Recharts dashboard with conditional warning dot indicators |
| **📊 Wearable Insights Console** | Irregularity scanners evaluating Basal Body Temperature (BBT) variance for **PCOD risk**, and Menstrual step count dips via **Endometriosis trackers** |
| **💬 Hybrid RAG Chatbot** | Fuses real-time Google Fit sleep/steps logs with ChromaDB-indexed ACOG/NIH guidelines, grounding Groq LLaMA 3 responses |
| **💊 MilkMap** | RAG-grounded drug safety & lactation compatibility analyzer featuring sub-millisecond cache latency tracking |
| **🧬 EndoLens** | Weighted gynecological symptom triage screening with color-coded risk bands and Cyclic Bowel (DIE) flags |
| **📄 Clinical Reporting** | Client-side CSV data exporter and a print-to-PDF Clinical Medical Record Portal utilizing React Portals to generate clean paper reports with patient demographics, summary stats, and graphic traces |

---

## 🏗 System Architecture

```
                               ┌────────────────────────────────┐
                               │       React Frontend App       │
                               └──────────────┬─────────────────┘
                                              │
                      ┌───────────────────────┴───────────────────────┐
                      ▼ (REST API)                                    ▼ (REST API)
        ┌───────────────────────────┐                   ┌───────────────────────────┐
        │  Authentication Services  │                   │    Wearable ML Engine     │
        │   - SQLite User Registry  │                   │    - Isolation Forest     │
        └─────────────┬─────────────┘                   │    - Clinical Extractors  │
                      ▼                                 └─────────────┬─────────────┘
        ┌───────────────────────────┐                                 │
        │      heralink_auth.db     │                                 ▼
        └───────────────────────────┘                   ┌───────────────────────────┐
                                                        │    Telemetry JSON Log     │
                                                        └─────────────┬─────────────┘
                                                                      │
                                                                      ▼
        ┌───────────────────────────┐                   ┌───────────────────────────┐
        │     Groq API Gateway      │ ◄──────────────── │     Hybrid Chat Bridge    │
        │  - LLaMA 3.3 70B Models   │                   │   - Wearable Data Fusion  │
        └───────────────────────────┘                   └─────────────┬─────────────┘
                                                                      ▲
                                                                      │
                                                        ┌─────────────┴─────────────┐
                                                        │    Langchain RAG Core     │
                                                        │    - ChromaDB Vector Store│
                                                        └───────────────────────────┘
```

---

## ⚡ Setup & Run Instructions

### 1. Clone the Repository
```bash
git clone https://github.com/HackRythm/HackRythm-v2v.git
cd HackRythm-v2v
```

### 2. Configure Environment Variables
Create a `.env` file in the `backend/` folder:
```bash
# Inside backend/ folder:
cp .env.example .env
```
Open `backend/.env` and insert your Groq API key:
```ini
GROQ_API_KEY=gsk_your_actual_key_here
```
*(Note: `.env` is already configured in `.gitignore` to prevent credentials leaking.)*

---

### 3. Run the FastAPI Backend
```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# Install dependencies (fastapi, groq, numpy, scikit-learn, langchain, chromadb, etc.)
pip install -r requirements.txt

# Reset/Setup database files (optional)
python core/reset_db.py

# Start the FastAPI server
uvicorn core.main:app --reload --host 127.0.0.1 --port 8000
```
- API Health Status: **http://127.0.0.1:8000/health**
- Interactive Swagger Documentation: **http://127.0.0.1:8000/docs**

---

### 4. Run the React Frontend
Open a **new** terminal tab:
```bash
cd frontend
npm install
npm run dev
```
- Workspace Portal: **http://localhost:5173**

---

## 🔬 Unsupervised ML & RAG Workflows

1. **Menstrual Baseline Normalization:** Vitals (HR, Temperature, HRV) are normalized relative to follicular baselines to eliminate normal menstrual phase cycle variances before anomaly evaluation.
2. **Isolation Forest Outlier Detection:** An unsupervised `IsolationForest` is trained on normalized historical logs to identify multi-variable biometrics deviations.
3. **Hybrid Prompts Context Fusion:** The RAG system searches ChromaDB vector store for clinical references matching the user query, merges them with current Google Fit steps/sleep biometrics, and formats a system prompt for Groq LLaMA 3.

---

## 📡 Offline Data Persistence & Medical Reports

HeraLink implements a robust client-side storage architecture to ensure telemetry tracking and charting dashboards operate with **100% offline reliability**:
* **`localStorage` Rolling Database:** All biometric metrics generated by the watch simulator are persisted straight to the browser disk under user-isolated storage keys (`telemetry_history_${user_id}`), capped at a rolling history of the last `50` logs.
* **Print-to-PDF Clinical Record Portal:** When a clinician clicks **`Medical File`**, a React Portal mounts a styled white-paper document layout directly under the `document.body` while hiding the rest of the application layout (`@media print`). 
* **Vector Chart Tracing:** The printed PDF embeds a fixed-dimension vector trace chart of Systolic/Diastolic BP, Heart Rate, and Oxygen levels, alongside demographic summary profiles, average vitals statistics, and diagnostic threshold alert counters.

---

## 📡 Essential REST API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `POST` | `/api/auth/register` | Register a new user in `heralink_auth.db` |
| `POST` | `/api/auth/login` | Validate user credentials and return metadata |
| `POST` | `/api/telemetry` | Process smartwatch vitals and run Isolation Forest |
| `GET`  | `/api/logs` | Retrieve chronological vitals audit logs for user |
| `GET`  | `/api/wearable-insights` | Run long-term PCOD / Endometriosis tracker scorers |
| `POST` | `/api/hybrid/chat` | Run Google Fit fused Langchain-Groq LLM chatbot |
| `POST` | `/api/milkmap` | Run drug safety search utilizing local Chroma cache |
| `POST` | `/endolens-interpret` | Narrative LLaMA 3 screening evaluation score |

---

## ⚕ Clinical Disclaimer

HeraLink is a research and demonstration prototype built for a hackathon. It is **not a certified medical device** and should not be used as a substitute for professional medical advice, diagnosis, or treatment.

---

*Built with ❤️ for women's health — Vibe2Vision 2026*
