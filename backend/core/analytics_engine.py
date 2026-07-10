"""
analytics_engine.py
===================
Algorithmic triage engine mapping vital signs and fetal movement history to
clinical alert status flags and risk escalation indexes.
Augmented with unsupervised AI-driven wearable telemetry checks.
"""

from __future__ import annotations

import os
import json
import datetime
from typing import Any

# Dynamic path resolution to telemetry log file (Issue 4)
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
TELEMETRY_LOG_PATH = os.path.join(_BACKEND_DIR, "data", "telemetry_log.json")


class MaternalAnalyticsEngine:
    """
    Ingestion processor and logic evaluator for maternal biometric telemetry
    and fetal activity observations.
    """

    @staticmethod
    def evaluate_vitals(vitals: dict[str, Any], user_id: str) -> dict[str, Any]:
        """
        Evaluate maternal vital signs against safety thresholds:
        - Autonomic Crisis (HRV baseline drop)
        - Hypertensive Alerts (Systolic / Diastolic limits)
        - Hypoxia Alerts (SPO2 thresholds)
        - Pyrexia / Sepsis Alerts (Core body temperature limits)
        - Augmented: Unsupervised Wearable Intelligence Anomaly Detection
        """
        sys_bp = int(vitals.get("sys_bp", 120))
        dia_bp = int(vitals.get("dia_bp", 80))
        heart_rate = int(vitals.get("heart_rate", 70))
        spo2 = int(vitals.get("spo2", 98))
        respiratory_rate = int(vitals.get("respiratory_rate", 16))
        temperature = float(vitals.get("temperature", 36.6))
        blood_glucose = int(vitals.get("blood_glucose", 90))
        current_hrv = float(vitals.get("current_hrv", 50.0))
        baseline_hrv = float(vitals.get("baseline_hrv", 50.0))

        anomalies_detected: list[str] = []
        
        # Risk level hierarchy: LOW (0) < ELEVATED (1) < MODERATE (2) < CRITICAL (3)
        risk_rank = {"LOW": 0, "ELEVATED": 1, "MODERATE": 2, "CRITICAL": 3}
        current_status = "LOW"

        def upgrade_status(new_status: str) -> None:
            nonlocal current_status
            if risk_rank[new_status] > risk_rank[current_status]:
                current_status = new_status

        # ------------------------------------------------------------------
        # a. Autonomic Crisis Rule
        # ------------------------------------------------------------------
        if baseline_hrv > 0:
            hrv_drop_pct = ((baseline_hrv - current_hrv) / baseline_hrv) * 100
            if hrv_drop_pct > 25.0:
                anomalies_detected.append("ACUTE_HRV_AUTONOMIC_CRASH_ALERT")
                upgrade_status("CRITICAL")

        # ------------------------------------------------------------------
        # b. Hypertensive Alert Rule
        # ------------------------------------------------------------------
        if sys_bp >= 160 or dia_bp >= 110:
            anomalies_detected.append("CRITICAL_HYPERTENSIVE_CRISIS_PREECLAMPSIA_ALERT")
            upgrade_status("CRITICAL")
        elif (140 <= sys_bp < 160) or (90 <= dia_bp < 110):
            anomalies_detected.append("STAGE_2_GESTATIONAL_HYPERTENSION_WARNING")
            upgrade_status("MODERATE")
        elif (130 <= sys_bp < 140) or (85 <= dia_bp < 90):
            upgrade_status("ELEVATED")

        # ------------------------------------------------------------------
        # c. Hypoxia Alert Rule
        # ------------------------------------------------------------------
        if spo2 <= 91:
            anomalies_detected.append("CRITICAL_MATERNAL_HYPOXIA_EMERGENCY")
            upgrade_status("CRITICAL")
        elif 92 <= spo2 <= 94:
            anomalies_detected.append("MILD_HYPOXIA_RESPIRATORY_WARNING")
            upgrade_status("MODERATE")

        # ------------------------------------------------------------------
        # d. Sepsis / Pyrexia Rule
        # ------------------------------------------------------------------
        if temperature >= 38.0:
            anomalies_detected.append("HIGH_FEVER_ACTIVE_INFECTION_SEPSIS_ALERT")
            upgrade_status("CRITICAL")
        elif 37.5 <= temperature <= 37.9:
            anomalies_detected.append("LOW_GRADE_PYREXIA_MONITOR_FLUIDS")
            upgrade_status("MODERATE")

        # ------------------------------------------------------------------
        # AI-Augmented Wearable Intelligence Integration
        # ------------------------------------------------------------------
        ai_res = {}
        log_file_path = os.path.join(os.path.dirname(TELEMETRY_LOG_PATH), f"telemetry_log_{user_id}.json")
        
        # Read existing logs to get history for ML training
        logs = []
        if os.path.exists(log_file_path):
            try:
                with open(log_file_path, "r", encoding="utf-8") as f:
                    content = f.read().strip()
                    if content:
                        logs = json.loads(content)
                        if not isinstance(logs, list):
                            logs = []
            except Exception:
                logs = []

        try:
            from backend.core.ai_model import WearableIntelligenceEngine
            
            # Map standard vitals fields to ai_model telemetry fields if needed
            ai_input = vitals.copy()
            if "hrv" not in ai_input:
                ai_input["hrv"] = current_hrv
            
            # Extract historical logs
            history_vitals = []
            for entry in logs:
                hist_v = entry.get("vitals", {})
                if hist_v:
                    if "hrv" not in hist_v and "current_hrv" in hist_v:
                        hist_v["hrv"] = hist_v["current_hrv"]
                    history_vitals.append(hist_v)
            
            # Instantiate engine
            ai_engine = WearableIntelligenceEngine()
            has_trained = ai_engine.train_detector(history_vitals)
            
            # Run inference
            ai_res = ai_engine.evaluate_daily_reading(ai_input, history_vitals, has_trained=has_trained)
            
            # If AI detects an anomaly, incorporate it
            if ai_res.get("is_anomaly"):
                anomalies_detected.append("AI_WEARABLE_ANOMALY_DETECTED")
                upgrade_status("MODERATE")
                
        except Exception as e:
            ai_res = {"error": f"Wearable Intelligence Engine offline: {e}"}

        # ------------------------------------------------------------------
        # e. Return Contract
        # ------------------------------------------------------------------
        requires_escalation = current_status in ("MODERATE", "CRITICAL")

        # ------------------------------------------------------------------
        # f. File Logging & Pruning (Upgrade B)
        # ------------------------------------------------------------------
        os.makedirs(os.path.dirname(log_file_path), exist_ok=True)

        # Build and append the new time-stamped history log record
        timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()
        log_entry = {
            "timestamp": timestamp,
            "vitals": vitals,
            "analysis": {
                "risk_status": current_status,
                "anomalies_detected": anomalies_detected,
                "requires_escalation": requires_escalation,
                "ai_analysis": ai_res
            }
        }
        logs.append(log_entry)

        if len(logs) > 50:
            logs = logs[-50:]

        try:
            with open(log_file_path, "w", encoding="utf-8") as f:
                json.dump(logs, f, indent=2)
        except Exception as e:
            print(f"[ERROR] Failed to save telemetry log to {log_file_path}: {e}")

        return {
            "risk_status": current_status,
            "anomalies_detected": anomalies_detected,
            "requires_escalation": requires_escalation,
            "ai_analysis": ai_res
        }

    @staticmethod
    def evaluate_fetal_activity(current_count: int, history_log: list[int]) -> dict[str, Any]:
        """
        Evaluate kick counts or fetal movement frequency against baseline.
        """
        if not history_log or len(history_log) == 0:
            return {
                "status": "INSUFFICIENT_DATA",
                "rolling_mean": 0.0,
                "variance_pct": 0.0,
                "clinical_alert": ""
            }

        # Calculate rolling arithmetic mean
        rolling_mean = sum(history_log) / len(history_log)
        
        # Calculate percentage variance relative to mean
        if rolling_mean == 0:
            variance_pct = 0.0
        else:
            variance_pct = ((current_count - rolling_mean) / rolling_mean) * 100

        # Triage outcomes based on drop thresholds
        if variance_pct <= -30.0:
            status = "CRITICAL_REDUCTION_ALERT"
            clinical_alert = f"DECREASED_FETAL_MOVEMENT_WARNING (Velocity dropped {round(abs(variance_pct), 2)}% below 3-day baseline)"
        elif variance_pct <= -15.0:
            status = "MONITOR_CYCLE_VARIANCE"
            clinical_alert = f"MONITOR_CYCLE_VARIANCE (Velocity dropped {round(abs(variance_pct), 2)}% below 3-day baseline)"
        else:
            status = "NORMAL"
            clinical_alert = ""

        return {
            "status": status,
            "rolling_mean": round(rolling_mean, 2),
            "variance_pct": round(variance_pct, 2),
            "clinical_alert": clinical_alert
        }
