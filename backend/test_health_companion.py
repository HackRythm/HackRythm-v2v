# backend/test_health_companion.py
import sys
import os
import unittest

# Ensure parent directory is in sys.path
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if _SCRIPT_DIR not in sys.path:
    sys.path.insert(0, _SCRIPT_DIR)
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from fastapi.testclient import TestClient
from backend.core.main import app
from backend.core import auth_db
from backend.core.health_companion import process_health_companion_query

class TestHealthCompanion(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.test_user_id = "test_mother_companion_999"
        # Seed test user details
        profile = {
            "user_id": self.test_user_id,
            "password": "companionpassword",
            "name": "Meera Iyer",
            "age": 30,
            "sex": "Female",
            "gyno_contact": "Dr. Reddy",
            "alternative_number": "555-4321",
            "weight": 64.0,
            "height": 165.0,
            "pregnancy_status": "Pregnant",
            "pregnancy_trimester": "Second",
            "medical_history": "Mild asthma",
            "current_medications": "Prenatal vitamins",
            "allergies": "Sulfa drugs",
            "existing_health_conditions": "None",
            "food_preferences": "Vegetarian Indian"
        }
        # Clear if already exists to ensure fresh start
        if auth_db.user_exists(self.test_user_id):
            conn = auth_db.sqlite3.connect(auth_db.DB_PATH)
            c = conn.cursor()
            c.execute("DELETE FROM users WHERE user_id = ?", (self.test_user_id,))
            conn.commit()
            conn.close()
            
        auth_db.register_user(profile)

    def test_get_and_update_clinical_profile(self):
        # 1. Fetch profile parameters via GET endpoint
        response = self.client.get(f"/api/companion/profile?user_id={self.test_user_id}")
        self.assertEqual(response.status_code, 200)
        profile_data = response.json()
        self.assertEqual(profile_data["pregnancy_trimester"], "Second")
        self.assertEqual(profile_data["medical_history"], "Mild asthma")
        
        # 2. Update profile parameters via POST endpoint
        updates = {
            "user_id": self.test_user_id,
            "pregnancy_trimester": "Third",
            "medical_history": "Mild asthma and seasonal allergies"
        }
        update_resp = self.client.post("/api/companion/profile", json=updates)
        self.assertEqual(update_resp.status_code, 200)
        
        updated_data = update_resp.json()["profile"]
        self.assertEqual(updated_data["pregnancy_trimester"], "Third")
        self.assertEqual(updated_data["medical_history"], "Mild asthma and seasonal allergies")

    def test_companion_routine_chat_and_language(self):
        # Verify routine question response & automatic multilingual detection
        # Ask in Hindi
        hindi_query = "मुझे गर्भावस्था में किस तरह का भोजन करना चाहिए?"
        response = self.client.post("/api/companion/chat", json={
            "user_id": self.test_user_id,
            "query": hindi_query
        })
        self.assertEqual(response.status_code, 200)
        
        payload = response.json()
        self.assertIn("response", payload)
        self.assertEqual(payload["emergency_alert"], False)
        self.assertIn(payload["risk_level"], ["Low", "Moderate"])
        
        # The reply should be in Hindi or contain Hindi characters
        # Check for Hindi-indic characters range (Devanagari: \u0900-\u097F)
        has_hindi = any("\u0900" <= char <= "\u097F" for char in payload["response"])
        self.assertTrue(has_hindi, "AI Health Companion should respond in Hindi matching query language.")

    def test_companion_emergency_alert_triage(self):
        # Verify emergency symptoms trigger the locking alert banner
        emergency_query = "I am having severe sudden abdominal pain and heavy vaginal bleeding!"
        response = self.client.post("/api/companion/chat", json={
            "user_id": self.test_user_id,
            "query": emergency_query
        })
        self.assertEqual(response.status_code, 200)
        
        payload = response.json()
        self.assertTrue(payload["emergency_alert"], "Severe symptoms should trigger emergency alert.")
        self.assertEqual(payload["risk_level"], "High")
        self.assertIn(payload["specialist"], ["Emergency Room", "OB-GYN", "Emergency Care"])

if __name__ == "__main__":
    unittest.main()
