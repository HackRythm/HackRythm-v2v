"""
main.py
=======
FastAPI REST API server establishing endpoint loops for vital sign analysis,
fetal activity calculations, and clinical knowledge context retrieval.
"""

from __future__ import annotations

import os
import sys
import json
import time
from typing import Any

# Ensure project root is in the path to avoid absolute import errors
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from fastapi.concurrency import run_in_threadpool
from backend.core.rag_engine import MaternalRAGEngine
from backend.core.analytics_engine import MaternalAnalyticsEngine, TELEMETRY_LOG_PATH


# =============================================================================
# PYDANTIC ROUTE SCHEMAS
# =============================================================================

class TelemetryPayload(BaseModel):
    sys_bp: int
    dia_bp: int
    heart_rate: int
    spo2: int
    respiratory_rate: int
    temperature: float
    blood_glucose: int
    current_hrv: float
    baseline_hrv: float


class FetalPayload(BaseModel):
    current_count: int
    history_log: list[int]


class RAGPayload(BaseModel):
    query: str


# =============================================================================
# API ENGINE STARTUP & CONFIGURATION
# =============================================================================

app = FastAPI(
    title="HeraLink Core API Platform",
    description="FastAPI Backend for Maternal Health Ingestion & Evaluation",
    version="2.0.0"
)

# Apply CORS middleware to prevent client-side origin blockages
allowed_origins_raw = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Instantiate engines globally
rag_engine = MaternalRAGEngine()
analytics_engine = MaternalAnalyticsEngine()


# =============================================================================
# API ENDPOINT ROUTING
# =============================================================================

@app.get("/health")
def health_check() -> dict[str, str]:
    """Basic service health check verification."""
    return {"status": "healthy", "service": "HeraLink Backend"}


@app.post("/api/telemetry")
async def evaluate_maternal_telemetry(payload: TelemetryPayload) -> dict[str, Any]:
    """
    Accepts maternal vital signs telemetry, evaluates them against established
    guideline thresholds, and returns anomaly flags and risk status ratings.
    """
    vitals_dict = payload.model_dump()
    analysis = await run_in_threadpool(analytics_engine.evaluate_vitals, vitals_dict)
    return analysis


@app.post("/api/fetal")
async def evaluate_maternal_fetal(payload: FetalPayload) -> dict[str, Any]:
    """
    Evaluates current kick count cycles against rolling baselines, computing
    variance values and warning flags.
    """
    current_count = payload.current_count
    history_log = payload.history_log
    analysis = analytics_engine.evaluate_fetal_activity(current_count, history_log)
    return analysis


@app.post("/api/milkmap")
async def retrieve_milkmap_rag(payload: RAGPayload) -> dict[str, Any]:
    """
    Pipes query text queries directly into the RAG engine to retrieve clinical
    reference documentation context and returns a grounded instructions payload.
    """
    user_query = payload.query
    grounded_data = rag_engine.generate_clinical_response(user_query)
    return grounded_data


@app.get("/api/logs")
def get_telemetry_logs() -> list[dict[str, Any]]:
    """
    Retrieves time-stamped history logs of maternal vital signs telemetry.
    Includes safeguards to prevent parsing crashes if the log file is blank,
    corrupted, or uninitialized.
    """
    log_file_path = TELEMETRY_LOG_PATH

    if not os.path.exists(log_file_path):
        return []

    try:
        with open(log_file_path, "r", encoding="utf-8") as f:
            content = f.read().strip()
            if not content:
                return []
            logs = json.loads(content)
            if isinstance(logs, list):
                return logs
            return []
    except Exception as e:
        print(f"[ERROR] Failed to parse telemetry logs at {log_file_path}: {e}")
        return []
