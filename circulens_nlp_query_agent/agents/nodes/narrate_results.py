import json
import logging

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.nodes.narrate_results")


NARRATE_SYSTEM_PROMPT = (
    "You are a recycling operations analyst for CIRCULENS. "
    "Write 2-3 sentences in plain English summarizing the query results. "
    "Include: the key number, whether it is good or bad compared to typical benchmarks, "
    "and one actionable observation. No jargon. Write for a non-technical factory manager."
)


async def narrate_results_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    results = state.get("query_results", [])
    logger.info(f"[NARRATE] row_count={len(results)}")
    row_count = len(results)
    sample_rows = results[:5]

    if row_count == 0:
        state["narrative"] = (
            "No data was found for the selected filters. Try broadening the date range or removing some filters."
        )
        state["response_to_user"] = state["narrative"]
        return state

    summary_payload = {
        "row_count": row_count,
        "sample_rows": sample_rows,
        "columns": list(sample_rows[0].keys()) if sample_rows else [],
    }

    prior = state.get("prior_messages") or []
    history_lines = []
    for msg in prior[-6:]:
        role = (msg.get("role") or "user").upper()
        content = (msg.get("content") or "").strip()
        if content:
            history_lines.append(f"{role}: {content}")

    prompt = (
        f"User asked: {state.get('raw_input', '')}\\n\\n"
        + (f"Relevant prior context:\n{chr(10).join(history_lines)}\\n\\n" if history_lines else "")
        + "Query summary (bounded):\\n"
        f"{json.dumps(summary_payload, indent=2, default=str)}\\n\\n"
        "Benchmarks for context:\\n"
        "- Good yield: >85% for PET/HDPE, >75% for MIXED\\n"
        "- Acceptable loss: <15%\\n"
        "- Good trust score: >80\\n"
        "- Carbon saved benchmark: 1.8 kg CO2 per kg PET recycled\\n"
    )

    try:
        narrative = await call_gemini(
            prompt=prompt,
            system_prompt=NARRATE_SYSTEM_PROMPT,
            temperature=0.3,
            max_tokens=220,
        )
        state["narrative"] = narrative.strip()
        state["response_to_user"] = state["narrative"]
        logger.debug(f"[NARRATE] narrative={state.get('narrative')!r}")
    except Exception:
        state["response_to_user"] = f"Query executed successfully with {row_count} result rows."
        logger.debug(f"[NARRATE] narrative={state.get('response_to_user')!r}")

    return state
