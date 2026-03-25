import logging

from circulens_nlp_query_agent.agents.nodes.common import VALID_INTENTS, new_trace_id
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.classify_intent")


CLASSIFY_SYSTEM_PROMPT = (
"""You are a classifier. You must respond with exactly one word from this list:
PURCHASE
PROCESSING
DISPATCH
QUERY
SIMULATION
OTHER

Rules:
- If the message mentions buying, purchasing, collecting, intake, truck pickup, or receiving material → PURCHASE
- If the message mentions segregation, sorting, recycling, washing, shredding, baling, or processing material → PROCESSING
- If the message mentions dispatching, sending, shipping, delivering a batch → DISPATCH
- If the message asks a question, requests a report, or asks to show data → QUERY
- If the message mentions simulation or prediction → SIMULATION
- Anything else → OTHER

Respond with only the single word. No punctuation. No explanation. No extra text."""
)


async def classify_intent_node(state: CirkulensState) -> CirkulensState:
    logger.info(f"[CLASSIFY] raw_input={state.get('raw_input')!r}")
    if not state.get("trace_id"):
        state["trace_id"] = new_trace_id()

    try:
        result = await call_gemini(
            prompt=state.get("raw_input", ""),
            system_prompt=CLASSIFY_SYSTEM_PROMPT,
            temperature=0.0,
            max_tokens=8,
        )
        logger.info(f"[CLASSIFY] raw model response={result!r}")
        intent = result.strip().upper()
        state["intent"] = intent if intent in VALID_INTENTS else "OTHER"
        logger.info(f"[CLASSIFY] resolved intent={state['intent']}")
    except Exception as e:
        state["intent"] = "OTHER"
        state["error"] = "I could not classify your request at the moment. Please try again."
        logger.error(f"[CLASSIFY] failed: {e}", exc_info=True)

    return state
