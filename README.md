# HeraLink — Maternal Digital Twin & Hybrid RAG Intelligence Platform

> **Vibe2Vision Hackathon — IEEE WIE VSSUT · IEEE SHE Aspire 3.0**  
> Built by **HackRythm**

## The Idea

Women's health — particularly maternal and reproductive health — is chronically underserved by technology. Diagnoses like endometriosis take an average of 7–10 years to identify. Maternal mortality remains preventable in most cases with early biometric triage. Diet during pregnancy is highly personal yet rarely addressed with clinical depth. And most health apps treat all women identically, ignoring individual physiology.

**HeraLink** solves this by building a personalized AI clinical digital twin for women. Rather than a generic chatbot or a static symptom checker, HeraLink fuses live biometric telemetry, unsupervised ML anomaly detection, Hybrid RAG clinical guidelines retrieval, and Groq LLaMA 3 reasoning into a single unified platform — one that learns each user's unique physiological baseline and grows more accurate over time.

---

## Important Links

* **Live Deployment Link:** *https://hack-rythm-v2v-d097ruoe1-chaseitjuices-projects.vercel.app?_vercel_share=p7HEQrOwk6OsN3FfnKPeFNRzDDMF3tpj*
* **Demo Video Link:** *https://drive.google.com/file/d/1BTTpv4QnRkww8VLW91xad5Ndqj7cXtkx/view?usp=sharing*

---

## Features

* **🚨 MaternaWatch Telemetry:** Real-time smartwatch biometric simulation (BP, SpO₂, HR, HRV, temperature, blood glucose). Risk-tiered triage alerts (LOW / MODERATE / CRITICAL) powered by an Isolation Forest anomaly detection model trained on each user's rolling vitals history.
* **🧬 EndoLens Triage Tool:** Weighted gynecological symptom screening for endometriosis with color-coded risk bands, Deep Infiltrating Endometriosis (DIE) pattern flags, and LLaMA 3 clinical narrative interpretation.
* **🗓 AI Menstrual Cycle Tracker:** Logs cycle history and predicts the next period and ovulation window using statistical modeling + RAG-grounded LLM synthesis. Renders an interactive calendar, SVG trend graph, and personalized health recommendations — all without external calendar dependencies.
* **💬 Hybrid RAG Chatbot:** Fuses real-time Google Fit wearable biometrics with ChromaDB-indexed ACOG/NIH/WHO clinical guidelines to generate evidence-grounded responses via Groq LLaMA 3.
* **💊 MilkMap Drug Checker:** RAG-powered lactation drug safety analyzer that queries the local Chroma vector store for drug-specific breastfeeding compatibility data with sub-millisecond cache latency.
* **🥗 Personalized Maternal Diet Planner:** Generates a culturally-aware 7-day Indian pregnancy meal plan by aggregating the user's trimester, allergies, vitals history, and RAG context. Features an interactive **Meal Roulette** carousel with AI-generated food photography.
* **🩺 AI Health Companion:** An empathetic AI clinical assistant for general health queries. Aggregates full cross-module history, detects emergency symptoms (triggering a locking alert modal), supports multilingual responses (English, Hindi, Tamil, Malayalam), and maintains long-term conversational memory.
* **📊 Wearable Insights Console:** Long-term pattern scanners scoring PCOD risk via BBT variance analysis and endometriosis risk via menstrual-phase mobility dip tracking.
* **📄 Clinical Report Portal:** Print-to-PDF medical record generator built with React Portals — produces a clean paper report with demographics, average vitals, and embedded chart traces.
* **🔐 Secure Authentication:** SQLite-backed registration and login with salted SHA-256 password hashing. Extended user profile stores clinical context: pregnancy status, trimester, medications, allergies, existing conditions, and menstrual cycle metadata.

---

## Tech Stack & Tools

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18 (Vite), Recharts, vanilla CSS, React Portals |
| **Backend** | Python 3.14, FastAPI, Uvicorn |
| **Database** | SQLite (`heralink_auth.db`), JSON flat-file logs (per-user telemetry, cycle, diet, companion history) |
| **ML / AI** | scikit-learn Isolation Forest (anomaly detection), SentenceTransformers `all-MiniLM-L6-v2` (RAG embeddings) |
| **Vector Store** | ChromaDB (persistent local Chroma vector database) |
| **RAG Framework** | LangChain (document loading, chunking, retrieval pipeline) |
| **LLM** | Groq API — LLaMA 3.3 70B Versatile (clinical reasoning, narrative generation, predictions) |
| **Clinical Knowledge** | ACOG, NIH, WHO guidelines indexed into ChromaDB |
| **AI Image Generation** | Google Imagen (food photography for Meal Roulette) |
| **Dev Tools** | Git, Python `unittest`, FastAPI `TestClient` |

---

## Documentation

HeraLink is structured as a decoupled full-stack application. The React frontend communicates exclusively via a centralized REST API layer (`api.js`) to a FastAPI backend. All AI reasoning is performed server-side, keeping the frontend lightweight and stateless.

### Data Flow

1. **User authenticates** via `LoginPortal.jsx` → credentials verified against SQLite via `auth_db.py` → user profile (including clinical metadata) is returned and stored in `localStorage`.
2. **Biometrics are submitted** from any module → FastAPI route calls the relevant engine (`analytics_engine`, `diet_planner`, `cycle_tracker`, etc.) → result is returned to the frontend and optionally persisted to a per-user JSON log file.
3. **AI queries** pass through a shared context assembly layer → fetches user profile + cross-module history + RAG retrieval → passes to Groq LLaMA 3 → structured JSON response is parsed and rendered.

### Per-User Data Storage

| File | Content |
|------|---------|
| `heralink_auth.db` | User credentials and full clinical profile |
| `telemetry_log_{user_id}.json` | Rolling vitals history (last 500 readings) |
| `menstrual_log_{user_id}.json` | All logged menstrual cycle entries |
| `diet_plans_{user_id}.json` | 3-week diet plan history |
| `health_companion_log_{user_id}.json` | Companion conversation memory |

### Unsupervised ML (MaternaWatch)

Vitals are normalized relative to the user's follicular phase baseline before being evaluated by a scikit-learn `IsolationForest` trained on the user's own rolling history. This means the system flags deviations relative to *that user's* normal — not a generic population threshold. A parallel rule-based triage engine checks clinical hard limits (e.g. SpO₂ < 94%, systolic BP > 160) and the two scores are merged into a final risk tier.

### Hybrid RAG Pipeline

Clinical documents (ACOG, NIH, WHO) are chunked, embedded via SentenceTransformers `all-MiniLM-L6-v2`, and stored in a persistent ChromaDB vector store. On every query, the user's input (or assembled clinical context) is embedded and semantically searched. Top-k retrieved passages are concatenated with the user's biometric history, profile, and cross-module logs into a structured system prompt, which is then sent to Groq LLaMA 3.3 70B for generation.

### AI Menstrual Cycle Prediction

Cycle history (start date, end date, flow intensity, symptoms) is stored per-user. The prediction engine:
1. Computes mean cycle length and standard deviation from all logged cycles.
2. Projects the next period window (mean ± 2 days) and ovulation window (mean − 14 days).
3. Assigns a confidence level — Low (< 2 cycles), Medium (2–4), High (≥ 5).
4. Retrieves RAG context relevant to the user's diagnosed conditions (e.g. PCOS, thyroid, anemia).
5. Passes everything to LLaMA 3 for a structured output: predicted windows, trend analysis, irregular pattern flags, influencing factors, lifestyle recommendations, and a consult advisory.

### AI Tool Coordination

HeraLink coordinates AI tools across three tiers:

**Tier 1 — Retrieval (ChromaDB + SentenceTransformers):** Before any LLM call, the system performs a semantic search against the clinical knowledge base. This grounds every response in real clinical literature and prevents hallucination on medical facts.

**Tier 2 — Reasoning (Groq LLaMA 3.3 70B):** The LLM receives a richly assembled system prompt that includes: retrieved RAG passages, the user's clinical profile, relevant cross-module history (vitals trends, MilkMap queries, EndoLens scores, prior conversations), and a task-specific instruction. Every module (Diet Planner, Health Companion, Cycle Tracker, EndoLens Interpreter) constructs this prompt independently but uses the same shared `MedicalRAGEngine` and Groq client.

**Tier 3 — Structured Output Parsing:** LLM responses for prediction-heavy modules (Cycle Tracker, Health Companion) are prompted to include a `json` code block containing machine-readable metadata (dates, confidence scores, risk levels, specialist recommendations). The backend parses this block and merges it with fallback heuristics — so even if the LLM does not produce valid JSON, emergency detection and risk scoring still function correctly via keyword scanning.

This three-tier design means the AI tools are not independent — they are layered. The retrieval tier constrains what the LLM can say; the LLM tier synthesizes evidence into actionable clinical language; and the parsing tier translates natural language back into structured data the frontend can act on.

---

*Built with ❤️ for women's health — Vibe2Vision 2026 · HackRythm*
