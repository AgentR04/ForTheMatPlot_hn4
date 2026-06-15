import logging

from pydantic import ValidationError

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import EntitySchema

logger = logging.getLogger("circulens.nodes.validate_entities")


async def validate_entities_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    logger.debug(f"[VALIDATE] input json={state.get('extracted_entity_json')}")
    try:
        entity = EntitySchema.model_validate(state.get("extracted_entity_json", {}))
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
