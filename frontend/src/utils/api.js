// frontend/src/utils/api.js
//
// Centralized network layer for the HeraLink workspace. Every component
// that talks to the live FastAPI backend goes through these helpers so the
// base URL, error handling, and request shape only live in one place.

const API_BASE = import.meta.env.VITE_API_BASE_URL !== undefined 
  ? import.meta.env.VITE_API_BASE_URL 
  : "http://127.0.0.1:8000";

async function getJSON(path) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`);
  } catch (networkErr) {
    throw new Error(
      `Could not reach backend at ${API_BASE}${path} (${networkErr.message})`
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const errPayload = await response.json();
      detail = errPayload?.detail ? ` — ${errPayload.detail}` : "";
    } catch {
      // response body wasn't JSON, ignore
    }
    throw new Error(`Server responded with status ${response.status}${detail}`);
  }

  return response.json();
}

async function postJSON(path, body) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    throw new Error(
      `Could not reach backend at ${API_BASE}${path} (${networkErr.message})`
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const errPayload = await response.json();
      detail = errPayload?.detail ? ` — ${errPayload.detail}` : "";
    } catch {
      // response body wasn't JSON, ignore
    }
    throw new Error(`Server responded with status ${response.status}${detail}`);
  }

  return response.json();
}

/**
 * Submit a single vitals reading for risk scoring.
 * @param {object} vitals - reading produced by telemetryGenerator.js
 * @returns {Promise<{risk_status: string, anomalies_detected?: string[]}>}
 */
export function postTelemetry(vitals) {
  return postJSON("/api/telemetry", vitals);
}

/**
 * Submit a 12-hour fetal kick count against the rolling history baseline.
 * @param {number} currentCount
 * @param {number[]} historyLog
 * @returns {Promise<{status: string, clinical_alert_flag?: string}>}
 */
export function postFetalCheck(currentCount, historyLog) {
  return postJSON("/api/fetal", {
    current_count: currentCount,
    history_log: historyLog,
  });
}

/**
 * Query the MilkMap retrieval-grounded medication safety index.
 * @param {string} query
 * @returns {Promise<{grounded_prompt_payload?: string, source_citations?: object}>}
 */
export function postMilkMapQuery(query) {
  return postJSON("/api/milkmap", { query });
}

/**
 * Retrieve time-stamped history logs of maternal vital signs telemetry.
 * @returns {Promise<Array<{timestamp: string, vitals: object, analysis: object}>>}
 */
export function getTelemetryLogs() {
  return getJSON("/api/logs");
}

export { API_BASE };