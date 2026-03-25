import logging
import os
import re
from datetime import datetime, timezone
from typing import Any

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database

logger = logging.getLogger("circulens.mongo")

_client: MongoClient | None = None
_db: Database | None = None
_initialized = False


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _get_client() -> MongoClient:
    global _client
    if _client is None:
        uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
        _client = MongoClient(uri, serverSelectionTimeoutMS=5000)
        _client.admin.command("ping")
    return _client


def _get_db() -> Database:
    global _db
    if _db is None:
        db_name = os.getenv("MONGODB_DB_NAME", "circulens")
        _db = _get_client()[db_name]
    return _db


def _messages_collection() -> Collection:
    return _get_db()[os.getenv("MONGODB_MESSAGES_COLLECTION", "chat_messages")]


def _traces_collection() -> Collection:
    return _get_db()[os.getenv("MONGODB_TRACES_COLLECTION", "chat_traces")]


def init_mongo_indexes() -> None:
    global _initialized
    if _initialized:
        return

    messages = _messages_collection()
    traces = _traces_collection()

    messages.create_index(
        [("user_id", ASCENDING), ("session_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_user_session_created_at",
    )
    messages.create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_user_created_at",
    )
    traces.create_index(
        [("trace_id", ASCENDING)],
        name="idx_trace_id_unique",
        unique=True,
    )
    traces.create_index(
        [("user_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_traces_user_created_at",
    )

    _initialized = True
    logger.info("[MONGO] indexes initialized")


def close_mongo() -> None:
    global _client, _db, _initialized
    if _client is not None:
        _client.close()
    _client = None
    _db = None
    _initialized = False


def get_or_create_session_id(user_id: str, requested_session_id: str | None = None) -> str:
    if requested_session_id:
        return requested_session_id
    return user_id


def append_message(
    user_id: str,
    session_id: str,
    role: str,
    content: str,
    channel: str,
    trace_id: str | None = None,
    intent: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    doc = {
        "user_id": user_id,
        "session_id": session_id,
        "role": role,
        "content": content,
        "channel": channel,
        "trace_id": trace_id,
        "intent": intent,
        "metadata": metadata or {},
        "created_at": _now_utc(),
    }
    _messages_collection().insert_one(doc)


def append_trace(state: dict[str, Any]) -> None:
    doc = {
        "trace_id": state.get("trace_id"),
        "user_id": state.get("user_id", ""),
        "session_id": state.get("session_id", state.get("user_id", "")),
        "role": state.get("role", ""),
        "raw_input": state.get("raw_input", ""),
        "response_to_user": state.get("response_to_user", ""),
        "intent": state.get("intent", "OTHER"),
        "generated_sql": state.get("generated_sql", ""),
        "query_params": state.get("query_params", []),
        "retry_count": int(state.get("retry_count", 0)),
        "confirmed": bool(state.get("confirmed", False)),
        "error": state.get("error", ""),
        "created_at": _now_utc(),
    }
    _traces_collection().update_one(
        {"trace_id": doc.get("trace_id")},
        {"$set": doc},
        upsert=True,
    )


def get_user_history(
    user_id: str,
    limit: int = 50,
    session_id: str | None = None,
) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"user_id": user_id}
    if session_id:
        query["session_id"] = session_id

    cursor = (
        _messages_collection()
        .find(query, {"_id": 0})
        .sort("created_at", DESCENDING)
        .limit(limit)
    )
    return list(cursor)


def _tokenize(text: str) -> set[str]:
    stop = {
        "the", "a", "an", "is", "are", "am", "was", "were", "to", "for", "of",
        "and", "or", "in", "on", "at", "this", "that", "it", "i", "you", "me",
        "my", "we", "our", "please", "show", "tell", "what", "with", "about",
    }
    words = re.findall(r"[a-zA-Z0-9_]+", (text or "").lower())
    return {w for w in words if len(w) > 2 and w not in stop}


def get_relevant_context_messages(
    user_id: str,
    session_id: str,
    current_message: str,
    max_messages: int = 6,
) -> list[dict[str, Any]]:
    # Pull a wider window first, then rank by relevance + recency.
    recent = list(
        _messages_collection()
        .find(
            {"user_id": user_id, "session_id": session_id},
            {"_id": 0},
        )
        .sort("created_at", DESCENDING)
        .limit(30)
    )

    if not recent:
        return []

    # Exclude the current user message if it was just stored.
    filtered = []
    skipped_current = False
    for msg in recent:
        if (
            not skipped_current
            and msg.get("role") == "user"
            and (msg.get("content", "").strip() == (current_message or "").strip())
        ):
            skipped_current = True
            continue
        filtered.append(msg)

    cur_tokens = _tokenize(current_message)
    scored: list[tuple[int, int, dict[str, Any]]] = []
    for idx, msg in enumerate(filtered):
        content = msg.get("content", "")
        overlap = len(cur_tokens.intersection(_tokenize(content))) if cur_tokens else 0
        recency_bonus = max(0, 30 - idx)
        score = (overlap * 10) + recency_bonus
        scored.append((score, idx, msg))

    # Keep top relevant items, then sort chronologically for prompt readability.
    picked = sorted(scored, key=lambda x: (-x[0], x[1]))[:max_messages]
    messages = [row[2] for row in picked]
    messages.sort(key=lambda m: m.get("created_at") or _now_utc())
    return messages
