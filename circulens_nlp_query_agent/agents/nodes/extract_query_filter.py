from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import FilterSchema
from circulens_nlp_query_agent.utils.gemini import call_gemini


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
    try:
        raw = await call_gemini(
            prompt=state.get("raw_input", ""),
            system_prompt=FILTER_SYSTEM_PROMPT,
            temperature=0.1,
            max_tokens=512,
        )
        parsed = parse_json(raw)
        validated = FilterSchema.model_validate(parsed)
        state["filter_json"] = validated.model_dump()
    except (ValueError, TypeError, Exception) as exc:
        state["error"] = f"I could not understand query filters from your message: {exc}"
    return state
