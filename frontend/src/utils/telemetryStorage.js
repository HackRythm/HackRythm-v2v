// frontend/src/utils/telemetryStorage.js
//
// Client-side local storage persistence manager for maternal biometric telemetry.
// Allows offline reliability by keeping a rolling historical log of vital signs.

/**
 * Save a new vitals telemetry record to local storage.
 * @param {string} userId - Unique identifier of the logged-in user.
 * @param {object} vitalPayload - Vitals reading object.
 */
export const saveVitalRecord = (userId, vitalPayload) => {
  if (!userId) return;

  const storageKey = `telemetry_history_${userId}`;
  let history = [];

  try {
    const rawData = localStorage.getItem(storageKey);
    if (rawData) {
      history = JSON.parse(rawData);
    }
  } catch (e) {
    console.error("Failed to read telemetry history from localStorage:", e);
  }

  if (!Array.isArray(history)) {
    history = [];
  }

  // Ensure record is complete with necessary vital signs fields
  const record = {
    timestamp: vitalPayload.timestamp || new Date().toISOString(),
    sys_bp: vitalPayload.sys_bp ?? 120,
    dia_bp: vitalPayload.dia_bp ?? 80,
    heart_rate: vitalPayload.heart_rate ?? 70,
    spo2: vitalPayload.spo2 ?? 98,
    temperature: vitalPayload.temperature ?? 36.6,
    current_hrv: vitalPayload.current_hrv ?? 50,
  };

  history.push(record);

  // Mathematical Cap Constraint: Maintain a rolling window of 50 logs max
  if (history.length > 50) {
    history.shift();
  }

  try {
    localStorage.setItem(storageKey, JSON.stringify(history));
  } catch (e) {
    console.error("Failed to save telemetry history to localStorage:", e);
  }
};

/**
 * Retrieve the vitals telemetry history from local storage.
 * @param {string} userId - Unique identifier of the logged-in user.
 * @returns {Array<object>} List of vital readings.
 */
export const getVitalHistory = (userId) => {
  if (!userId) return [];

  const storageKey = `telemetry_history_${userId}`;
  try {
    const rawData = localStorage.getItem(storageKey);
    if (rawData) {
      const history = JSON.parse(rawData);
      if (Array.isArray(history)) {
        return history;
      }
    }
  } catch (e) {
    console.error("Failed to retrieve telemetry history from localStorage:", e);
  }
  return [];
};
