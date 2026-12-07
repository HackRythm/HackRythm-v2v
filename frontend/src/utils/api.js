// frontend/src/utils/api.js
//
// Centralized network layer for the HeraLink workspace. Every component
// that talks to the live FastAPI backend goes through these helpers so the
// base URL, error handling, and request shape only live in one place.

export const API_BASE = (
  import.meta.env.VITE_API_BASE ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/$/, "");


// Added so localtunnel passes programmatic requests through without showing
// its HTML security warning page, which breaks JSON parsing on the frontend.
const TUNNEL_HEADERS = {
  "Content-Type": "application/json",
  "bypass-tunnel-reminder": "true",
  "X-Tunnel-Skip-AntiPhishing-Page": "true",
};

async function postJSON(path, body) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: TUNNEL_HEADERS,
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

// ── Endpoint helpers ──────────────────────────────────────────────────────────

/** POST maternal biometric telemetry for triage + LLM narrative */
export function postTelemetry(vitalsReading) {
  return postJSON("/analyze-vitals", vitalsReading);
}

/** POST fetal kick count + history for activity evaluation */
export function postFetalCheck(currentCount, historyLog) {
  return postJSON("/fetal-check", {
    current_count: currentCount,
    history_log: historyLog,
  });
}

/** POST drug name for Groq LLM lactation safety lookup */
export function postMilkMapQuery(query, userId) {
  return postJSON("/milkmap-query", { query, user_id: userId });
}

/** POST EndoLens triage score for LLM clinical narrative interpretation */
export function postEndoLensInterpret({ score, maxScore, percentage, riskBand, cyclicalBowelHits, userId }) {
  return postJSON("/endolens-interpret", {
    score,
    max_score: maxScore,
    percentage,
    risk_band: riskBand,
    cyclical_bowel_hits: cyclicalBowelHits,
    user_id: userId,
  });
}

/** POST sign up new user */
export function registerUser(registerData) {
  return postJSON("/api/auth/register", registerData);
}

/** POST login credentials */
export function loginUser(loginData) {
  return postJSON("/api/auth/login", loginData);
}

/** POST hybrid chatbot query combining fit telemetry and RAG lookup */
export function postHybridChat(chatData) {
  return postJSON("/api/hybrid/chat", chatData);
}

/** POST diet planner request context */
export function postDietPlan(userId) {
  return postJSON("/api/diet-plan", { user_id: userId });
}

/** POST health companion chat message */
export function postCompanionChat(userId, query) {
  return postJSON("/api/companion/chat", { user_id: userId, query });
}

/** POST health companion profile updates */
export function updateCompanionProfile(profileData) {
  return postJSON("/api/companion/profile", profileData);
}

/** GET health companion profile metadata */
export function getCompanionProfile(userId) {
  return fetch(`${API_BASE}/api/companion/profile?user_id=${encodeURIComponent(userId)}`, { headers: TUNNEL_HEADERS })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch companion profile");
      return res.json();
    });
}

/** POST a new menstrual cycle log entry */
export function postCycleLog(payload) {
  return postJSON("/api/cycle/log", payload);
}

/** GET full menstrual cycle history for a user */
export function getCycleHistory(userId) {
  return fetch(`${API_BASE}/api/cycle/history?user_id=${encodeURIComponent(userId)}`, { headers: TUNNEL_HEADERS })
    .then((res) => {
      if (!res.ok) throw new Error("Failed to fetch cycle history");
      return res.json();
    });
}

/** POST to trigger full AI menstrual cycle prediction */
export function postCyclePredict(userId) {
  return postJSON("/api/cycle/predict", { user_id: userId });
}
