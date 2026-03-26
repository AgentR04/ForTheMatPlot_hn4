ROLE_PERMISSIONS: dict[str, dict] = {
    "field_worker": {
        "allowed_intents": ["PURCHASE", "QUERY"],
        "allowed_tables": ["batches", "collection_events"],
        "allowed_operations": ["SELECT", "INSERT"],
        "can_write": True,
    },
    "plant_manager": {
        "allowed_intents": ["PURCHASE", "PROCESSING", "DISPATCH", "QUERY"],
        "allowed_tables": ["batches", "process_events", "collection_events", "batch_lineage", "ml_predictions"],
        "allowed_operations": ["SELECT", "INSERT"],
        "can_write": True,
        "cannot_modify_locked": True,
    },
    "admin": {
        "allowed_intents": ["PURCHASE", "PROCESSING", "DISPATCH", "QUERY", "SIMULATION"],
        "allowed_tables": ["all"],
        "allowed_operations": ["SELECT", "INSERT", "UPDATE"],
        "can_delete": False,
        "can_write": True,
    },
}


def get_role_permissions(role: str) -> dict:
    return ROLE_PERMISSIONS.get(role, {})


def role_can_access_table(role: str, table_name: str) -> bool:
    perms = get_role_permissions(role)
    allowed = perms.get("allowed_tables", [])
    return allowed == ["all"] or table_name in allowed


def role_can_write(role: str) -> bool:
    return bool(get_role_permissions(role).get("can_write", False))
