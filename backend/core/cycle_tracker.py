# backend/core/cycle_tracker.py
"""
Menstrual Cycle Tracker & AI Prediction Engine
===============================================
Reuses existing HeraLink infrastructure:
- auth_db.get_user_profile()  for clinical context
- MedicalRAGEngine            for clinical knowledge retrieval
- Groq LLaMA 3 via llm_engine for prediction synthesis
- JSON flat-file logging       for per-user cycle history
"""

from __future__ import annotations

import os
import json
import datetime
import statistics
from typing import Optional

# ── Path bootstrap ─────────────────────────────────────────────────────────────
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
_DATA_DIR = os.path.join(_BACKEND_DIR, "data")
os.makedirs(_DATA_DIR, exist_ok=True)

# ── Internal imports ───────────────────────────────────────────────────────────
from backend.core.auth_db import get_user_profile
from backend.core.rag_engine import MaternalRAGEngine
from backend.core.llm_engine import _has_valid_groq_key, _get_groq_client

_rag = MaternalRAGEngine()


# =============================================================================
# STORAGE HELPERS
# =============================================================================

def _cycle_log_path(user_id: str) -> str:
    return os.path.join(_DATA_DIR, f"menstrual_log_{user_id}.json")


def load_cycle_history(user_id: str) -> list[dict]:
    path = _cycle_log_path(user_id)
    if not os.path.exists(path):
        return []
    try:
        with open(path, "r", encoding="utf-8") as f:
            content = f.read().strip()
            return json.loads(content) if content else []
    except Exception:
        return []


def save_cycle_entry(user_id: str, entry: dict) -> None:
    path = _cycle_log_path(user_id)
    history = load_cycle_history(user_id)
    history.append(entry)
    # Keep last 120 entries (~10 years of monthly cycles)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(history[-120:], f, indent=2)


# =============================================================================
# STATISTICAL CYCLE ANALYSIS
# =============================================================================

def _compute_cycle_stats(history: list[dict]) -> dict:
    """
    Derive cycle lengths from logged start dates.
    Returns mean, stddev, trend, and confidence level.
    """
    # Filter entries that have a valid start_date
    dated = sorted(
        [e for e in history if e.get("start_date")],
        key=lambda e: e["start_date"]
    )

    lengths: list[int] = []
    for i in range(1, len(dated)):
        try:
            prev = datetime.date.fromisoformat(dated[i - 1]["start_date"])
            curr = datetime.date.fromisoformat(dated[i]["start_date"])
            diff = (curr - prev).days
            if 14 <= diff <= 60:  # sanity bounds
                lengths.append(diff)
        except (ValueError, TypeError):
            continue

    # Confidence bands
    n = len(lengths)
    if n == 0:
        return {"lengths": [], "mean": 28, "stddev": 0, "confidence": "Low", "trend": "Insufficient data"}
    if n == 1:
        return {"lengths": lengths, "mean": lengths[0], "stddev": 0, "confidence": "Low", "trend": "Insufficient data"}

    mean_len = round(statistics.mean(lengths), 1)
    std_len = round(statistics.stdev(lengths), 1) if n > 1 else 0.0

    # Trend detection across last 3 cycles
    trend = "Stable"
    if n >= 3:
        recent = lengths[-3:]
        if recent[-1] > recent[0] + 3:
            trend = "Lengthening"
        elif recent[-1] < recent[0] - 3:
            trend = "Shortening"

    if n >= 5:
        confidence = "High"
    elif n >= 2:
        confidence = "Medium"
    else:
        confidence = "Low"

    return {
        "lengths": lengths,
        "mean": mean_len,
        "stddev": std_len,
        "confidence": confidence,
        "trend": trend,
    }


def _predict_windows(stats: dict, last_start: Optional[str]) -> dict:
    """Predict next period and ovulation windows from stats."""
    mean = stats["mean"]
    std = stats["stddev"]
    buffer = max(2, round(std))  # at least ±2 days

    if last_start:
        try:
            anchor = datetime.date.fromisoformat(last_start)
        except ValueError:
            anchor = datetime.date.today()
    else:
        anchor = datetime.date.today()

    next_start = anchor + datetime.timedelta(days=round(mean))
    next_end = next_start + datetime.timedelta(days=buffer * 2)

    # Ovulation: approximately 14 days before end of next cycle
    ovulation_start = next_start + datetime.timedelta(days=round(mean / 2) - 3)
    ovulation_end = ovulation_start + datetime.timedelta(days=5)

    return {
        "predicted_next_start": next_start.isoformat(),
        "predicted_next_end": next_end.isoformat(),
        "ovulation_window_start": ovulation_start.isoformat(),
        "ovulation_window_end": ovulation_end.isoformat(),
    }


# =============================================================================
# MAIN PREDICTION ENGINE
# =============================================================================

def generate_cycle_prediction(user_id: str) -> dict:
    """
    Full AI prediction pipeline:
    1. Load cycle history & user profile
    2. Statistical analysis
    3. RAG retrieval
    4. LLM synthesis → structured JSON output
    """
    history = load_cycle_history(user_id)
    profile = get_user_profile(user_id) or {}

    # ── Statistical layer ──────────────────────────────────────────────────────
    stats = _compute_cycle_stats(history)
    last_entry = sorted(
        [e for e in history if e.get("start_date")],
        key=lambda e: e["start_date"]
    )[-1] if history else None

    last_start = last_entry["start_date"] if last_entry else None
    windows = _predict_windows(stats, last_start)

    # ── Load recent vitals context ─────────────────────────────────────────────
    vitals_context = ""
    try:
        from backend.core.analytics_engine import TELEMETRY_LOG_PATH
        vlog = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{user_id}.json")
        if os.path.exists(vlog):
            with open(vlog, "r") as f:
                vlogs = json.load(f)
            recent = vlogs[-5:]
            snippets = []
            for entry in recent:
                v = entry.get("vitals", {})
                snippets.append(
                    f"HR {v.get('heart_rate','?')} bpm, BP {v.get('sys_bp','?')}/{v.get('dia_bp','?')}, "
                    f"Temp {v.get('temperature','?')}°C, SpO₂ {v.get('spo2','?')}%"
                )
            vitals_context = "; ".join(snippets)
    except Exception:
        vitals_context = "Not available"

    # ── RAG retrieval ──────────────────────────────────────────────────────────
    conditions = profile.get("existing_health_conditions", "") or ""
    medications = profile.get("current_medications", "") or ""
    rag_query = (
        f"menstrual cycle prediction {stats['trend'].lower()} cycle "
        f"{'irregular' if stats['stddev'] > 5 else 'regular'} "
        f"{conditions} {medications}".strip()
    )
    rag_context = ""
    try:
        rag_results = _rag.retrieve_clinical_context(rag_query, max_results=3)
        rag_context = "\n".join(
            item["document"] for item in rag_results if item.get("document")
        )
    except Exception:
        rag_context = ""

    # ── Recent symptoms from last cycle ───────────────────────────────────────
    recent_symptoms = last_entry.get("symptoms", "") if last_entry else ""
    recent_flow = last_entry.get("flow_intensity", "Moderate") if last_entry else "Unknown"

    # ── Build LLM prompt ──────────────────────────────────────────────────────
    history_summary = f"{len(history)} cycles logged"
    if stats["lengths"]:
        history_summary += f". Cycle lengths: {stats['lengths'][-6:]}. Mean: {stats['mean']} days, Std: {stats['stddev']} days."

    system_prompt = (
        "You are HeraLink, a compassionate and clinically precise women's health AI. "
        "Generate a personalized menstrual cycle health assessment. "
        "Always present outputs as AI-generated predictions and health insights — never as confirmed medical diagnoses. "
        "Respond in the same language the user profile indicates.\n\n"
        "Return a JSON code block with this exact structure:\n"
        "```json\n"
        "{\n"
        '  "irregular_pattern_detected": true/false,\n'
        '  "influencing_factors": ["factor1", "factor2"],\n'
        '  "recommendations": ["rec1", "rec2", "rec3"],\n'
        '  "consult_advice": "string — when to see a doctor",\n'
        '  "ai_insights": "2–3 paragraph narrative"\n'
        "}\n"
        "```\n"
        "After the JSON block, do not add extra text."
    )

    user_prompt = (
        f"User Profile:\n"
        f"- Age: {profile.get('age', 'Unknown')}\n"
        f"- Pregnancy Status: {profile.get('pregnancy_status', 'Not Pregnant')}\n"
        f"- Existing Conditions: {conditions or 'None reported'}\n"
        f"- Current Medications: {medications or 'None'}\n"
        f"- Allergies: {profile.get('allergies', 'None')}\n\n"
        f"Cycle History Summary: {history_summary}\n"
        f"Cycle Trend: {stats['trend']}\n"
        f"Prediction Confidence: {stats['confidence']}\n"
        f"Predicted Next Period: {windows['predicted_next_start']} to {windows['predicted_next_end']}\n"
        f"Predicted Ovulation Window: {windows['ovulation_window_start']} to {windows['ovulation_window_end']}\n"
        f"Last Cycle Symptoms: {recent_symptoms or 'Not recorded'}\n"
        f"Last Flow Intensity: {recent_flow}\n"
        f"Recent Vitals: {vitals_context or 'Not available'}\n\n"
        f"Clinical Knowledge Context:\n{rag_context or 'General menstrual health guidelines apply.'}\n\n"
        "Based on all of the above, generate the structured JSON assessment."
    )

    # ── LLM call ──────────────────────────────────────────────────────────────
    irregular_pattern = stats["stddev"] > 7
    influencing_factors: list[str] = [
        f"Observed cycle trend: {stats['trend']}",
        f"Cycle variability (std dev): {stats['stddev']} days",
    ]
    recommendations: list[str] = [
        "Continue logging cycle start/end dates and symptoms to improve prediction confidence.",
        "Maintain balanced iron-rich nutrition, hydration, and consistent sleep hygiene.",
        "Track any severe pain, unusually heavy flow, or skipped cycles for your OB-GYN visit.",
    ]
    consult_advice = "Consult your OB-GYN if you notice significant changes in your cycle pattern."
    ai_insights = (
        f"Based on {len(history)} logged cycle(s) with an average length of {stats['mean']} days "
        f"({stats['confidence']} confidence), your next period is projected around "
        f"{windows['predicted_next_start']} and estimated ovulation around {windows['ovulation_window_start']}. "
        "These predictions are statistical estimates and should not replace clinical medical advice."
    )

    client = _get_groq_client() if _has_valid_groq_key() else None
    if client is not None:
        try:
            chat_response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.4,
                max_tokens=1024,
            )
            raw = chat_response.choices[0].message.content or ""

            # Extract JSON block
            import re
            json_blocks = re.findall(r"```json\s*(.*?)\s*```", raw, re.DOTALL)
            if json_blocks:
                meta = json.loads(json_blocks[-1].strip())
                irregular_pattern = meta.get("irregular_pattern_detected", irregular_pattern)
                influencing_factors = meta.get("influencing_factors", influencing_factors)
                recommendations = meta.get("recommendations", recommendations)
                consult_advice = meta.get("consult_advice", consult_advice)
                ai_insights = meta.get("ai_insights", raw)
            else:
                ai_insights = raw

        except Exception as e:
            print(f"[CycleTracker] Groq API call failed ({e}); using statistical fallback.")

    return {
        "cycle_count": len(history),
        "mean_cycle_length": stats["mean"],
        "stddev": stats["stddev"],
        "confidence": stats["confidence"],
        "trend": stats["trend"],
        "irregular_pattern_detected": irregular_pattern,
        **windows,
        "influencing_factors": influencing_factors,
        "recommendations": recommendations,
        "consult_advice": consult_advice,
        "ai_insights": ai_insights,
        "generated_at": datetime.datetime.utcnow().isoformat(),
    }
