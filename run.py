"""Set up and start CircuLens for development. Needs Python 3.12+ and Node 20.19+.

    python run.py           install what is missing, then start the API and the web app
    python run.py setup     install and prepare only
"""

import os
import shutil
import subprocess
import sys
import venv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND, FRONTEND = ROOT / "backend", ROOT / "frontend"
PY = BACKEND / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def stale(stamp: Path, source: Path) -> bool:
    return not stamp.exists() or stamp.stat().st_mtime < source.stat().st_mtime


def setup() -> str:
    npm = shutil.which("npm")
    if sys.version_info < (3, 12) or not npm:
        raise SystemExit("CircuLens needs Python 3.12 or newer, and Node 20.19 or newer.")
    if not PY.exists():
        venv.create(BACKEND / ".venv", with_pip=True)
    stamp = BACKEND / ".venv" / "installed"
    if stale(stamp, BACKEND / "requirements.txt"):
        subprocess.run([PY, "-m", "pip", "install", "-q", "-r", "requirements-dev.txt"],
                       cwd=BACKEND, check=True)
        stamp.touch()
    stamp = FRONTEND / "node_modules" / ".package-lock.json"
    if stale(stamp, FRONTEND / "package-lock.json"):
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=FRONTEND, check=True)
    if not (BACKEND / ".env").exists():
        shutil.copy(BACKEND / ".env.example", BACKEND / ".env")
    subprocess.run([PY, "-m", "app.prepare"], cwd=BACKEND, check=True)
    return npm


def main() -> None:
    npm = setup()
    if sys.argv[1:] == ["setup"]:
        return
    api = subprocess.Popen([PY, "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd=BACKEND)
    print("\n  CircuLens is starting at http://localhost:5173  (Ctrl+C to stop)\n")
    try:
        subprocess.run([npm, "run", "dev"], cwd=FRONTEND)
    except KeyboardInterrupt:
        pass
    finally:
        api.terminate()


if __name__ == "__main__":
    main()
