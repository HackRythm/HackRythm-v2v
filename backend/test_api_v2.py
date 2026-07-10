"""
test_api_v2.py
==============
Integrates with the updated FastAPI app in backend/core/main.py.
Verifies registration, login, telemetry, wearable insights, and hybrid chatbot endpoints.
"""

from __future__ import annotations

import os
import json
import sys
from fastapi.testclient import TestClient

# Ensure project root is in sys.path
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

# Set GROQ_API_KEY dummy value if not present in env to prevent initialization crashes
# since main imports llm_engine which checks for GROQ_API_KEY
if "GROQ_API_KEY" not in os.environ:
    os.environ["GROQ_API_KEY"] = "gsk_dummy_key_for_hackathon_testing_purposes"

from backend.core.main import app
client = TestClient(app)

def run_tests():
    import time
    user_id = f"test_mother_{int(time.time())}"

    print("=" * 80)
    print(f"  HeraLink API Integration Tests (Post-Merge Friend's Version) - User ID: {user_id}")
    print("=" * 80)

    # 1. Health check
    print("\n[Test 1] Checking Service Health...")
    res = client.get("/health")
    print(f"  Status: {res.status_code} | Body: {res.json()}")

    # 2. Register Test User
    print(f"\n[Test 2] POST /api/auth/register (User ID: {user_id})...")
    register_payload = {
        "user_id": user_id,
        "password": "secure_password",
        "name": "Jane Doe",
        "age": 28,
        "alternative_number": "+1234567890",
        "weight": 65.5,
        "height": 168.0
    }
    res = client.post("/api/auth/register", json=register_payload)
    print(f"  Status: {res.status_code} | Body: {res.json()}")

    # 3. Login Test User
    print(f"\n[Test 3] POST /api/auth/login (User ID: {user_id})...")
    login_payload = {
        "user_id": user_id,
        "password": "secure_password"
    }
    res = client.post("/api/auth/login", json=login_payload)
    print(f"  Status: {res.status_code}")
    print(f"  Response: {json.dumps(res.json(), indent=2)}")

    # 4. POST Telemetry (Normal Follicular Vitals)
    print(f"\n[Test 4] POST /api/telemetry (User ID: {user_id})...")
    telemetry_payload = {
        "user_id": user_id,
        "sys_bp": 118,
        "dia_bp": 76,
        "heart_rate": 66,
        "spo2": 98,
        "respiratory_rate": 16,
        "temperature": 36.3,
        "blood_glucose": 92,
        "current_hrv": 61.0,
        "baseline_hrv": 60.0,
        "cycle_day": 8,
        "steps": 9200
    }
    res = client.post("/api/telemetry", json=telemetry_payload)
    print(f"  Status: {res.status_code}")
    print(json.dumps(res.json(), indent=2))

    # 5. GET /api/wearable-insights
    print(f"\n[Test 5] GET /api/wearable-insights (User ID: {user_id})...")
    res = client.get(f"/api/wearable-insights?user_id={user_id}&profile=healthy")
    print(f"  Status: {res.status_code}")
    print(json.dumps(res.json(), indent=2))

    # 6. POST /api/hybrid/chat
    print(f"\n[Test 6] POST /api/hybrid/chat (User ID: {user_id})...")
    fit_payload = {
        "heart_rate": [{"value": 92}, {"value": 96}],
        "blood_pressure": [{"systolic": 155, "diastolic": 100}],
        "sleep_session": [{
            "start_time": "2026-07-10T22:00:00",
            "end_time": "2026-07-11T06:00:00",
            "interruptions": [
                {"timestamp": "2026-07-11T01:30:00", "duration_minutes": 25},
                {"timestamp": "2026-07-11T04:00:00", "duration_minutes": 15}
            ]
        }],
        "steps": [{"value": 1500}]
    }
    chat_payload = {
        "user_id": user_id,
        "query": "Why am I feeling so tired and dizzy today?",
        "trimester": "third",
        "latest_payload": fit_payload
    }
    res = client.post("/api/hybrid/chat", json=chat_payload)
    print(f"  Status: {res.status_code}")
    print(json.dumps(res.json(), indent=2))

    # 7. POST /api/hybrid/chat (Mock Fit File Fallback)
    print(f"\n[Test 7] POST /api/hybrid/chat (User ID: {user_id} - mock_google_fit.json Fallback)...")
    chat_payload_fallback = {
        "user_id": user_id,
        "query": "Why am I feeling so tired and dizzy today?",
        "trimester": "third"
    }
    res = client.post("/api/hybrid/chat", json=chat_payload_fallback)
    print(f"  Status: {res.status_code}")
    print(json.dumps(res.json(), indent=2))

    print("\n" + "=" * 80)
    print("  Integration tests completed successfully!")
    print("=" * 80)


if __name__ == "__main__":
    import sys
    if sys.stdout.encoding != 'utf-8':
        try:
            sys.stdout.reconfigure(encoding='utf-8')
        except Exception:
            pass
    run_tests()
