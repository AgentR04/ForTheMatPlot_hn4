"""Serves the production build with a fresh example plant, for the end-to-end tests only."""

import os
import sys
import tempfile
from pathlib import Path

backend = Path(__file__).resolve().parents[2] / "backend"
port = int(sys.argv[1])
folder = Path(tempfile.mkdtemp(prefix="circulens-e2e-"))
os.environ.update({
    "CIRCULENS_DATABASE_URL": f"sqlite:///{(folder / 'e2e.db').as_posix()}",
    "CIRCULENS_DATA_DIR": str(folder),
    "CIRCULENS_PUBLIC_URL": f"http://localhost:{port}",
    "CIRCULENS_DEMO": "true",
    "CIRCULENS_SECURE_COOKIES": "false",
    "CIRCULENS_LLM_ENABLED": "false",
    "CIRCULENS_SIGNING_KEY_PEM": "",
    "CIRCULENS_WHATSAPP_TOKEN": "",
    "CIRCULENS_LOG_LEVEL": "WARNING",
})
os.chdir(backend)
sys.path.insert(0, str(backend))

import uvicorn  # noqa: E402

from app import prepare  # noqa: E402

prepare.main()
uvicorn.run("app.main:app", port=port, log_level="warning")
