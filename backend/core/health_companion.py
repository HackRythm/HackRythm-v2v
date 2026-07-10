# backend/core/health_companion.py
import os
import json
import re
import datetime
from typing import Any, Optional
from backend.core import auth_db
from backend.core.llm_engine import _chat
from backend.core.hybrid_core import MedicalRAGEngine

# Path resolution to data directory
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
DATA_DIR = os.path.join(_BACKEND_DIR, "data")

_rag_engine = None

def get_rag_engine():
    """Lazy initialization of Chroma RAG engine."""
    global _rag_engine
    if _rag_engine is None:
        try:
            _rag_engine = MedicalRAGEngine()
            _rag_engine.initialize_knowledge_base()
        except Exception:
            pass
    return _rag_engine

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

# Automatic keyword-based emergency detection for safety fallback
EMERGENCY_KEYWORDS = [
    "bleeding", "hemorrhage", "vaginal bleed",
    "severe abdominal", "abdominal pain", "severe pain",
    "chest pain", "angina", "heart pain", "chest tightness",
    "seizure", "convulsion", "fits", "seizuring",
    "unconscious", "blackout", "passed out", "loss of consciousness",
    "reduced fetal", "fetal movement", "less kicks", "no kicks", "reduced kicks",
    "difficulty breathing", "shortness of breath", "gasping", "suffocating",
    "stroke", "numbness", "paralysis", "slurred speech"
]

def check_raw_query_for_emergency(query: str) -> bool:
    q = query.lower()
    return any(keyword in q for keyword in EMERGENCY_KEYWORDS)

def process_health_companion_query(user_id: str, query: str) -> dict[str, Any]:
    """
    Core AI Health Companion assessment pipeline.
    Aggregates profile details, 7-day vitals/activity, RAG clinical databases,
    chat records, and memory. Conducts emergency triage.
    """
    # 1. Fetch user profile metadata
    profile = auth_db.get_user_profile(user_id) or {}
    
    # 2. Safety checklist scan
    emergency_keyword_triggered = check_raw_query_for_emergency(query)
    
    now = datetime.datetime.utcnow()
    seven_days = 7 * 86400

    # 3. Retrieve 7-day MaternaWatch records
    telemetry_logs = []
    telemetry_path = os.path.join(DATA_DIR, f"telemetry_log_{user_id}.json")
    if os.path.exists(telemetry_path):
        try:
            with open(telemetry_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days:
                            telemetry_logs.append(entry)
        except Exception:
            pass

    # 4. Retrieve 7-day MilkMap records
    milkmap_logs = []
    milkmap_path = os.path.join(DATA_DIR, f"milkmap_log_{user_id}.json")
    if os.path.exists(milkmap_path):
        try:
            with open(milkmap_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days:
                            milkmap_logs.append(entry)
        except Exception:
            pass

    # 5. Retrieve 7-day EndoLens records
    endolens_logs = []
    endolens_path = os.path.join(DATA_DIR, f"endolens_log_{user_id}.json")
    if os.path.exists(endolens_path):
        try:
            with open(endolens_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days:
                            endolens_logs.append(entry)
        except Exception:
            pass

    # 6. Retrieve 7-day Diet Planner history
    diet_logs = []
    diet_path = os.path.join(DATA_DIR, f"diet_plans_{user_id}.json")
    if os.path.exists(diet_path):
        try:
            with open(diet_path, "r", encoding="utf-8") as f:
                logs = json.load(f)
                if isinstance(logs, list):
                    for entry in logs:
                        ts = parse_time(entry.get("timestamp", ""))
                        if (now - ts).total_seconds() <= seven_days:
                            diet_logs.append(entry)
        except Exception:
            pass

    # 7. Retrieve Companion conversational memory history
    companion_history = []
    companion_path = os.path.join(DATA_DIR, f"health_companion_log_{user_id}.json")
    if os.path.exists(companion_path):
        try:
            with open(companion_path, "r", encoding="utf-8") as f:
                companion_history = json.load(f)
        except Exception:
            pass

    # 8. Query Chroma RAG Vector store matching query
    rag_context = "No relevant clinical guidelines found in the database."
    rag = get_rag_engine()
    if rag:
        try:
            rag_context = rag.retrieve_context(query)
        except Exception:
            pass

    # 9. Format logs as compact summaries
    telemetry_summary = []
    for entry in telemetry_logs:
        v = entry.get("vitals", {})
        analysis = entry.get("analysis", {}) or entry.get("result", {}) or {}
        anomalies = analysis.get("anomalies_detected", [])
        telemetry_summary.append(
            f"- Vitals: BP={v.get('sys_bp')}/{v.get('dia_bp')}, HR={v.get('heart_rate')}, SpO2={v.get('spo2')}. Flags={anomalies}"
        )

    milkmap_summary = [f"- MilkMap: Checked compound {m.get('query')}" for m in milkmap_logs]
    endolens_summary = [f"- EndoLens: Score={e.get('percentage')}% Risk={e.get('risk_band')}" for e in endolens_logs]
    diet_summary = [f"- Diet Plan generated on {d.get('timestamp')[:10]}" for d in diet_logs]
    memory_summary = [f"User: {m.get('query')} -> AI: {m.get('response')[:150]}..." for m in companion_history[-5:]]

    # 10. Construct clinical system prompt
    system_prompt = (
        "You are 'HeraLink AI Health Companion', a clinical FemTech specialist chatbot.\n"
        "Your goal is to conduct a comprehensive maternal health assessment. Do NOT claim to provide a final medical diagnosis. Always clarify that these are possibilities for discussion with their care provider.\n\n"
        "STRICT ASSESSMENT RULES:\n"
        "1. Prioritize user profile details, allergies, current medications, pregnancy trimester, and medical conditions.\n"
        "2. Review 7-day biometric telemetry and other triage logs (MilkMap, EndoLens, Diet) to contextualize the current complaint.\n"
        "3. Detect emergencies: If the user describes emergency symptoms (heavy vaginal bleeding, chest pain, severe abdominal pain, difficulty breathing, seizures, loss of consciousness, signs of stroke, reduced fetal movement), you must immediately set the emergency status to high, and begin your response with a prominent emergency alert. Advise them to seek emergency medical attention immediately.\n"
        "4. Structure your response to cover:\n"
        "   - Assessment Overview (empathetic, non-alarmist tone)\n"
        "   - Possible Health Conditions (clearly marked as possibilities)\n"
        "   - Immediate Self-Care Guidance (non-medicinal, general advice)\n"
        "   - Red-Flag Symptoms to watch for\n"
        "   - Educational Explanation\n"
        "   - Suggested Follow-up Questions for the next check-in\n"
        "   - Indian Diet Recommendations matching their profile\n"
        "   - Physical Activity and lifestyle suggestions (if safe)\n"
        "5. Multilingual adaptive support: Automatically detect the user's language (English, Hindi, Tamil, Malayalam) and respond in that exact language.\n"
        "6. Always conclude with a professional medical disclaimer: 'This assessment is for informational purposes only and is not a replacement for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider.'\n\n"
        "STRICT JSON OUTPUT RULE:\n"
        "At the very end of your response, append a JSON block wrapped in ```json ... ``` containing structural metrics for parsing. Use the exact keys:\n"
        "{\n"
        "  \"emergency_alert\": true/false,\n"
        "  \"risk_level\": \"Low\"/\"Moderate\"/\"High\",\n"
        "  \"affected_system\": \"e.g. Cardiovascular, Reproductive, Digestive, Musculoskeletal\",\n"
        "  \"specialist\": \"e.g. OB-GYN, Cardiologist, Endocrinologist, General Physician, Emergency Room\"\n"
        "}\n"
    )

    user_message = (
        f"Patient Name: {profile.get('name', 'Patient')}\n"
        f"Age: {profile.get('age', 28)}\n"
        f"Pregnancy Status: {profile.get('pregnancy_status', 'Pregnant')} (Trimester: {profile.get('pregnancy_trimester', 'N/A')})\n"
        f"Weight: {profile.get('weight', 60)} kg, Height: {profile.get('height', 160)} cm\n"
        f"Medical History: {profile.get('medical_history', 'None reported')}\n"
        f"Current Medications: {profile.get('current_medications', 'None')}\n"
        f"Allergies: {profile.get('allergies', 'None')}\n"
        f"Existing Conditions: {profile.get('existing_health_conditions', 'None')}\n"
        f"Food Preferences: {profile.get('food_preferences', 'No preference')}\n\n"
        f"--- PAST 7-DAY BIOMETRIC TELEMETRY ---\n"
        + ("\n".join(telemetry_summary) if telemetry_summary else "No vital logs recorded.") + "\n\n"
        f"--- PAST 7-DAY MILKMAP DRUG SAFETY CHECKS ---\n"
        + ("\n".join(milkmap_summary) if milkmap_summary else "No drug safety checks run.") + "\n\n"
        f"--- PAST 7-DAY ENDOLENS SCREENING INTERPRETATIONS ---\n"
        + ("\n".join(endolens_summary) if endolens_summary else "No endometriosis screening logs.") + "\n\n"
        f"--- PAST 7-DAY DIET GENERATIONS ---\n"
        + ("\n".join(diet_summary) if diet_summary else "No diet plans generated.") + "\n\n"
        f"--- CONVERSATIONAL COMPANION MEMORY ---\n"
        + ("\n".join(memory_summary) if memory_summary else "No previous companion conversations.") + "\n\n"
        f"--- CLINICAL RAG DATABASE CONTEXT ---\n{rag_context}\n\n"
        f"Emergency Scan Bypass Flag: {emergency_keyword_triggered}\n"
        f"User Query: {query}\n"
        "Response:"
    )

    # 11. Run LLM
    response_text = _chat(system_prompt, user_message)

    # 12. Parse JSON metadata from LLM output
    emergency_alert = emergency_keyword_triggered
    risk_level = "High" if emergency_alert else "Low"
    affected_system = "General"
    specialist = "Emergency Room" if emergency_alert else "General Physician"

    json_blocks = re.findall(r"```json\s*(.*?)\s*```", response_text, re.DOTALL)
    if json_blocks:
        try:
            metadata = json.loads(json_blocks[-1].strip())
            # Use metadata parsed fields if present
            if "emergency_alert" in metadata:
                emergency_alert = emergency_alert or bool(metadata["emergency_alert"])
            if "risk_level" in metadata:
                risk_level = metadata["risk_level"]
            if "affected_system" in metadata:
                affected_system = metadata["affected_system"]
            if "specialist" in metadata:
                specialist = metadata["specialist"]
        except Exception:
            pass

    # Clean the response text by stripping the JSON block at the end
    cleaned_response = re.sub(r"```json\s*(.*?)\s*```", "", response_text, flags=re.DOTALL).strip()

    # 13. Save chat session memory
    companion_history.append({
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "query": query,
        "response": cleaned_response,
        "emergency_alert": emergency_alert,
        "risk_level": risk_level,
        "affected_system": affected_system,
        "specialist": specialist
    })

    # Rolling window of companion logs (keep last 50 entries)
    companion_history = companion_history[-50:]

    try:
        with open(companion_path, "w", encoding="utf-8") as f:
            json.dump(companion_history, f, indent=2)
    except Exception:
        pass

    return {
        "response": cleaned_response,
        "emergency_alert": emergency_alert,
        "risk_level": risk_level,
        "affected_system": affected_system,
        "specialist": specialist,
        "history": companion_history
    }
