/**
 * telemetryGenerator.js
 *
 * Frontend-side equivalent of the requested `MaternalTelemetrySimulator`
 * Python class. It stands in for a real smartwatch feed until the wearable
 * integration lands, so the dashboard (and judges) can exercise every chart
 * and alert path on demand.
 *
 * Fields returned by generateReading() intentionally mirror the backend
 * data contract: timestamp, sysBp, diaBp, heartRate, spo2, respRate,
 * temperature, bloodGlucose.
 */

// Single source of truth for "what counts as critical" — imported by the
// dashboard so the simulator and the alert banners never drift apart.
export const CRITICAL_THRESHOLDS = {
  sysBp: 160,       // >= flags severe preeclampsia-range hypertension
  diaBp: 110,        // >= flags severe hypertension
  heartRate: 120,    // >= flags tachycardia (sepsis/anomaly range)
  spo2: 92,          // <= flags hypoxia
  respRate: 24,       // >= flags tachypnea
  temperature: 38.0,  // >= flags fever (sepsis screening threshold)
  bloodGlucose: 180,  // >= flags hyperglycemia
};

function randomInRange(min, max, decimals = 0) {
  const value = Math.random() * (max - min) + min;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export class MaternalTelemetrySimulator {
  /**
   * @param {"low"|"high"} riskLevel - "low" produces readings inside normal
   *   maternal vital bounds; "high" injects critical anomalies (modeling a
   *   preeclampsia / sepsis-pattern event) so the dashboard's alert banners
   *   can be demoed reliably.
   * @returns {object} a single telemetry reading
   */
  generateReading(riskLevel = "low") {
    const isHigh = riskLevel === "high";

    const reading = {
      timestamp: new Date().toISOString(),
      riskLevel,
      sysBp: isHigh ? randomInRange(160, 190) : randomInRange(95, 115),
      diaBp: isHigh ? randomInRange(100, 120) : randomInRange(60, 78),
      heartRate: isHigh ? randomInRange(120, 145) : randomInRange(68, 95),
      spo2: isHigh ? randomInRange(85, 92) : randomInRange(96, 100),
      respRate: isHigh ? randomInRange(24, 34) : randomInRange(12, 20),
      temperature: isHigh ? randomInRange(38.0, 40.1, 1) : randomInRange(36.1, 37.2, 1),
      bloodGlucose: isHigh ? randomInRange(180, 260) : randomInRange(70, 99),
    };

    return reading;
  }

  /**
   * Compares a reading against CRITICAL_THRESHOLDS and returns a list of
   * human-readable alert strings — empty array means all vitals are
   * within normal maternal bounds.
   */
  static evaluateAlerts(reading) {
    const alerts = [];
    if (reading.sysBp >= CRITICAL_THRESHOLDS.sysBp || reading.diaBp >= CRITICAL_THRESHOLDS.diaBp) {
      alerts.push(`Severe hypertension: ${reading.sysBp}/${reading.diaBp} mmHg — possible preeclampsia pattern.`);
    }
    if (reading.heartRate >= CRITICAL_THRESHOLDS.heartRate) {
      alerts.push(`Tachycardia: heart rate ${reading.heartRate} bpm.`);
    }
    if (reading.spo2 <= CRITICAL_THRESHOLDS.spo2) {
      alerts.push(`Low oxygen saturation: SpO₂ ${reading.spo2}%.`);
    }
    if (reading.respRate >= CRITICAL_THRESHOLDS.respRate) {
      alerts.push(`Tachypnea: respiratory rate ${reading.respRate} breaths/min.`);
    }
    if (reading.temperature >= CRITICAL_THRESHOLDS.temperature) {
      alerts.push(`Fever: ${reading.temperature}°C — sepsis screening threshold crossed.`);
    }
    if (reading.bloodGlucose >= CRITICAL_THRESHOLDS.bloodGlucose) {
      alerts.push(`Hyperglycemia: blood glucose ${reading.bloodGlucose} mg/dL.`);
    }
    return alerts;
  }
}
