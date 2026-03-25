from pydantic import ValidationError

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import EntitySchema


async def validate_entities_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    try:
        entity = EntitySchema.model_validate(state.get("extracted_entity_json", {}))
        state["extracted_entity_json"] = entity.model_dump()
        state["validation_errors"] = []
    except ValidationError as exc:
        state["validation_errors"] = [f"{'.'.join(str(v) for v in e['loc'])}: {e['msg']}" for e in exc.errors()]
        state["retry_count"] = int(state.get("retry_count", 0)) + 1
    except ValueError as exc:
        state["validation_errors"] = [str(exc)]
        state["retry_count"] = int(state.get("retry_count", 0)) + 1

    return state
