import math

def haversine_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate distance between two GPS coordinates in meters"""
    R = 6371000  # Earth radius in meters
    
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lng2 - lng1)
    
    a = math.sin(delta_phi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

def check_geo_fence(
    scan_lat: float, 
    scan_lng: float, 
    facility_lat: float, 
    facility_lng: float, 
    radius_m: float
) -> tuple[bool, float]:
    """
    Check if scan location is within facility geo-fence
    Returns (is_within_fence, distance_m)
    """
    distance = haversine_distance(scan_lat, scan_lng, facility_lat, facility_lng)
    is_within = distance <= radius_m
    return (is_within, distance)
