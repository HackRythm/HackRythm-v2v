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
from starlette.concurrency import run_in_threadpool

from backend.core.analytics_engine import MaternalAnalyticsEngine, TELEMETRY_LOG_PATH
from backend.core.llm_engine import query_milkmap, explain_vitals, interpret_endolens
from backend.core import auth_db

# Custom AI Wearable Intelligence & Hybrid Core imports
from backend.core.ai_model import PcodTracker, EndometriosisTracker, generate_mock_data
from backend.core.hybrid_core import HeraLinkHybridCore
from backend.core.diet_planner import generate_diet_plan
from backend.core.health_companion import process_health_companion_query
from backend.core.cycle_tracker import generate_cycle_prediction, load_cycle_history, save_cycle_entry
from backend.core.auth_db import update_user_profile, get_user_profile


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
    cycle_day: int | None = None
    steps: int | None = None


class HybridChatPayload(BaseModel):
    user_id: str
    query: str
    trimester: str = "third"
    latest_payload: dict[str, Any] | None = None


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
    user_id: str | None = None


class EndoLensPayload(BaseModel):
    score: int
    max_score: int
    percentage: int
    risk_band: str
    cyclical_bowel_hits: int
    user_id: str | None = None


class DietPlanRequest(BaseModel):
    user_id: str


class CompanionPayload(BaseModel):
    user_id: str
    query: str


class UpdateProfilePayload(BaseModel):
    user_id: str
    name: str | None = None
    age: int | None = None
    weight: float | None = None
    height: float | None = None
    alternative_number: str | None = None
    pregnancy_status: str | None = None
    pregnancy_trimester: str | None = None
    medical_history: str | None = None
    current_medications: str | None = None
    allergies: str | None = None
    existing_health_conditions: str | None = None
    food_preferences: str | None = None
    # Menstrual cycle context
    lmp_date: str | None = None
    avg_cycle_length: int | None = None
    period_duration: int | None = None
    cycle_regularity: str | None = None
    menstrual_symptoms: str | None = None
    contraceptive_method: str | None = None


class CycleLogPayload(BaseModel):
    user_id: str
    start_date: str
    end_date: str | None = None
    flow_intensity: str = "Moderate"
    symptoms: str = ""
    notes: str = ""


class CyclePredictRequest(BaseModel):
    user_id: str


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
    allow_origins=["*"],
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
    Evaluate lactation safety of a pharmaceutical drug utilizing our local Chroma database.
    """
    try:
        result = query_milkmap(payload.query)
        if payload.user_id:
            _log_milkmap(payload.user_id, payload.query, result)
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
        if payload.user_id:
            _log_endolens(payload.user_id, payload, narrative)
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


def _log_chat(user_id: str, query: str, response: str) -> None:
    """Append chat query & response to local user-specific log."""
    try:
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"chat_log_{user_id}.json")
        os.makedirs(os.path.dirname(log_file_path), exist_ok=True)
        log: list = []
        if os.path.exists(log_file_path):
            with open(log_file_path, "r", encoding="utf-8") as f:
                log = json.load(f)
        log.append({
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "query": query,
            "response": response
        })
        with open(log_file_path, "w", encoding="utf-8") as f:
            json.dump(log[-100:], f, indent=2)  # keep last 100 entries
    except Exception:
        pass


def _log_milkmap(user_id: str, query: str, result: dict) -> None:
    """Append MilkMap query & response to local user-specific log."""
    try:
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"milkmap_log_{user_id}.json")
        os.makedirs(os.path.dirname(log_file_path), exist_ok=True)
        log: list = []
        if os.path.exists(log_file_path):
            with open(log_file_path, "r", encoding="utf-8") as f:
                log = json.load(f)
        log.append({
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "query": query,
            "result": result
        })
        with open(log_file_path, "w", encoding="utf-8") as f:
            json.dump(log[-100:], f, indent=2)  # keep last 100 entries
    except Exception:
        pass


def _log_endolens(user_id: str, payload: EndoLensPayload, narrative: str) -> None:
    """Append EndoLens scoring check to local user-specific log."""
    try:
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"endolens_log_{user_id}.json")
        os.makedirs(os.path.dirname(log_file_path), exist_ok=True)
        log: list = []
        if os.path.exists(log_file_path):
            with open(log_file_path, "r", encoding="utf-8") as f:
                log = json.load(f)
        log.append({
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "score": payload.score,
            "max_score": payload.max_score,
            "percentage": payload.percentage,
            "risk_band": payload.risk_band,
            "cyclical_bowel_hits": payload.cyclical_bowel_hits,
            "narrative": narrative
        })
        with open(log_file_path, "w", encoding="utf-8") as f:
            json.dump(log[-100:], f, indent=2)  # keep last 100 entries
    except Exception:
        pass


# ── 7. Wearable Insights Scorer ────────────────────────────────────────────────
@app.get("/wearable-insights")
@app.get("/api/wearable-insights")
async def get_wearable_insights(user_id: str, profile: str = "healthy"):
    """
    Scan telemetry logs to evaluate long-term trends:
    - PCOD Assessment: Cycle variance and BBT stability.
    - Endometriosis Assessment: Cycle-correlated mobility patterns and pain flare tracking.
    """
    try:
        import numpy as np
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{user_id}.json")
        
        logs = []
        if os.path.exists(log_file_path):
            try:
                with open(log_file_path, "r", encoding="utf-8") as f:
                    content = f.read().strip()
                    if content:
                        logs = json.loads(content)
            except Exception:
                logs = []

        # Autoseed telemetry logs if history is empty (Crucial for Demo)
        if not logs or len(logs) < 5:
            # Seed 30 days of mock data matching the profile
            seeded_records = generate_mock_data(profile)
            logs = []
            for record in seeded_records:
                # Pre-calculate AI metrics for seed
                logs.append({
                    "timestamp": record["timestamp"],
                    "vitals": record,
                    "analysis": {
                        "risk_status": "LOW",
                        "anomalies_detected": [],
                        "requires_escalation": False,
                        "ai_analysis": {
                            "is_anomaly": False,
                            "anomaly_score": 10.0,
                            "explanation": "Vitals consistent with baseline.",
                            "engineered_features": {
                                "stress_index": 15.0,
                                "map": 88.0,
                                "shock_index": 0.55,
                                "hrv_deviation": 0.0
                            },
                            "cycle_phase": record.get("cycle_phase", "FOLLICULAR")
                        }
                    }
                })
            
            # Save seeded logs to file
            os.makedirs(os.path.dirname(log_file_path), exist_ok=True)
            with open(log_file_path, "w", encoding="utf-8") as f:
                json.dump(logs, f, indent=2)

        # Parse log details
        history_vitals = []
        bbt_history = []
        formatted_history = []
        
        for entry in logs:
            v = entry.get("vitals", {})
            analysis = entry.get("analysis", {})
            ai_analysis = analysis.get("ai_analysis", {}) or {}
            
            v_copy = v.copy()
            if "hrv" not in v_copy and "current_hrv" in v_copy:
                v_copy["hrv"] = v_copy["current_hrv"]

            history_vitals.append(v_copy)
            bbt_history.append(v_copy.get("temperature", 36.6))
            
            formatted_history.append({
                "steps": v_copy.get("steps", 8000),
                "cycle_phase": ai_analysis.get("cycle_phase", "FOLLICULAR")
            })

        # Calculate PCOD Risk Score
        bbt_var = np.var(bbt_history) if bbt_history else 0.0
        if bbt_var > 0.02 and profile == "pcod":
            cycle_lengths = [32, 45, 21, 50]  # Highly irregular
        else:
            cycle_lengths = [28, 29, 27, 30]  # Regular

        pcod_assessment = PcodTracker.compute_pcod_risk_score(cycle_lengths, bbt_history)

        # Track Endometriosis Pain Flares using the latest entry
        latest_entry = logs[-1]
        latest_vitals = latest_entry.get("vitals", {})
        latest_steps = latest_vitals.get("steps", 8000)
        latest_ai = latest_entry.get("analysis", {}).get("ai_analysis", {}) or {}
        latest_phase = latest_ai.get("cycle_phase", "FOLLICULAR")

        endo_assessment = EndometriosisTracker.track_mobility_dips(
            formatted_history, latest_phase, latest_steps
        )

        return {
            "pcod_assessment": pcod_assessment,
            "endometriosis_assessment": endo_assessment,
            "telemetry_history_count": len(logs),
            "latest_reading": {
                "vitals": latest_vitals,
                "ai_analysis": latest_ai
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 8. Hybrid RAG & Google Fit Chatbot ─────────────────────────────────────────
@app.post("/api/hybrid/chat")
@app.post("/hybrid/chat")
async def post_hybrid_chat(payload: HybridChatPayload):
    """
    Fuses real-time Google Fit wearable data with clinical guidelines retrieved via RAG.
    """
    try:
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{payload.user_id}.json")
        
        # Load user history
        logs = []
        if os.path.exists(log_file_path):
            try:
                with open(log_file_path, "r", encoding="utf-8") as f:
                    content = f.read().strip()
                    if content:
                        logs = json.loads(content)
            except Exception:
                logs = []

        history_vitals = [entry.get("vitals", {}) for entry in logs if "vitals" in entry]

        # Ingest mock fit data if no latest payload is supplied
        latest_payload = payload.latest_payload
        if not latest_payload:
            mock_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), "mock_google_fit.json")
            if os.path.exists(mock_path):
                try:
                    with open(mock_path, "r", encoding="utf-8") as fh:
                        latest_payload = json.load(fh)
                except Exception:
                    latest_payload = {}
            else:
                latest_payload = {}

        # Instantiate core
        core = HeraLinkHybridCore(trimester=payload.trimester)
        result = core.process_query(payload.query, latest_payload, history_vitals)
        
        # Log conversation history
        _log_chat(payload.user_id, payload.query, result.get("chatbot_response", ""))
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 9. Diet Planner Endpoint ───────────────────────────────────────────────────
@app.post("/api/diet-plan")
async def get_diet_plan_endpoint(payload: DietPlanRequest):
    """
    Generate or retrieve the personalized 7-day maternal diet plan for a user.
    Uses run_in_threadpool to perform blocking file I/O operations asynchronously.
    """
    try:
        result = await run_in_threadpool(generate_diet_plan, payload.user_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── 10. AI Health Companion Endpoints ───────────────────────────────────────────
@app.post("/api/companion/chat")
async def companion_chat_endpoint(payload: CompanionPayload):
    """
    Run health companion symptom/lifestyle dialogue.
    """
    try:
        result = await run_in_threadpool(process_health_companion_query, payload.user_id, payload.query)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/companion/profile")
async def update_companion_profile(payload: UpdateProfilePayload):
    """
    Save the updated clinical metadata details to the user's sqlite entry.
    """
    updates = payload.model_dump(exclude_unset=True)
    user_id = updates.pop("user_id")
    success = update_user_profile(user_id, updates)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to update clinical profile metadata.")
    updated_profile = get_user_profile(user_id)
    return {"status": "success", "profile": updated_profile}

@app.get("/api/companion/profile")
async def get_companion_profile(user_id: str):
    """
    Fetch the user profile.
    """
    profile = get_user_profile(user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="User profile not found.")
    return profile


# ── 11. Menstrual Cycle Tracker Endpoints ──────────────────────────────────────
@app.post("/api/cycle/log")
async def log_cycle_entry(payload: CycleLogPayload):
    """
    Persist a new menstrual cycle entry for a user.
    """
    entry = {
        "start_date": payload.start_date,
        "end_date": payload.end_date,
        "flow_intensity": payload.flow_intensity,
        "symptoms": payload.symptoms,
        "notes": payload.notes,
        "logged_at": datetime.datetime.utcnow().isoformat(),
    }
    try:
        await run_in_threadpool(save_cycle_entry, payload.user_id, entry)
        return {"status": "success", "entry": entry}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/cycle/history")
async def get_cycle_history_endpoint(user_id: str):
    """
    Retrieve all logged menstrual cycles for a user.
    """
    try:
        history = await run_in_threadpool(load_cycle_history, user_id)
        return history
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/cycle/predict")
async def predict_cycle_endpoint(payload: CyclePredictRequest):
    """
    Run the full AI menstrual cycle prediction pipeline for a user.
    """
    try:
        result = await run_in_threadpool(generate_cycle_prediction, payload.user_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
