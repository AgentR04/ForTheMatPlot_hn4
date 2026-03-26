import logging

from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.extract_entities")

VALID_EVENT_TYPES = {"SEGREGATION", "RECYCLING", "PROCESSING", "DISPATCH"}


ENTITY_SYSTEM_PROMPT = """You are a data extraction assistant for a recycling facility.
Extract structured data from the user's message and return ONLY a valid JSON object.
No explanation. No markdown. No code fences.

Return this exact structure:
{
    \"batch_id\": string or null,
    \"parent_batch_id\": string or null,
  \"event_type\": string or null,
  \"material_type\": string or null,
  \"quantity_kg\": float or null,
  \"vendor_id\": string or null,
    \"buyer_id\": string or null,
    \"source_type\": string or null,
    \"qr_stage\": string or null,
    \"worker_id\": string or null,
    \"bin_id\": string or null,
    \"gps_lat\": float or null,
    \"gps_lng\": float or null,
  \"date\": string or null,
  \"quality_grade\": string or null,
  \"contamination_pct\": float or null,
  \"notes\": string or null
}

Normalization rules:
- source_type must be one of: PLANT, DAILY_TRUCK, BEACH_CLEANUP.
- qr_stage must be one of: COLLECTION, SEGREGATION, PROCESSING, DISPATCH.
- Normalize event_type to one of: SEGREGATION, RECYCLING, PROCESSING, DISPATCH.
- For collection-stage messages, material_type and quantity_kg may be null if user gives only mixed garbage pickup details.
- If the message says generic waste terms such as garbage/trash/mixed waste and no specific material is provided, set material_type to MIXED.
- Use null for any field not mentioned. Never guess."""


async def extract_entities_node(state: CirkulensState) -> CirkulensState:
    logger.info(f"[EXTRACT] raw_input={state.get('raw_input')!r}")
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
                "Use conversation history only to resolve omitted references like 'same batch' or 'that vendor'. "
                "If conflict exists, prioritize the latest USER message.\n\n"
                f"Conversation history:\n" + "\n".join(history_lines) + "\n\n"
                f"Latest user message:\n{state.get('raw_input', '')}"
            )

        raw = await call_gemini(
            prompt=prompt,
            system_prompt=ENTITY_SYSTEM_PROMPT,
            temperature=0.1,
            max_tokens=512,
        )
        logger.debug(f"[EXTRACT] raw model response={raw!r}")
        parsed = parse_json(raw)
        event_type = parsed.get("event_type")
        if isinstance(event_type, str):
            normalized = event_type.strip().upper()
            parsed["event_type"] = normalized if normalized in VALID_EVENT_TYPES else None
        logger.debug(f"[EXTRACT] parsed json={parsed}")
        state["extracted_entity_json"] = parsed
        state["confidence_score"] = float(parsed.pop("confidence_score", 0.8) or 0.8)
        logger.debug(f"[EXTRACT] confidence_score={state.get('confidence_score')}")
    except (ValueError, TypeError, Exception) as e:
        state["error"] = "I could not extract structured fields from your message. Please rephrase and try again."
        logger.error(f"[EXTRACT] failed: {e}", exc_info=True)
    return state
