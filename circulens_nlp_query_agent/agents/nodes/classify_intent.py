from circulens_nlp_query_agent.agents.nodes.common import VALID_INTENTS, new_trace_id
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini


CLASSIFY_SYSTEM_PROMPT = (
    "You are an intent classifier for a recycling facility management system. "
    "Classify the user's message into exactly one of these intents: "
    "PURCHASE, PROCESSING, DISPATCH, QUERY, SIMULATION, OTHER. "
    "Respond with only the intent word. No explanation. No punctuation."
)


async def classify_intent_node(state: CirkulensState) -> CirkulensState:
    if not state.get("trace_id"):
        state["trace_id"] = new_trace_id()

    try:
        result = await call_gemini(
            prompt=state.get("raw_input", ""),
            system_prompt=CLASSIFY_SYSTEM_PROMPT,
            temperature=0.0,
            max_tokens=8,
        )
        intent = result.strip().upper()
        state["intent"] = intent if intent in VALID_INTENTS else "OTHER"
    except Exception:
        state["intent"] = "OTHER"
        state["error"] = "I could not classify your request at the moment. Please try again."

    return state
