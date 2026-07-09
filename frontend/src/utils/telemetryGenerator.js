// frontend/src/utils/telemetryGenerator.js
//
// MaternaWatch client-side telemetry simulator.
// Produces synthetic smartwatch-style vital sign readings so the
// live FastAPI backend can be exercised without real hardware.

function pad(n) {
  return n.toString().padStart(2, "0");
}

function formatTimestamp(date) {
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function randomInt(min, max) {
  return Math.floor(randomBetween(min, max + 1));
}

// Baseline healthy pregnancy vitals (approximate clinical reference ranges)
const LOW_RISK_RANGES = {
  sys_bp: [105, 120],
  dia_bp: [65, 78],
  heart_rate: [70, 92],
  spo2: [97, 100],
  respiratory_rate: [14, 18],
  temperature: [36.4, 37.2],
  blood_glucose: [80, 110],
  current_hrv: [65, 85],
};

// Anomalous ranges used to stress-test the backend's alerting pipeline.
// These intentionally simulate severe hypertensive and hyperthermic events.
const HIGH_RISK_RANGES = {
  sys_bp: [150, 185],
  dia_bp: [95, 120],
  heart_rate: [110, 145],
  spo2: [86, 93],
  respiratory_rate: [22, 30],
  temperature: [38.6, 40.1],
  blood_glucose: [140, 210],
  current_hrv: [30, 48],
};

const MaternalTelemetrySimulator = {
  /**
   * Generate a single synthetic vital reading.
   * @param {"low"|"high"} riskLevel
   * @returns {object} vitals reading
   */
  generateReading(riskLevel = "low") {
    const ranges = riskLevel === "high" ? HIGH_RISK_RANGES : LOW_RISK_RANGES;

    const reading = {
      timestamp: formatTimestamp(new Date()),
      sys_bp: randomInt(...ranges.sys_bp),
      dia_bp: randomInt(...ranges.dia_bp),
      heart_rate: randomInt(...ranges.heart_rate),
      spo2: randomInt(...ranges.spo2),
      respiratory_rate: randomInt(...ranges.respiratory_rate),
      temperature: Number(randomBetween(...ranges.temperature).toFixed(1)),
      blood_glucose: randomInt(...ranges.blood_glucose),
      baseline_hrv: 75,
      current_hrv: randomInt(...ranges.current_hrv),
    };

    return reading;
  },
};

export default MaternalTelemetrySimulator;
export { MaternalTelemetrySimulator };
