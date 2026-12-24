"""Bring a plant up to date: tables, models and, in demo mode, example records.

    python -m app.prepare      safe to run on every start
"""

import traceback
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import func, select

from . import ml, seed
from .config import get_settings
from .db import SessionLocal
from .models import User


def main() -> None:
    command.upgrade(Config(Path(__file__).parent.parent / "alembic.ini"), "head")
    if not (get_settings().data_dir / "models.joblib").exists():
        print("Training the yield and fault models on simulated runs (about 20 seconds).")
        ml.train()
    with SessionLocal() as db:
        empty = not db.scalar(select(func.count()).select_from(User))
    if get_settings().demo:
        print("Loading the example plant, or the days it has missed.")
        try:
            seed.demo()
        except Exception:
            if empty:
                raise
            # Visitors can edit what the example relies on. That must never stop the server.
            traceback.print_exc()
            print("The example plant could not be brought up to date. Starting with it as it is.")
    elif empty:
        print("No accounts yet. Create the first manager with: "
              "python -m app.seed admin EMAIL NAME")


if __name__ == "__main__":
    main()
