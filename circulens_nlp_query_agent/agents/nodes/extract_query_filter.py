import logging

from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import FilterSchema
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.extract_query_filter")


def _normalize_metric(value: str | None) -> str | None:
    if not value:
        return value
    raw = value.strip().lower().replace("-", " ").replace("_", " ")
    metric_aliases = {
        "yield": "yield",
        "yield pct": "yield",
        "yield percent": "yield",
        "yield percentage": "yield",
        "carbon": "carbon",
        "carbon saving": "carbon",
        "carbon savings": "carbon",
        "carbon saved": "carbon",
        "weight": "weight",
        "loss": "loss",
        "anomaly": "anomalies",
        "anomalies": "anomalies",
        "vendor score": "vendor_score",
        "vendor_score": "vendor_score",
        "batch count": "batch_count",
        "batch_count": "batch_count",
        "count": "batch_count",
        "number of batches": "batch_count",
        "number": "batch_count",
        "how many batches": "batch_count",
        "lifecycle": "lifecycle",
        "life cycle": "lifecycle",
        "whole life cycle": "lifecycle",
        "lineage": "lifecycle",
        "track": "lifecycle",
    }
    return metric_aliases.get(raw, raw)


def _normalize_group_by(value: str | None) -> str | None:
    if not value:
        return value
    raw = value.strip().lower().replace("-", " ").replace("_", " ")
    group_aliases = {
        "material": "material_type",
        "material type": "material_type",
        "vendor": "vendor_id",
        "vendor id": "vendor_id",
        "date": "date",
        "event": "event_type",
        "event type": "event_type",
    }
    return group_aliases.get(raw, raw.replace(" ", "_"))


FILTER_SYSTEM_PROMPT = """You are a query parameter extractor for a recycling data system.
Extract filter parameters from the user's question and return ONLY a JSON object.
No explanation. No markdown. No code fences.

Return this exact structure:
{
  \"metric\": string or null,
  \"material_type\": string or null,
  \"vendor_id\": string or null,
  \"date_from\": string or null,
  \"date_to\": string or null,
  \"group_by\": string or null,
  \"limit\": integer or null
}"""


async def extract_query_filter_node(state: CirkulensState) -> CirkulensState:
    logger.info(f"[QUERY_FILTER] raw_input={state.get('raw_input')!r}")
    try:
        prior = state.get("prior_messages") or []
        history_lines = []
        for msg in prior[-6:]:
            role = (msg.get("role") or "user").upper()
            content = (msg.get("content") or "").strip()
            if content:
                history_lines.append(f"{role}: {content}")

        prompt = state.get("raw_input", "")
        if history_lines:
            prompt = (
                "Use conversation history only to resolve references such as 'same range', 'that material', or follow-up filters. "
                "If there is conflict, prioritize latest USER message.\n\n"
                f"Conversation history:\n" + "\n".join(history_lines) + "\n\n"
                f"Latest user message:\n{state.get('raw_input', '')}"
            )

        raw = await call_gemini(
            prompt=prompt,
            system_prompt=FILTER_SYSTEM_PROMPT,
            temperature=0.1,
            max_tokens=512,
        )
        logger.debug(f"[QUERY_FILTER] raw model response={raw!r}")
        parsed = parse_json(raw)
        parsed["metric"] = _normalize_metric(parsed.get("metric"))
        parsed["group_by"] = _normalize_group_by(parsed.get("group_by"))
        validated = FilterSchema.model_validate(parsed)
        state["filter_json"] = validated.model_dump()
        logger.info(f"[QUERY_FILTER] filter_json={state.get('filter_json')}")
    except (ValueError, TypeError, Exception) as exc:
        state["error"] = f"I could not understand query filters from your message: {exc}"
        logger.error(f"[QUERY_FILTER] failed: {exc}", exc_info=True)
    return state
