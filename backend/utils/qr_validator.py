async def validate_qr_for_scan(db, qr_id: str, expected_zone: str) -> tuple[bool, str]:
    """
    Validate QR is ready for scanning
    Returns (is_valid, error_reason)
    """
    from db.queries import get_qr_by_id
    
    qr = await get_qr_by_id(db, qr_id)
    
    if not qr:
        return (False, "QR_NOT_FOUND")
    
    if qr["status"] == "RETIRED":
        return (False, "QR_RETIRED")
    
    if qr["zone"] != expected_zone:
        return (False, f"WRONG_ZONE: Expected {expected_zone}, got {qr['zone']}")
    
    return (True, "OK")
