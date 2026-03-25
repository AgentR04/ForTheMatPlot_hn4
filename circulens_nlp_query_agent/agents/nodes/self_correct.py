import json

from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini


async def self_correct_node(state: CirkulensState) -> CirkulensState:
    prompt = (
        "Your previous JSON response failed validation with these errors:\n"
        f"{state.get('validation_errors', [])}\n\n"
        f"Original user message: {state.get('raw_input', '')}\n"
        f"Your previous response: {json.dumps(state.get('extracted_entity_json', {}))}\n\n"
        "Correct ONLY the invalid fields. Return the complete corrected JSON object.\n"
        "No explanation. No markdown. No code fences."
    )
    try:
        raw = await call_gemini(
            prompt=prompt,
            system_prompt="You are a strict JSON corrector.",
            temperature=0.1,
            max_tokens=512,
        )
        state["extracted_entity_json"] = parse_json(raw)
    except (ValueError, TypeError, Exception):
        state["error"] = "I could not auto-correct the extracted fields. Please provide details again."

    return state
