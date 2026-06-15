from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool
import logging
import os

logger = logging.getLogger("circulens.db")

engine = None


def _get_engine():
    global engine
    if engine is None:
        database_url = os.getenv("DATABASE_URL")
        if not database_url:
            raise ValueError("DATABASE_URL is not set")
        engine = create_engine(
            database_url,
            poolclass=NullPool
        )
    return engine


def execute_query(sql: str, params: dict = {}) -> list[dict]:
    try:
        logger.debug(f"[DB] execute_query | sql={sql!r} | params={params}")
        with _get_engine().connect() as conn:
            result = conn.execute(text(sql), params)
            results = [dict(row._mapping) for row in result.fetchall()]
            logger.debug(f"[DB] returned {len(results)} rows")
            return results
    except Exception as e:
        logger.error(f"[DB] error: {e}", exc_info=True)
        raise


def execute_write(sql: str, params: dict = {}) -> None:
    try:
        logger.debug(f"[DB] execute_write | sql={sql!r} | params={params}")
        with _get_engine().connect() as conn:
            conn.execute(text(sql), params)
            conn.commit()
        logger.info("[DB] write committed successfully")
    except Exception as e:
        logger.error(f"[DB] error: {e}", exc_info=True)
        raise
