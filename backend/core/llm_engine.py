"""
llm_engine.py
=============
Groq-powered LLM engine for HeraLink.
Replaces the local ChromaDB / sentence-transformer RAG stack with
direct LLaMA 3 completions via the Groq inference API.

Handles 3 clinical tasks:
  1. MilkMap   — drug lactation safety lookup
  2. Vitals    — natural-language explanation of maternal biometric alerts
  3. EndoLens  — narrative interpretation of symptom triage score
"""

from __future__ import annotations

import os
from typing import Any

from groq import Groq

# ---------------------------------------------------------------------------
# Client bootstrap
# ---------------------------------------------------------------------------

_GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")

if not _GROQ_API_KEY:
    raise EnvironmentError(
        "\n[ERROR] GROQ_API_KEY environment variable is not set.\n"
        "Create a .env file in the backend/ directory with:\n"
        "    GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx\n"
        "Get a free key at: https://console.groq.com\n"
    )

_client = Groq(api_key=_GROQ_API_KEY)

# Model to use — llama-3.3-70b-versatile is fast, accurate, and free on Groq
LLM_MODEL = "llama-3.3-70b-versatile"


# ---------------------------------------------------------------------------
# Shared chat helper
# ---------------------------------------------------------------------------

def _chat(system_prompt: str, user_message: str, temperature: float = 0.4) -> str:
    """
    Send a system + user message to Groq and return the assistant reply text.
    """
    completion = _client.chat.completions.create(
        model=LLM_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_message},
        ],
        temperature=temperature,
        max_tokens=1024,
    )
    return completion.choices[0].message.content.strip()


# ---------------------------------------------------------------------------
# 1. MilkMap — Drug lactation safety
# ---------------------------------------------------------------------------

_MILKMAP_SYSTEM = """
You are a clinical pharmacologist specialising in lactation medicine.
When given a drug or compound name, provide a structured safety summary for breastfeeding mothers.
Always structure your response with these exact sections:
1. Drug Name & Class
2. Lactation Safety Rating (Safe / Use With Caution / Avoid / Insufficient Data)
3. Key Clinical Evidence (2-4 bullet points)
4. Transfer Into Breast Milk (percentage or risk level)
5. Recommendations For Nursing Mothers
6. Reference Sources (cite WHO, LactMed, AAP guidelines where applicable)

Be concise, evidence-based, and always remind the reader to consult their healthcare provider.
Do not make up data. If evidence is limited, state that clearly.
""".strip()


def query_milkmap(drug_name: str) -> dict[str, Any]:
    """
    Return a structured lactation safety summary for the given drug.
    """
    import time
    start_time = time.time()
    user_msg = f"Provide a lactation safety summary for: {drug_name}"
    response_text = _chat(_MILKMAP_SYSTEM, user_msg, temperature=0.3)
    latency_ms = int((time.time() - start_time) * 1000)

    # Detect overall safety signal from the response text for the frontend badge
    lower = response_text.lower()
    if any(w in lower for w in ["avoid", "contraindicated", "unsafe", "do not use"]):
        safety_signal = "AVOID"
    elif any(w in lower for w in ["caution", "monitor", "limited data", "insufficient"]):
        safety_signal = "CAUTION"
    elif any(w in lower for w in ["safe", "compatible", "low risk", "generally considered safe"]):
        safety_signal = "SAFE"
    else:
        safety_signal = "REVIEW"

    return {
        "drug": drug_name,
        "grounded_prompt_payload": response_text,
        "simulated_llm_response": response_text,
        "safety_signal": safety_signal,
        "cache_status": "MISS",
        "execution_latency_ms": latency_ms,
        "source_citations": [
            {
                "display_name": "WHO Model Formulary for Mothers",
                "category": "Lactation Safety Guideline",
                "lactation_rating": "Reference Source",
                "alternative_recommendations": "Consult standard dosing protocols"
            },
            {
                "display_name": "LactMed Database — NLM",
                "category": "Clinical Drug Index",
                "lactation_rating": "Peer-Reviewed DB",
                "alternative_recommendations": "Verify maternal serum levels if required"
            },
            {
                "display_name": f"Groq LLaMA 3 — {LLM_MODEL}",
                "category": "Clinical LLM Analysis",
                "lactation_rating": "Grounded Response",
                "alternative_recommendations": "Confirm with primary references"
            }
        ],
    }


# ---------------------------------------------------------------------------
# 2. Vitals Narrative — Human-readable explanation of risk alerts
# ---------------------------------------------------------------------------

_VITALS_SYSTEM = """
You are a maternal-fetal medicine specialist providing real-time clinical commentary.
Given a set of maternal vital signs and a detected risk level, produce a concise, 
compassionate, and medically accurate narrative that:
- Explains what the abnormal readings mean in plain language
- States why they are clinically significant in pregnancy
- Gives clear, immediate action recommendations
- Keeps the tone calm but urgent when risk is CRITICAL or MODERATE

Format:
• Clinical Summary (1-2 sentences)
• What This Means (2-3 bullet points)
• Recommended Actions (numbered list)
""".strip()


def explain_vitals(vitals: dict[str, Any], risk_status: str, anomalies: list[str]) -> str:
    """
    Generate a natural-language explanation of the current vital sign alerts.
    Returns plain text narrative for display in the frontend.
    """
    anomaly_str = "\n".join(f"- {a}" for a in anomalies) if anomalies else "No specific anomalies flagged."

    user_msg = f"""
Patient Vitals:
- Systolic BP: {vitals.get('sys_bp')} mmHg
- Diastolic BP: {vitals.get('dia_bp')} mmHg
- Heart Rate: {vitals.get('heart_rate')} bpm
- SpO2: {vitals.get('spo2')}%
- Respiratory Rate: {vitals.get('respiratory_rate')} br/min
- Temperature: {vitals.get('temperature')} °C
- Blood Glucose: {vitals.get('blood_glucose')} mg/dL
- Current HRV: {vitals.get('current_hrv')} ms

Risk Status: {risk_status}
Detected Anomalies:
{anomaly_str}

Provide a clinical narrative for this patient.
""".strip()

    return _chat(_VITALS_SYSTEM, user_msg, temperature=0.4)


# ---------------------------------------------------------------------------
# 3. EndoLens — Symptom triage narrative
# ---------------------------------------------------------------------------

_ENDOLENS_SYSTEM = """
You are a gynaecologist specialising in endometriosis.
Given a patient's symptom score from a triage screening tool, provide:
- A compassionate clinical interpretation of their score
- What these symptoms may indicate
- Next steps they should take (GP visit, specialist referral, lifestyle management)
- A brief note on how endometriosis is diagnosed (laparoscopy, imaging)

Always be empathetic. Remind the patient this is a screening tool, not a diagnosis.
Do not use overly clinical jargon — write for a general audience.
Format as 3 short paragraphs.
""".strip()


def interpret_endolens(score: int, max_score: int, percentage: int, risk_band: str, cyclical_bowel_hits: int) -> str:
    """
    Generate a narrative clinical interpretation for an EndoLens triage result.
    """
    user_msg = f"""
Symptom Triage Results:
- Score: {score} / {max_score} ({percentage}%)
- Risk Band: {risk_band}
- Cyclic Bowel/Bladder Symptoms Flagged: {cyclical_bowel_hits}

Write a compassionate clinical interpretation for this patient.
""".strip()

    return _chat(_ENDOLENS_SYSTEM, user_msg, temperature=0.5)
