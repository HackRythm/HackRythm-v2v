# backend/core/diet_planner.py
import os
import json
import datetime
from typing import Any, Optional
from backend.core import auth_db
from backend.core.llm_engine import _chat

# Path resolution to data directory
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
DATA_DIR = os.path.join(_BACKEND_DIR, "data")
TELEMETRY_LOG_PATH = os.path.join(DATA_DIR, "telemetry_log.json")

def parse_time(ts_str: str) -> datetime.datetime:
    """Parse ISO timestamp strings returning a naive UTC datetime."""
    if ts_str.endswith('Z'):
        ts_str = ts_str[:-1]
    if '+' in ts_str:
        ts_str = ts_str.split('+')[0]
    try:
        return datetime.datetime.fromisoformat(ts_str)
    except Exception:
        return datetime.datetime.utcnow()

def generate_diet_plan(user_id: str) -> dict[str, Any]:
    """
    Personalized 7-day maternal diet planner.
    Aggregates profile context, chat history, vitals, MilkMap lookups, and EndoLens screenings.
    Generates an Indian cuisine-centric plan aligned to physiological conditions.
    """
    # 1. Fetch user demographic metadata
    profile = auth_db.get_user_profile(user_id)
    if not profile:
        profile = {
            "name": "Patient",
            "age": 28,
            "weight": 60.0,
            "height": 160.0,
            "gyno_contact": "",
            "alternative_number": ""
        }

    now = datetime.datetime.utcnow()
    seven_days_seconds = 7 * 86400

    # 2. Extract 7-day MaternaWatch records
    telemetry_logs = []
    telemetry_path = os.path.join(DATA_DIR, f"telemetry_log_{user_id}.json")
    if os.path.exists(telemetry_path):
        try:
            with open(telemetry_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days_seconds:
                            telemetry_logs.append(entry)
        except Exception:
            pass

    # 3. Extract 7-day Chatbot conversations
    chat_logs = []
    chat_path = os.path.join(DATA_DIR, f"chat_log_{user_id}.json")
    if os.path.exists(chat_path):
        try:
            with open(chat_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days_seconds:
                            chat_logs.append(entry)
        except Exception:
            pass

    # 4. Extract 7-day MilkMap queries
    milkmap_logs = []
    milkmap_path = os.path.join(DATA_DIR, f"milkmap_log_{user_id}.json")
    if os.path.exists(milkmap_path):
        try:
            with open(milkmap_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days_seconds:
                            milkmap_logs.append(entry)
        except Exception:
            pass

    # 5. Extract 7-day EndoLens screenings
    endolens_logs = []
    endolens_path = os.path.join(DATA_DIR, f"endolens_log_{user_id}.json")
    if os.path.exists(endolens_path):
        try:
            with open(endolens_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days_seconds:
                            endolens_logs.append(entry)
        except Exception:
            pass

    # 6. Format summaries as context for LLM prompt
    telemetry_summary = []
    for entry in telemetry_logs:
        v = entry.get("vitals", {})
        analysis = entry.get("analysis", {}) or entry.get("result", {}) or {}
        anomalies = analysis.get("anomalies_detected", [])
        telemetry_summary.append(
            f"- BP: {v.get('sys_bp')}/{v.get('dia_bp')} mmHg, HR: {v.get('heart_rate')} bpm, SpO2: {v.get('spo2')}%, Temp: {v.get('temperature')}C. Flags: {anomalies}"
        )

    chat_summary = [f"User: {c.get('query')} -> AI: {c.get('response')[:250]}" for c in chat_logs]
    milkmap_summary = [f"- Lactation check: {m.get('query')}" for m in milkmap_logs]
    endolens_summary = [f"- Endometriosis Score: {e.get('percentage')}% ({e.get('risk_band')})" for e in endolens_logs]

    # Clinical system prompt
    system_prompt = (
        "You are an expert clinical dietitian and obstetric nutritionist.\n"
        "Generate a personalized 7-day maternal diet plan based on the provided maternal health twin telemetry and history.\n\n"
        "STRICT NUTRITION RULES:\n"
        "1. Focus primarily on Indian cuisine.\n"
        "2. Adapt meals based on food preferences, regional choices, or dietary restrictions inferred from the user's chat history.\n"
        "3. Adjust dietary selections according to clinical conditions detected in history (e.g. anemia, hypertension, gestational diabetes, thyroid issues, PCOS, etc.). If hypertension is found, recommend low-sodium options. If anemia is found, focus on iron-rich foods (e.g. spinach, lentils, pomegranate).\n"
        "4. Provide only general nutrition guidance. Do NOT include calorie targets, macro targets (e.g. grams of protein/fat), medication advice, dosages, or clinical diagnoses.\n"
        "5. Design a complete day-by-day plan. Each of the 7 days must explicitly contain: Breakfast, Lunch, Dinner, Snacks, and Hydration tips.\n"
        "6. Every response must end with this exact disclaimer:\n"
        "'This is general nutrition guidance, not a personalized medical or dietetic prescription. Please confirm any dietary changes with your OB-GYN or a registered dietitian.'\n"
    )

    user_message = (
        f"Patient Profile: Name={profile.get('name')}, Age={profile.get('age')}, Weight={profile.get('weight')} kg, Height={profile.get('height')} cm\n\n"
        f"--- PAST 7-DAY BIOMETRIC TELEMETRY ---\n"
        + ("\n".join(telemetry_summary) if telemetry_summary else "No vital logs recorded.") + "\n\n"
        f"--- PAST 7-DAY CHAT CONVERSATIONS ---\n"
        + ("\n".join(chat_summary) if chat_summary else "No recent chat history.") + "\n\n"
        f"--- PAST 7-DAY MILKMAP DRUG SAFETY INTERACTIONS ---\n"
        + ("\n".join(milkmap_summary) if milkmap_summary else "No drug safety checks run.") + "\n\n"
        f"--- PAST 7-DAY ENDOLENS SCREENING INTERPRETATIONS ---\n"
        + ("\n".join(endolens_summary) if endolens_summary else "No endometriosis screening logs.") + "\n\n"
        "Please construct the 7-day diet plan now:"
    )

    # Invoke Groq LLaMA 3
    plan_text = _chat(system_prompt, user_message)

    # 7. Persist Diet Plan (Keep last 3 weeks / last 3 records)
    diet_plans_path = os.path.join(DATA_DIR, f"diet_plans_{user_id}.json")
    plans = []
    if os.path.exists(diet_plans_path):
        try:
            with open(diet_plans_path, "r", encoding="utf-8") as f:
                plans = json.load(f)
        except Exception:
            pass

    timestamp_str = datetime.datetime.utcnow().isoformat()
    new_entry = {
        "timestamp": timestamp_str,
        "plan": plan_text
    }
    plans.append(new_entry)

    # Keep only plans from the last 21 days, or ensure we cap at the latest 3 entries
    plans = [p for p in plans if (now - parse_time(p["timestamp"])).total_seconds() <= 21 * 86400]
    if len(plans) > 3:
        plans = plans[-3:]

    try:
        with open(diet_plans_path, "w", encoding="utf-8") as f:
            json.dump(plans, f, indent=2)
    except Exception:
        pass

    return {
        "user_id": user_id,
        "plan": plan_text,
        "timestamp": timestamp_str,
        "history": plans
    }
