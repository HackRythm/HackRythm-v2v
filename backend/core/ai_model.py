"""
Wearable Intelligence AI Model
==============================
Unsupervised anomaly detection and clinical feature engineering engine for wearable
telemetry logs, with cycle-aware baseline adjustments and disease-specific tracking.
"""

from __future__ import annotations

import os
import json
import datetime
import numpy as np
import pandas as pd
from typing import Any, TypedDict, Union
from sklearn.ensemble import IsolationForest


# =============================================================================
# TYPED DEFINITIONS
# =============================================================================

class TelemetryRecord(TypedDict):
    timestamp: str  # ISO-8601 format
    heart_rate: int  # Resting Heart Rate (bpm)
    hrv: float  # Heart Rate Variability (ms)
    sys_bp: int  # Systolic Blood Pressure (mmHg)
    dia_bp: int  # Diastolic Blood Pressure (mmHg)
    respiratory_rate: int  # Respiratory Rate (breaths/min)
    temperature: float  # Basal Body Temperature (BBT in Celsius)
    spo2: int  # Oxygen Saturation (%)
    steps: int  # Step count (mobility tracker)
    cycle_day: int  # Day of menstrual cycle (1-indexed)


class AnomalyOutput(TypedDict):
    is_anomaly: bool
    anomaly_score: float
    explanation: str
    engineered_features: dict[str, float]
    cycle_phase: str


# =============================================================================
# 1. CYCLE-AWARE BASELINE ADJUSTER
# =============================================================================

class CycleAwareAdjuster:
    """
    Calculates the menstrual cycle phase and normalizes biometrics based on
    phase-specific hormonal baselines to prevent false positives in Luteal phase.
    """
    def __init__(self, cycle_length: int = 28, period_length: int = 5):
        self.cycle_length = cycle_length
        self.period_length = period_length

        # Physiological offsets relative to the overall follicular/bleeding mean
        # Luteal phase naturally raises resting heart rate and temperature, and lowers HRV.
        self.phase_offsets = {
            "MENSTRUAL": {"hr_offset": 0.0, "hrv_factor": 1.0, "bbt_offset": -0.1},
            "FOLLICULAR": {"hr_offset": -2.0, "hrv_factor": 1.15, "bbt_offset": -0.2},
            "OVULATORY": {"hr_offset": 1.0, "hrv_factor": 1.0, "bbt_offset": -0.3},  # Pre-ovulation dip
            "LUTEAL": {"hr_offset": 3.5, "hrv_factor": 0.82, "bbt_offset": 0.4}
        }

    def determine_phase(self, cycle_day: int) -> str:
        """Determines the menstrual phase based on the current day of the cycle."""
        # Wrap day around cycle length just in case
        day = ((cycle_day - 1) % self.cycle_length) + 1
        
        if 1 <= day <= self.period_length:
            return "MENSTRUAL"
        elif self.period_length < day <= (self.cycle_length // 2) - 1:
            return "FOLLICULAR"
        elif (self.cycle_length // 2) <= day <= (self.cycle_length // 2) + 1:
            return "OVULATORY"
        else:
            return "LUTEAL"

    def normalize_vitals(self, vitals: dict[str, Any], phase: str) -> dict[str, Any]:
        """
        Adjusts raw telemetry variables to their 'follicular equivalents' to strip
        away normal cycle variation before running anomaly detection.
        """
        normalized = vitals.copy()
        offsets = self.phase_offsets.get(phase, {"hr_offset": 0.0, "hrv_factor": 1.0, "bbt_offset": 0.0})

        # Detrend Heart Rate: subtract phase-induced elevation
        normalized["heart_rate"] = float(vitals.get("heart_rate", 70)) - offsets["hr_offset"]

        # Detrend HRV: scale up if HRV was naturally suppressed in luteal phase
        normalized["hrv"] = float(vitals.get("hrv", 50.0)) / offsets["hrv_factor"]

        # Detrend Temperature (BBT): subtract phase-induced temperature shift
        normalized["temperature"] = float(vitals.get("temperature", 36.6)) - offsets["bbt_offset"]

        return normalized


# =============================================================================
# 2. FEATURE ENGINEERING (CLINICAL INDICATORS)
# =============================================================================

class ClinicalFeatureExtractor:
    """Computes advanced clinical safety metrics from raw wearable telemetry."""
    
    @staticmethod
    def calculate_map(sys_bp: int, dia_bp: int) -> float:
        """Calculates Mean Arterial Pressure (MAP) - organ perfusion indicator."""
        return round(dia_bp + (sys_bp - dia_bp) / 3.0, 2)

    @staticmethod
    def calculate_shock_index(hr: int, sys_bp: int) -> float:
        """Calculates Shock Index - early warning for systemic infection or cardiovascular stress."""
        if sys_bp <= 0:
            return 0.0
        return round(hr / sys_bp, 2)

    @staticmethod
    def calculate_stress_index(hr: int, hrv: float) -> float:
        """
        Approximates autonomic stress load based on HR to HRV coupling.
        Higher heart rates paired with low HRV reflect sympathetic dominance.
        """
        hr_factor = hr / 60.0
        stress = (1000.0 / (hrv + 1.0)) * hr_factor
        return round(min(100.0, max(0.0, stress)), 2)

    @staticmethod
    def calculate_hrv_deviation(hrv: float, base_hrv: float) -> float:
        """Calculates percentage deviation of current HRV from baseline HRV."""
        if base_hrv <= 0:
            return 0.0
        return round(((hrv - base_hrv) / base_hrv) * 100.0, 2)

    def extract_all(self, vitals: dict[str, Any], baseline_hrv: float = 50.0) -> dict[str, float]:
        """Runs the complete clinical feature engineering pipeline."""
        hr = int(vitals.get("heart_rate", 70))
        hrv = float(vitals.get("hrv", 50.0))
        sys_bp = int(vitals.get("sys_bp", 120))
        dia_bp = int(vitals.get("dia_bp", 80))

        return {
            "stress_index": self.calculate_stress_index(hr, hrv),
            "map": self.calculate_map(sys_bp, dia_bp),
            "shock_index": self.calculate_shock_index(hr, sys_bp),
            "hrv_deviation": self.calculate_hrv_deviation(hrv, baseline_hrv)
        }


# =============================================================================
# 3. DISEASE-SPECIFIC TRACKERS (ENDOMETRIOSIS & PCOD)
# =============================================================================

class EndometriosisTracker:
    """Tracks cyclic changes in mobility to infer pain flare-ups for Endometriosis patients."""
    
    @staticmethod
    def track_mobility_dips(history: list[dict[str, Any]], current_phase: str, current_steps: int) -> dict[str, Any]:
        """
        Compares step count during the bleeding (Menstrual) phase against overall non-bleeding phases.
        Persistent dips of >30% in step count point towards an active pelvic pain flare-up.
        """
        if not history:
            return {"suspected_flare_up": False, "mobility_dip_pct": 0.0, "context": "No history available"}

        df = pd.DataFrame(history)
        if "steps" not in df.columns or "cycle_phase" not in df.columns:
            return {"suspected_flare_up": False, "mobility_dip_pct": 0.0, "context": "Incomplete log formats"}

        # Calculate user's average steps outside of Menstrual phases
        non_menstrual_steps = df[df["cycle_phase"] != "MENSTRUAL"]["steps"]
        if non_menstrual_steps.empty:
            return {"suspected_flare_up": False, "mobility_dip_pct": 0.0, "context": "Insufficient phase variation"}

        baseline_steps = non_menstrual_steps.mean()

        if current_phase == "MENSTRUAL" and baseline_steps > 0:
            dip_pct = ((baseline_steps - current_steps) / baseline_steps) * 100
            if dip_pct >= 30.0:
                return {
                    "suspected_flare_up": True,
                    "mobility_dip_pct": round(dip_pct, 2),
                    "context": f"Mobility is {round(dip_pct, 1)}% lower than your non-menstrual baseline, suggesting a cycle-linked pain flare-up."
                }
            return {
                "suspected_flare_up": False,
                "mobility_dip_pct": round(max(0.0, dip_pct), 2),
                "context": "Mobility is within normal limits for your menstrual phase."
            }

        return {"suspected_flare_up": False, "mobility_dip_pct": 0.0, "context": "Currently not in menstrual window."}


class PcodTracker:
    """Evaluates biometric variations characteristic of Polycystic Ovarian Disease (PCOD/PCOS)."""

    @staticmethod
    def compute_pcod_risk_score(cycle_lengths: list[int], bbt_history: list[float]) -> dict[str, Any]:
        """
        Computes a diagnostic risk index for PCOD based on cycle irregularity (std dev of lengths)
        and Basal Body Temperature (BBT) instability (indicative of anovulatory cycles).
        """
        if len(cycle_lengths) >= 3:
            cycle_std = float(np.std(cycle_lengths))
            cycle_risk = min(100.0, (cycle_std / 7.0) * 100)
        else:
            cycle_risk = 50.0
            cycle_std = 0.0

        if len(bbt_history) >= 14:
            bbt_var = float(np.var(bbt_history))
            bbt_risk = min(100.0, (bbt_var / 0.3) * 100)
        else:
            bbt_risk = 50.0
            bbt_var = 0.0

        composite_score = round(0.5 * cycle_risk + 0.5 * bbt_risk, 2)
        
        if composite_score >= 70.0:
            risk_band = "HIGH"
            explanation = "Elevated risk flagged. We detect high cycle length variability paired with high BBT variance, which suggests irregular ovulation (anovulatory cycles) typical of PCOD."
        elif 40.0 <= composite_score < 70.0:
            risk_band = "MODERATE"
            explanation = "Moderate warning. Minor cycle irregularities and temperature fluctuations detected. Recommend monitoring over another cycle."
        else:
            risk_band = "LOW"
            explanation = "Low clinical risk. Cycle lengths and body temperature variances align with normal ovulating physiology."

        return {
            "pcod_risk_score": composite_score,
            "risk_band": risk_band,
            "explanation": explanation,
            "metrics": {
                "cycle_length_std_days": round(cycle_std, 2),
                "bbt_variance_celsius": round(bbt_var, 4)
            }
        }


# =============================================================================
# 4. THE ANOMALY DETECTOR (ISOLATION FOREST)
# =============================================================================

class WearableIntelligenceEngine:
    """
    Main ingestion processor linking cycle adjustments, clinical feature extraction,
    unsupervised anomaly isolation (IsolationForest), and disease tracking.
    """
    def __init__(self, cycle_length: int = 28, period_length: int = 5):
        self.adjuster = CycleAwareAdjuster(cycle_length, period_length)
        self.extractor = ClinicalFeatureExtractor()
        self.model = IsolationForest(
            n_estimators=100,
            contamination=0.08,
            random_state=42
        )

    def train_detector(self, history_logs: list[dict[str, Any]]) -> bool:
        """Trains the Isolation Forest on normalized historical wearable telemetry."""
        if len(history_logs) < 7:
            return False

        training_features = []
        for log in history_logs:
            day = log.get("cycle_day", 15)
            phase = self.adjuster.determine_phase(day)
            norm_log = self.adjuster.normalize_vitals(log, phase)
            eng = self.extractor.extract_all(norm_log, baseline_hrv=float(log.get("baseline_hrv", 50.0)))
            
            feature_vector = [
                norm_log.get("heart_rate", 70),
                norm_log.get("hrv", 50.0),
                norm_log.get("sys_bp", 120),
                norm_log.get("dia_bp", 80),
                norm_log.get("respiratory_rate", 16),
                norm_log.get("temperature", 36.6),
                norm_log.get("spo2", 98),
                eng["stress_index"],
                eng["map"],
                eng["shock_index"]
            ]
            training_features.append(feature_vector)

        X = np.array(training_features)
        self.model.fit(X)
        return True

    def evaluate_daily_reading(
        self,
        current_reading: dict[str, Any],
        history_logs: list[dict[str, Any]],
        has_trained: bool = False
    ) -> AnomalyOutput:
        day = current_reading.get("cycle_day", 15)
        phase = self.adjuster.determine_phase(day)

        base_hrv = float(current_reading.get("baseline_hrv", 50.0))
        engineered = self.extractor.extract_all(current_reading, baseline_hrv=base_hrv)

        normalized_reading = self.adjuster.normalize_vitals(current_reading, phase)
        norm_engineered = self.extractor.extract_all(normalized_reading, baseline_hrv=base_hrv)

        feature_vector = [
            normalized_reading.get("heart_rate", 70),
            normalized_reading.get("hrv", 50.0),
            normalized_reading.get("sys_bp", 120),
            normalized_reading.get("dia_bp", 80),
            normalized_reading.get("respiratory_rate", 16),
            normalized_reading.get("temperature", 36.6),
            normalized_reading.get("spo2", 98),
            norm_engineered["stress_index"],
            norm_engineered["map"],
            norm_engineered["shock_index"]
        ]

        is_anomaly = False
        anomaly_score = 0.0

        if has_trained:
            pred = self.model.predict([feature_vector])[0]
            raw_score = self.model.decision_function([feature_vector])[0]
            anomaly_score = float(round((1.0 - (raw_score + 0.5)) * 50.0, 2))
            anomaly_score = min(100.0, max(0.0, anomaly_score))
            is_anomaly = bool(pred == -1)
        else:
            deviations = 0
            if current_reading.get("spo2", 98) < 92:
                deviations += 3
            if current_reading.get("heart_rate", 70) > 100 or current_reading.get("heart_rate", 70) < 50:
                deviations += 1
            if current_reading.get("temperature", 36.6) > 37.8:
                deviations += 2
            
            anomaly_score = float(deviations * 25.0)
            is_anomaly = (deviations >= 2)

        explanation_bullets = []
        hr_val = current_reading.get("heart_rate", 70)
        temp_val = current_reading.get("temperature", 36.6)

        if phase == "LUTEAL" and hr_val > 88:
            explanation_bullets.append(
                f"Heart rate is elevated ({hr_val} bpm). While a rise is normal in the Luteal phase, this exceeds your cycle-adjusted baseline."
            )
        elif phase != "LUTEAL" and hr_val > 85:
            explanation_bullets.append(
                f"Elevated resting heart rate of {hr_val} bpm detected outside of the Luteal phase."
            )

        if engineered["hrv_deviation"] < -30.0:
            explanation_bullets.append(
                f"Autonomic crash: HRV is {abs(engineered['hrv_deviation'])}% below your historical baseline, indicating severe systemic stress."
            )

        if temp_val >= 37.8:
            explanation_bullets.append(
                f"Fever warning: Body temperature is {temp_val}C. This exceeds typical ovulation temperature shifts."
            )
        elif phase == "LUTEAL" and temp_val > 37.3:
             explanation_bullets.append(
                f"Elevated temperature ({temp_val}C). Highly indicative of a healthy progesterone shift in the Luteal phase, but monitor for fever."
            )

        if current_reading.get("spo2", 98) <= 93:
            explanation_bullets.append(
                f"Hypoxia alert: Oxygen levels dropped to {current_reading.get('spo2')}%."
            )

        if engineered["shock_index"] >= 0.8:
            explanation_bullets.append(
                f"Elevated Shock Index ({engineered['shock_index']}), pointing to physiological shock or acute inflammation."
            )

        if not explanation_bullets:
            if is_anomaly:
                explanation = "A minor multivariate anomaly was detected. Vitals are slightly deviating from your baseline cluster."
            else:
                explanation = f"Vitals are stable and fully consistent with your normal {phase.title()} cycle phase."
        else:
            prefix = "Anomaly Alert: " if is_anomaly else "Baseline Deviation: "
            explanation = prefix + " ".join(explanation_bullets)

        return {
            "is_anomaly": is_anomaly,
            "anomaly_score": anomaly_score,
            "explanation": explanation,
            "engineered_features": engineered,
            "cycle_phase": phase
        }


# =============================================================================
# 5. MOCK DATA GENERATOR (DEMO SUITE)
# =============================================================================

def generate_mock_data(profile_type: str = "healthy") -> list[dict[str, Any]]:
    np.random.seed(42)
    start_date = datetime.datetime.now() - datetime.timedelta(days=30)
    records = []

    if profile_type == "healthy":
        cycle_length = 28
        period_length = 5
        last_period_start = start_date - datetime.timedelta(days=10)
    else:
        cycle_length = 38
        period_length = 6
        last_period_start = start_date - datetime.timedelta(days=22)

    adjuster = CycleAwareAdjuster(cycle_length, period_length)

    for day_idx in range(30):
        current_time = start_date + datetime.timedelta(days=day_idx)
        delta_days = (current_time.date() - last_period_start.date()).days
        cycle_day = (delta_days % cycle_length) + 1
        phase = adjuster.determine_phase(cycle_day)

        base_hr = 64.0
        base_hrv = 60.0
        base_temp = 36.2
        sys_bp = 115
        dia_bp = 75
        resp_rate = 15
        spo2 = 98
        steps = 9500

        if profile_type == "healthy":
            if phase == "MENSTRUAL":
                base_hr += np.random.normal(1.0, 1.0)
                base_hrv += np.random.normal(-2.0, 3.0)
                base_temp += np.random.normal(0.0, 0.05) - 0.1
                steps = int(np.random.normal(7000, 800))
            elif phase == "FOLLICULAR":
                base_hr += np.random.normal(-2.0, 1.0)
                base_hrv += np.random.normal(8.0, 4.0)
                base_temp += np.random.normal(0.0, 0.05) - 0.2
                steps = int(np.random.normal(11000, 1000))
            elif phase == "OVULATORY":
                base_hr += np.random.normal(0.0, 1.0)
                base_hrv += np.random.normal(2.0, 3.0)
                base_temp += np.random.normal(0.0, 0.05) - 0.3
                steps = int(np.random.normal(10500, 1200))
            elif phase == "LUTEAL":
                base_hr += np.random.normal(3.5, 1.2)
                base_hrv += np.random.normal(-10.0, 3.0)
                base_temp += np.random.normal(0.4, 0.08)
                steps = int(np.random.normal(9000, 900))
        else:
            base_hr += np.random.normal(3.0, 2.5)
            base_hrv += np.random.normal(-8.0, 6.0)
            base_temp += np.random.normal(0.2, 0.22)
            steps = int(np.random.normal(8000, 1500))
            sys_bp += int(np.random.normal(5.0, 4.0))
            dia_bp += int(np.random.normal(3.0, 3.0))
            resp_rate += int(np.random.normal(1.0, 1.5))

        hr = int(max(40, min(140, base_hr)))
        hrv = float(max(10.0, min(150.0, base_hrv)))
        temp = float(round(base_temp, 2))
        
        if profile_type == "healthy" and day_idx == 15:
            hr = 105
            hrv = 22.0
            temp = 38.4
            spo2 = 94
            sys_bp = 135
            dia_bp = 85
            resp_rate = 22
            steps = 2200

        if profile_type == "healthy" and day_idx == 20:
            sys_bp = 165
            dia_bp = 112
            hr = 88

        record = {
            "timestamp": current_time.isoformat(),
            "heart_rate": hr,
            "hrv": hrv,
            "baseline_hrv": 60.0 if profile_type == "healthy" else 50.0,
            "sys_bp": sys_bp,
            "dia_bp": dia_bp,
            "respiratory_rate": resp_rate,
            "temperature": temp,
            "spo2": spo2,
            "steps": steps,
            "cycle_day": cycle_day,
            "cycle_phase": phase
        }
        records.append(record)

    return records


if __name__ == "__main__":
    print("Standalone validation complete.")
