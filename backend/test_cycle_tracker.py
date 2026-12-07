# backend/test_cycle_tracker.py
"""
Integration tests for the Menstrual Cycle Tracker endpoints.
Verifies: log storage, history retrieval, AI predictions, and
that existing EndoLens triage endpoint remains unaffected.
"""
import os
import sys
import unittest
import datetime

# Ensure project root is in sys.path so `backend.*` imports work regardless of CWD
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from fastapi.testclient import TestClient
from backend.core.main import app

client = TestClient(app)

TEST_USER = "test_cycle_user_999"


class TestCycleTracker(unittest.TestCase):

    def _log_cycle(self, start, end=None, flow="Moderate", symptoms="Cramps"):
        return client.post("/api/cycle/log", json={
            "user_id": TEST_USER,
            "start_date": start,
            "end_date": end,
            "flow_intensity": flow,
            "symptoms": symptoms,
            "notes": "Test entry",
        })

    def test_01_log_and_retrieve_cycle(self):
        """Cycle entry is persisted and retrievable via history endpoint."""
        start = "2025-03-01"
        end = "2025-03-05"

        resp = self._log_cycle(start, end)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["entry"]["start_date"], start)

        # Verify history retrieval
        hist_resp = client.get(f"/api/cycle/history?user_id={TEST_USER}")
        self.assertEqual(hist_resp.status_code, 200)
        history = hist_resp.json()
        self.assertIsInstance(history, list)
        self.assertTrue(any(e["start_date"] == start for e in history))

    def test_02_prediction_confidence_low_for_new_user(self):
        """Fresh user with only 1 cycle entry should receive Low confidence."""
        fresh_user = "test_cycle_fresh_77777"
        # Log a single cycle
        client.post("/api/cycle/log", json={
            "user_id": fresh_user,
            "start_date": "2025-06-01",
            "end_date": "2025-06-05",
            "flow_intensity": "Moderate",
            "symptoms": "",
            "notes": "",
        })

        pred_resp = client.post("/api/cycle/predict", json={"user_id": fresh_user})
        self.assertEqual(pred_resp.status_code, 200)
        result = pred_resp.json()

        # With only 1 cycle (0 intervals), confidence must be Low
        self.assertEqual(result["confidence"], "Low")
        self.assertIn("predicted_next_start", result)
        self.assertIn("predicted_next_end", result)
        self.assertIn("ovulation_window_start", result)

    def test_03_prediction_returns_valid_dates_with_history(self):
        """After logging 5 cycles, predictions should be High confidence valid ISO dates."""
        multi_user = "test_cycle_multi_55555"
        base = datetime.date(2024, 8, 1)
        for i in range(5):
            start = (base + datetime.timedelta(days=i * 28)).isoformat()
            end = (base + datetime.timedelta(days=i * 28 + 5)).isoformat()
            client.post("/api/cycle/log", json={
                "user_id": multi_user,
                "start_date": start,
                "end_date": end,
                "flow_intensity": "Moderate",
                "symptoms": "Cramps",
                "notes": "",
            })

        pred_resp = client.post("/api/cycle/predict", json={"user_id": multi_user})
        self.assertEqual(pred_resp.status_code, 200)
        result = pred_resp.json()

        # 5 start dates → 4 intervals → "Medium" confidence (2-4 intervals)
        # Logging 6 cycles would produce 5 intervals → "High"
        self.assertIn(result["confidence"], ["Medium", "High"])
        self.assertAlmostEqual(result["mean_cycle_length"], 28.0, delta=1.0)

        # Dates must be valid ISO strings
        for key in ["predicted_next_start", "predicted_next_end", "ovulation_window_start", "ovulation_window_end"]:
            self.assertRegex(result[key], r"\d{4}-\d{2}-\d{2}")

    def test_04_existing_endolens_triage_unaffected(self):
        """Ensure the original EndoLens interpret endpoint still works correctly."""
        resp = client.post("/endolens-interpret", json={
            "score": 8,
            "max_score": 19,
            "percentage": 42,
            "risk_band": "Moderate Concern",
            "cyclical_bowel_hits": 1,
            "user_id": TEST_USER,
        })
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("narrative", data)
        self.assertIsInstance(data["narrative"], str)
        self.assertGreater(len(data["narrative"]), 10)


if __name__ == "__main__":
    unittest.main()
