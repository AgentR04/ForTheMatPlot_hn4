import json
import logging

from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.self_correct")


async def self_correct_node(state: CirkulensState) -> CirkulensState:
    logger.info(f"[SELF_CORRECT] attempt {state.get('retry_count')} | errors={state.get('validation_errors')}")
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
            max_tokens=1024,
        )
        logger.debug(f"[SELF_CORRECT] corrected response={raw!r}")
        parsed = parse_json(raw)
        logger.debug(f"[SELF_CORRECT] corrected parsed={parsed}")
        state["extracted_entity_json"] = parsed
    except (ValueError, TypeError, Exception) as e:
        logger.error(f"[SELF_CORRECT] failed: {e}", exc_info=True)
        # Keep the flow alive for one more validate->retry pass instead of hard-failing immediately.
        existing_errors = state.get("validation_errors", [])
        state["validation_errors"] = existing_errors + ["Self-correction returned malformed JSON"]

    return state
