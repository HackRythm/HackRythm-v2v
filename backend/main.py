# backend/main.py
"""
main.py
=======
Root entrypoint for HeraLink FastAPI application. Starts uvicorn server on configured
host and port, with option for code reloading.
"""

from __future__ import annotations

import os
import sys
import uvicorn

# Ensure the root of the workspace is in sys.path to resolve absolute package imports
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
_PROJECT_ROOT = os.path.abspath(os.path.join(_SCRIPT_DIR, os.pardir))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

if __name__ == "__main__":
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    reload = os.getenv("RELOAD", "True").lower() in ("true", "1", "yes")

    print(f"Starting HeraLink Core API on http://{host}:{port} (reload={reload})...")
    uvicorn.run("backend.core.main:app", host=host, port=port, reload=reload)
