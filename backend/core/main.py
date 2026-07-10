"""
main.py
=======
FastAPI REST API — HeraLink Core Platform.
Now powered by Groq LLaMA 3 for all clinical intelligence tasks.
"""

from __future__ import annotations

import os
import sys
import json
import datetime
from typing import Any

# Load .env file if python-dotenv is available
try:
    from dotenv import load_dotenv
    load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))
except ImportError:
    pass  # python-dotenv optional; set GROQ_API_KEY in shell env instead

# Ensure project root is in sys.path
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.core.analytics_engine import MaternalAnalyticsEngine, TELEMETRY_LOG_PATH
from backend.core.llm_engine import query_milkmap, explain_vitals, interpret_endolens
from backend.core import auth_db


# =============================================================================
# PYDANTIC SCHEMAS
# =============================================================================

class TelemetryPayload(BaseModel):
    user_id: str
    sys_bp: int
    dia_bp: int
    heart_rate: int
    spo2: int
    respiratory_rate: int
    temperature: float
    blood_glucose: int
    current_hrv: float
    baseline_hrv: float
    timestamp: str | None = None


class UserRegisterModel(BaseModel):
    user_id: str
    password: str
    name: str
    age: int
    sex: str = "Female"
    gyno_contact: str | None = None
    alternative_number: str
    weight: float
    height: float


class UserLoginModel(BaseModel):
    user_id: str
    password: str


class FetalPayload(BaseModel):
    current_count: int
    history_log: list[int]


class MilkMapPayload(BaseModel):
    query: str


class EndoLensPayload(BaseModel):
    score: int
    max_score: int
    percentage: int
    risk_band: str
    cyclical_bowel_hits: int


# =============================================================================
# APP INIT
# =============================================================================

app = FastAPI(
    title="HeraLink Core API",
    description="Maternal health intelligence powered by Groq LLaMA 3",
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_analytics = MaternalAnalyticsEngine()


# =============================================================================
# ROUTES
# =============================================================================

@app.get("/health")
def health_check():
    return {"status": "ok", "model": "groq/llama-3.3-70b-versatile"}


# ── 1. Vital Signs Analysis ───────────────────────────────────────────────────
@app.post("/analyze-vitals")
@app.post("/api/telemetry")
async def analyze_vitals(payload: TelemetryPayload):
    """
    Evaluate maternal vitals against clinical thresholds (analytics engine),
    then generate a human-readable LLM narrative explaining the risk status.
    """
    vitals_dict = payload.model_dump()

    # Rule-based risk triage (fast, deterministic)
    triage_result = _analytics.evaluate_vitals(vitals_dict, user_id=payload.user_id)

    # LLM narrative — only call for non-LOW risk to save API quota
    narrative = None
    if triage_result["risk_status"] in ("MODERATE", "CRITICAL", "ELEVATED"):
        try:
            narrative = explain_vitals(
                vitals=vitals_dict,
                risk_status=triage_result["risk_status"],
                anomalies=triage_result.get("anomalies_detected", []),
            )
        except Exception as e:
            narrative = f"[LLM explanation unavailable: {e}]"

    # Persist telemetry log
    _log_telemetry(vitals_dict, triage_result, user_id=payload.user_id)

    # Return structure compatible with both frontend versions
    return {
        **triage_result,
        "llm_narrative": narrative,
        "risk_status": triage_result.get("risk_status"),
        "anomalies_detected": triage_result.get("anomalies_detected", []),
        "timestamp": payload.timestamp or datetime.datetime.utcnow().isoformat(),
    }


# ── 2. Fetal Kick Counter ─────────────────────────────────────────────────────
@app.post("/fetal-check")
@app.post("/api/fetal")
async def fetal_check(payload: FetalPayload):
    """
    Evaluate fetal kick count against historical baseline.
    Pure rule-based logic — no LLM needed here.
    """
    result = _analytics.evaluate_fetal_activity(
        current_count=payload.current_count,
        history_log=payload.history_log,
    )
    return result


# ── 3. MilkMap Drug Safety ────────────────────────────────────────────────────
@app.post("/milkmap-query")
@app.post("/api/milkmap")
async def milkmap_query(payload: MilkMapPayload):
    """
    Query Groq LLaMA 3 for a structured lactation drug safety summary.
    """
    if not payload.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    try:
        result = query_milkmap(payload.query.strip())
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 4. EndoLens Interpretation (NEW) ─────────────────────────────────────────
@app.post("/endolens-interpret")
async def endolens_interpret(payload: EndoLensPayload):
    """
    Generate a compassionate LLM narrative for an EndoLens triage result.
    """
    try:
        narrative = interpret_endolens(
            score=payload.score,
            max_score=payload.max_score,
            percentage=payload.percentage,
            risk_band=payload.risk_band,
            cyclical_bowel_hits=payload.cyclical_bowel_hits,
        )
        return {"narrative": narrative}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 5. System Logs Feed ───────────────────────────────────────────────────────
@app.get("/api/logs")
def get_telemetry_logs(user_id: str) -> list[dict[str, Any]]:
    """
    Retrieves time-stamped history logs of maternal vital signs telemetry for a user.
    """
    user_log_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{user_id}.json")
    if not os.path.exists(user_log_path):
        return []
    try:
        with open(user_log_path, "r", encoding="utf-8") as f:
            content = f.read().strip()
            if not content:
                return []
            logs = json.loads(content)
            mapped_logs = []
            for item in logs:
                timestamp = item.get("timestamp")
                vitals = item.get("vitals")
                result = item.get("result") or item.get("analysis")
                mapped_logs.append({
                    "timestamp": timestamp,
                    "vitals": vitals,
                    "analysis": result
                })
            return mapped_logs
    except Exception as e:
        print(f"[ERROR] Failed to parse telemetry logs: {e}")
        return []


# ── 6. Authentication Routes ──────────────────────────────────────────────────
@app.post("/api/auth/register")
async def register(payload: UserRegisterModel):
    if auth_db.user_exists(payload.user_id):
        raise HTTPException(status_code=400, detail="User ID already exists.")
    
    success = auth_db.register_user(payload.model_dump())
    if not success:
        raise HTTPException(status_code=500, detail="Registration failed.")
    
    return {"status": "success", "message": "User registered successfully"}


@app.post("/api/auth/login")
async def login(payload: UserLoginModel):
    user_profile = auth_db.verify_user_credentials(payload.user_id, payload.password)
    if not user_profile:
        raise HTTPException(status_code=401, detail="Invalid User ID or password.")
    
    return {
        "status": "success",
        "token": f"simulated-jwt-token-for-{payload.user_id}",
        "user": user_profile
    }


# =============================================================================
# INTERNAL HELPERS
# =============================================================================

def _log_telemetry(vitals: dict, result: dict, user_id: str) -> None:
    """Append telemetry reading to local JSON log."""
    try:
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{user_id}.json")
        os.makedirs(os.path.dirname(log_file_path), exist_ok=True)
        log: list = []
        if os.path.exists(log_file_path):
            with open(log_file_path, "r") as f:
                log = json.load(f)
        log.append({
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "vitals": vitals,
            "result": result,
        })
        with open(log_file_path, "w") as f:
            json.dump(log[-500:], f, indent=2)  # keep last 500 readings
    except Exception:
        pass  # logging failure should never crash the API
