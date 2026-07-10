# backend/core/reset_db.py
import os
import glob
import sqlite3

_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
DATA_DIR = os.path.join(_BACKEND_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "heralink_auth.db")

def clear_platform_data():
    print("=== HeraLink Demo Clean Slate Script ===")
    
    # 1. Delete SQLite database
    if os.path.exists(DB_PATH):
        try:
            os.remove(DB_PATH)
            print(f"[SUCCESS] Deleted database: {DB_PATH}")
        except Exception as e:
            print(f"[ERROR] Failed to delete database file: {e}")
            # Fallback: Delete rows from users table if file is locked
            try:
                conn = sqlite3.connect(DB_PATH)
                cursor = conn.cursor()
                cursor.execute("DELETE FROM users")
                conn.commit()
                conn.close()
                print("[SUCCESS] Cleared 'users' table contents (fallback).")
            except Exception as fe:
                print(f"[CRITICAL ERROR] Failed fallback clear: {fe}")
    else:
        print("[INFO] Database file does not exist yet (already clean).")
        
    # 2. Delete user-specific isolated telemetry logs
    user_log_pattern = os.path.join(DATA_DIR, "telemetry_log_*.json")
    user_logs = glob.glob(user_log_pattern)
    for log_file in user_logs:
        try:
            os.remove(log_file)
            print(f"[SUCCESS] Deleted user telemetry log: {os.path.basename(log_file)}")
        except Exception as e:
            print(f"[ERROR] Failed to delete telemetry log {os.path.basename(log_file)}: {e}")
            
    # 3. Clean default mock telemetry log if present
    default_log = os.path.join(DATA_DIR, "telemetry_log.json")
    if os.path.exists(default_log):
        try:
            os.remove(default_log)
            print(f"[SUCCESS] Deleted default telemetry log: {os.path.basename(default_log)}")
        except Exception as e:
            print(f"[ERROR] Failed to delete default telemetry log: {e}")
            
    print("========================================")
    print("All joke test accounts and temp telemetry charts successfully cleared!")

if __name__ == "__main__":
    clear_platform_data()
