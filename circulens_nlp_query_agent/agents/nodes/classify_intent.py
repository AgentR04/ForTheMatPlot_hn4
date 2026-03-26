import logging

from circulens_nlp_query_agent.agents.nodes.common import VALID_INTENTS, new_trace_id
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.classify_intent")


def _looks_like_query(text: str) -> bool:
    t = (text or "").strip().lower()
    if not t:
        return False
    if "?" in t:
        return True
    query_markers = [
        "what",
        "show",
        "list",
        "find",
        "how much",
        "last chat",
        "previous chat",
        "chat history",
        "conversation history",
        "tell me",
    ]
    return any(marker in t for marker in query_markers)


def _looks_like_processing(text: str) -> bool:
    """Check if text describes a WRITE operation (segregate/process material/batch), not a QUERY about it."""
    t = (text or "").strip().lower()
    if not t:
        return False
    
    # Query keywords (asking about processing, not doing it)
    if any(kw in t for kw in ["number", "count", "how many", "list", "show", "give me", "tell me", "what", "how much"]):
        return False
    
    processing_markers = [
        "segregat",
        "sort",
        "process",
        "recycl",
        "shred",
        "wash",
        "bale",
        "parent batch",
        "child batch",
    ]
    return any(marker in t for marker in processing_markers)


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
                "Use history only as supporting context. Prioritize the latest USER message if conflict exists.\n\n"
                f"Conversation history:\n" + "\n".join(history_lines) + "\n\n"
                f"Latest user message:\n{state.get('raw_input', '')}"
            )

        result = await call_gemini(
            prompt=prompt,
            system_prompt=CLASSIFY_SYSTEM_PROMPT,
            temperature=0.0,
            max_tokens=8,
        )
        logger.info(f"[CLASSIFY] raw model response={result!r}")
        intent = result.strip().upper()
        if intent not in VALID_INTENTS:
            intent = "OTHER"

        # Deterministic override: segregation/processing phrases must route to PROCESSING.
        if _looks_like_processing(state.get("raw_input", "")):
            intent = "PROCESSING"

        # Deterministic fallback for conversational questions to avoid false OTHER blocks.
        if intent == "OTHER" and _looks_like_query(state.get("raw_input", "")):
            intent = "QUERY"

        state["intent"] = intent
        logger.info(f"[CLASSIFY] resolved intent={state['intent']}")
    except Exception as e:
        state["intent"] = "OTHER"
        state["error"] = "I could not classify your request at the moment. Please try again."
        logger.error(f"[CLASSIFY] failed: {e}", exc_info=True)

    return state
