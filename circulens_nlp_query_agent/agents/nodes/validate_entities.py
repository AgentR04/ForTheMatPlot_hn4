import logging

from pydantic import ValidationError

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import EntitySchema

logger = logging.getLogger("circulens.nodes.validate_entities")


async def validate_entities_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    extracted = dict(state.get("extracted_entity_json", {}) or {})
    # In field collection, workers often report generic garbage before segregation.
    if state.get("intent") == "PURCHASE" and not extracted.get("material_type"):
        extracted["material_type"] = "MIXED"

    logger.debug(f"[VALIDATE] input json={state.get('extracted_entity_json')}")
    try:
        entity = EntitySchema.model_validate(extracted)
        state["extracted_entity_json"] = entity.model_dump()
        state["validation_errors"] = []
        logger.info("[VALIDATE] validation passed")
    except ValidationError as exc:
        errors = [f"{'.'.join(str(v) for v in e['loc'])}: {e['msg']}" for e in exc.errors()]
        state["validation_errors"] = errors
        state["retry_count"] = int(state.get("retry_count", 0)) + 1
        logger.warning(f"[VALIDATE] validation failed | errors={errors} | retry_count={state.get('retry_count')}")
    except ValueError as exc:
        errors = [str(exc)]
        state["validation_errors"] = errors
        state["retry_count"] = int(state.get("retry_count", 0)) + 1
        logger.warning(f"[VALIDATE] validation failed | errors={errors} | retry_count={state.get('retry_count')}")

    return state
