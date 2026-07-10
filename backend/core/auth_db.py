# backend/core/auth_db.py
import os
import sqlite3
import hashlib
from typing import Dict, Any, Optional

# Dynamic path resolution to data directory
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
DB_DIR = os.path.join(_BACKEND_DIR, "data")
DB_PATH = os.path.join(DB_DIR, "heralink_auth.db")

def init_db():
    # Directory Bootstrap Safeguard
    os.makedirs(DB_DIR, exist_ok=True)
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            password_hash TEXT NOT NULL,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            sex TEXT NOT NULL,
            gyno_contact TEXT NOT NULL,
            alternative_number TEXT NOT NULL,
            weight REAL NOT NULL,
            height REAL NOT NULL
        )
    """)
    conn.commit()
    
    # Schema upgrade for medical context parameters
    columns_to_add = [
        ("pregnancy_status", "TEXT DEFAULT 'Not Pregnant'"),
        ("pregnancy_trimester", "TEXT DEFAULT 'N/A'"),
        ("medical_history", "TEXT DEFAULT ''"),
        ("current_medications", "TEXT DEFAULT ''"),
        ("allergies", "TEXT DEFAULT ''"),
        ("existing_health_conditions", "TEXT DEFAULT ''"),
        ("food_preferences", "TEXT DEFAULT ''"),
        # Menstrual cycle context
        ("lmp_date", "TEXT DEFAULT ''"),
        ("avg_cycle_length", "INTEGER DEFAULT 28"),
        ("period_duration", "INTEGER DEFAULT 5"),
        ("cycle_regularity", "TEXT DEFAULT 'Regular'"),
        ("menstrual_symptoms", "TEXT DEFAULT ''"),
        ("contraceptive_method", "TEXT DEFAULT ''"),
    ]
    for col_name, col_type in columns_to_add:
        try:
            cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
        except sqlite3.OperationalError:
            pass  # Column already exists
            
    conn.commit()
    conn.close()

def hash_password(password: str, salt: str = None) -> str:
    if salt is None:
        # Secure Salting Logic: Generate a unique random 16-byte salt
        salt = os.urandom(16).hex()
    
    # Combine salt with raw password before generating SHA-256 string
    salted = f"{salt}{password}"
    pwd_hash = hashlib.sha256(salted.encode("utf-8")).hexdigest()
    
    # Save inside database under explicit formatting token: 'salt$hash'
    return f"{salt}${pwd_hash}"

def register_user(profile: dict) -> bool:
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        raw_password = profile["password"]
        db_password_entry = hash_password(raw_password)
        
        cursor.execute("""
            INSERT INTO users (
                user_id, password_hash, name, age, sex, gyno_contact, alternative_number, weight, height,
                pregnancy_status, pregnancy_trimester, medical_history, current_medications, allergies,
                existing_health_conditions, food_preferences
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            profile["user_id"],
            db_password_entry,
            profile["name"],
            profile["age"],
            profile.get("sex") or "Female",
            profile.get("gyno_contact") or "",
            profile["alternative_number"],
            profile["weight"],
            profile["height"],
            profile.get("pregnancy_status") or "Not Pregnant",
            profile.get("pregnancy_trimester") or "N/A",
            profile.get("medical_history") or "",
            profile.get("current_medications") or "",
            profile.get("allergies") or "",
            profile.get("existing_health_conditions") or "",
            profile.get("food_preferences") or ""
        ))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()

def update_user_profile(user_id: str, updates: dict) -> bool:
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        keys = []
        values = []
        for k, v in updates.items():
            if k in ["name", "age", "sex", "gyno_contact", "alternative_number", "weight", "height",
                     "pregnancy_status", "pregnancy_trimester", "medical_history", "current_medications",
                     "allergies", "existing_health_conditions", "food_preferences",
                     "lmp_date", "avg_cycle_length", "period_duration", "cycle_regularity",
                     "menstrual_symptoms", "contraceptive_method"]:
                keys.append(f"{k} = ?")
                values.append(v)
        if not keys:
            return False
        values.append(user_id)
        cursor.execute(f"UPDATE users SET {', '.join(keys)} WHERE user_id = ?", tuple(values))
        conn.commit()
        return True
    except Exception:
        return False
    finally:
        conn.close()

def verify_user_credentials(user_id: str, password: str) -> Optional[dict]:
    init_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM users WHERE user_id = ?", (user_id,))
        row = cursor.fetchone()
        if not row:
            return None
        
        db_entry = row["password_hash"]
        if "$" not in db_entry:
            return None
            
        salt, expected_hash = db_entry.split("$", 1)
        
        # Verify salted password hash
        test_salted = f"{salt}{password}"
        test_hash = hashlib.sha256(test_salted.encode("utf-8")).hexdigest()
        
        if test_hash == expected_hash:
            profile = dict(row)
            profile.pop("password_hash", None)
            return profile
        return None
    finally:
        conn.close()

def get_user_profile(user_id: str) -> Optional[dict]:
    init_db()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM users WHERE user_id = ?", (user_id,))
        row = cursor.fetchone()
        if not row:
            return None
        profile = dict(row)
        profile.pop("password_hash", None)
        return profile
    finally:
        conn.close()

def user_exists(user_id: str) -> bool:
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT 1 FROM users WHERE user_id = ?", (user_id,))
        row = cursor.fetchone()
        return row is not None
    finally:
        conn.close()
