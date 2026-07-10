# backend/test_diet_planner.py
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
from backend.core.diet_planner import generate_diet_plan

class TestDietPlanner(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.test_user_id = "test_mother_diet_123"
        # Seed test user profile directly in DB
        profile = {
            "user_id": self.test_user_id,
            "password": "testpassword123",
            "name": "Aradhana Sharma",
            "age": 29,
            "sex": "Female",
            "gyno_contact": "Dr. Sen",
            "alternative_number": "555-9876",
            "weight": 62.5,
            "height": 162.0
        }
        auth_db.register_user(profile)

    def test_diet_plan_generation(self):
        # 1. Verify general Indian cuisine plan generation for the user
        response = self.client.post("/api/diet-plan", json={"user_id": self.test_user_id})
        self.assertEqual(response.status_code, 200)
        
        payload = response.json()
        self.assertEqual(payload["user_id"], self.test_user_id)
        self.assertIn("plan", payload)
        self.assertIn("timestamp", payload)
        self.assertIn("history", payload)
        
        plan_text = payload["plan"]
        
        # Verify required medical disclaimer exists in response
        self.assertIn(
            "This is general nutrition guidance, not a personalized medical or dietetic prescription. Please confirm any dietary changes with your OB-GYN or a registered dietitian.",
            plan_text
        )
        
        # Verify Indian cuisine items are mentioned (e.g., Dal, Roti, Khichdi, Paneer, Idli, Rava)
        plan_lower = plan_text.lower()
        indian_cuisine_indicators = ["dal", "roti", "khichdi", "paneer", "idli", "curd", "chapatis", "sabji"]
        has_indian_cuisine = any(indicator in plan_lower for indicator in indian_cuisine_indicators)
        self.assertTrue(has_indian_cuisine, "LLM plan should focus on Indian maternal dietary guidance.")

        # 2. Verify 3 weeks history constraint works
        # Trigger multiple generations
        self.client.post("/api/diet-plan", json={"user_id": self.test_user_id})
        self.client.post("/api/diet-plan", json={"user_id": self.test_user_id})
        final_resp = self.client.post("/api/diet-plan", json={"user_id": self.test_user_id})
        
        final_payload = final_resp.json()
        history_list = final_payload["history"]
        
        # Cap must keep only latest 3 plans
        self.assertLessEqual(len(history_list), 3)

if __name__ == "__main__":
    unittest.main()
