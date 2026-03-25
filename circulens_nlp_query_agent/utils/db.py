from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool
import os

engine = create_engine(
    os.getenv("DATABASE_URL"),
    poolclass=NullPool
)


def execute_query(sql: str, params: dict = {}) -> list[dict]:
    with engine.connect() as conn:
        result = conn.execute(text(sql), params)
        return [dict(row._mapping) for row in result.fetchall()]


def execute_write(sql: str, params: dict = {}) -> None:
    with engine.connect() as conn:
        conn.execute(text(sql), params)
        conn.commit()
