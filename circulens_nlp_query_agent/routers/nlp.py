from datetime import datetime, timedelta, timezone
import logging
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, HTTPException

from circulens_nlp_query_agent.agents.graph import run_graph
from circulens_nlp_query_agent.agents.nodes.common import new_trace_id
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import NLPProcessRequest, NLPProcessResponse
from circulens_nlp_query_agent.utils.mongo import (
    append_message,
    get_or_create_session_id,
    get_user_history,
)

logger = logging.getLogger("circulens.router")

router = APIRouter(prefix="/api/nlp", tags=["nlp"])

pending_states: dict[str, dict[str, Any]] = {}
PENDING_TTL_MIN = 5


def _now_utc() -> datetime:
    return datetime.now(tz=timezone.utc)


def _cleanup_pending_states() -> None:
    now = _now_utc()
    expired = [token for token, payload in pending_states.items() if payload["expires_at"] < now]
    for token in expired:
        pending_states.pop(token, None)


@router.post("/process", response_model=NLPProcessResponse)
async def process_nlp(request: NLPProcessRequest, background_tasks: BackgroundTasks) -> NLPProcessResponse:
    logger.info(f"[ROUTER] POST /api/nlp/process | user={request.user_id} | role={request.role} | confirmed={request.confirmed}")
    background_tasks.add_task(_cleanup_pending_states)

    session_id = get_or_create_session_id(request.user_id, request.session_id)

    if request.state_token:
        payload = pending_states.get(request.state_token)
        if not payload:
            raise HTTPException(status_code=404, detail="state_token not found or expired")

        state: CirkulensState = payload["state"]
        state["confirmed"] = bool(request.confirmed)
        state["cancellation_requested"] = not bool(request.confirmed)
        state["confirmation_pending"] = True
        state["channel"] = request.channel
        state["session_id"] = session_id
    else:
        state = {
            "raw_input": request.raw_input,
            "user_id": request.user_id,
            "session_id": session_id,
            "role": request.role,
            "channel": request.channel,
            "intent": "OTHER",
            "extracted_entity_json": {},
            "validation_errors": [],
            "retry_count": 0,
            "confirmation_pending": False,
            "confirmed": False,
            "cancellation_requested": False,
            "filter_json": {},
            "generated_sql": "",
            "query_results": [],
            "query_params": [],
            "narrative": "",
            "response_to_user": "",
            "error": "",
            "trace_id": new_trace_id(),
            "prior_messages": [],
            "context_window_used": 0,
        }

    # Persist incoming user message before graph execution.
    try:
        append_message(
            user_id=state.get("user_id", ""),
            session_id=state.get("session_id", session_id),
            role="user",
            content=request.raw_input,
            channel=request.channel,
            trace_id=state.get("trace_id"),
            intent=state.get("intent"),
        )
    except Exception as exc:
        logger.error(f"[ROUTER] failed to save user message: {exc}", exc_info=True)

    final_state = await run_graph(state)

    # Persist assistant response after graph execution.
    try:
        append_message(
            user_id=final_state.get("user_id", ""),
            session_id=final_state.get("session_id", session_id),
            role="assistant",
            content=final_state.get("response_to_user") or "",
            channel=final_state.get("channel", request.channel),
            trace_id=final_state.get("trace_id"),
            intent=final_state.get("intent"),
            metadata={"confirmation_pending": bool(final_state.get("confirmation_pending", False))},
        )
    except Exception as exc:
        logger.error(f"[ROUTER] failed to save assistant message: {exc}", exc_info=True)

    response_token = None
    if final_state.get("confirmation_pending"):
        response_token = str(uuid4())
        pending_states[response_token] = {
            "state": final_state,
            "expires_at": _now_utc() + timedelta(minutes=PENDING_TTL_MIN),
        }
    elif request.state_token:
        pending_states.pop(request.state_token, None)

    response = NLPProcessResponse(
        response=final_state.get("response_to_user") or "Unable to process request.",
        confirmation_pending=bool(final_state.get("confirmation_pending", False)),
        state_token=response_token,
        session_id=final_state.get("session_id", session_id),
        intent=final_state.get("intent", "OTHER"),
        trace_id=final_state.get("trace_id", ""),
    )
    logger.info(f"[ROUTER] response intent={response.intent} | confirmation_pending={response.confirmation_pending}")
    logger.info(f"[ROUTER] state_token={'resumed' if request.state_token else 'new'}")
    return response


@router.get("/history/{user_id}")
async def get_history(user_id: str, limit: int = 50, session_id: str | None = None) -> dict[str, Any]:
    try:
        rows = get_user_history(user_id=user_id, limit=limit, session_id=session_id)
        return {"user_id": user_id, "history": rows}
    except Exception as exc:
        logger.error(f"[ROUTER] history fetch failed for user={user_id}: {exc}", exc_info=True)
        return {"user_id": user_id, "history": [], "error": "history_unavailable"}
