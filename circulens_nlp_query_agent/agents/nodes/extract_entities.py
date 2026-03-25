from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini


ENTITY_SYSTEM_PROMPT = """You are a data extraction assistant for a recycling facility.
Extract structured data from the user's message and return ONLY a valid JSON object.
No explanation. No markdown. No code fences.

Return this exact structure:
{
  \"event_type\": string or null,
  \"material_type\": string or null,
  \"quantity_kg\": float or null,
  \"vendor_id\": string or null,
  \"date\": string or null,
  \"quality_grade\": string or null,
  \"contamination_pct\": float or null,
  \"notes\": string or null
}

Use null for any field not mentioned. Never guess."""


async def extract_entities_node(state: CirkulensState) -> CirkulensState:
    try:
        raw = await call_gemini(
            prompt=state.get("raw_input", ""),
            system_prompt=ENTITY_SYSTEM_PROMPT,
            temperature=0.1,
            max_tokens=512,
        )
        parsed = parse_json(raw)
        state["extracted_entity_json"] = parsed
        state["confidence_score"] = float(parsed.get("confidence_score", 0.8) or 0.8)
    except (ValueError, TypeError, Exception):
        state["error"] = "I could not extract structured fields from your message. Please rephrase and try again."
    return state
