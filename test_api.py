import requests
import json

# Test Collection - Generate QR-A
print("=" * 50)
print("TEST 1: Collection - Generate QR-A")
print("=" * 50)

collection_data = {
    "source_id": "DB-001",
    "worker_id": "W-001",
    "facility_id": "F-COL-001",
    "material_type": "MIXED",
    "estimated_weight_kg": 15.0,
    "gps_lat": 19.0422,
    "gps_lng": 72.8553
}

response = requests.post("http://localhost:8000/api/v1/collection", json=collection_data)
print(f"Status: {response.status_code}")
if response.status_code == 200:
    result = response.json()
    print(f"Batch ID: {result['batch_id']}")
    print(f"QR ID: {result['qr_id']}")
    print(f"QR Image: {'YES' if result.get('qr_image_base64') else 'NO'}")
    if result.get('qr_image_base64'):
        print(f"QR Image Length: {len(result['qr_image_base64'])} characters")
    qr_a_id = result['qr_id']
else:
    print(f"Error: {response.text}")
    exit(1)

print("\n" + "=" * 50)
print("TEST 2: Segregation - Generate QR-B/C")
print("=" * 50)

segregation_data = {
    "parent_qr_id": qr_a_id,
    "worker_id": "W-002",
    "facility_id": "F-SEG-001",
    "splits": [
        {
            "material_type": "PET",
            "weight_kg": 7.0,
            "recycling_facility_id": "F-REC-001"
        },
        {
            "material_type": "HDPE",
            "weight_kg": 6.0,
            "recycling_facility_id": "F-REC-002"
        }
    ],
    "gps_lat": 19.0728,
    "gps_lng": 72.8826
}

response = requests.post("http://localhost:8000/api/v1/segregate", json=segregation_data)
print(f"Status: {response.status_code}")
if response.status_code == 200:
    result = response.json()
    print(f"Parent Batch: {result['parent_batch_id']}")
    print(f"Children Count: {len(result['children'])}")
    for i, child in enumerate(result['children']):
        print(f"\n  Child {i+1}:")
        print(f"    Batch ID: {child['batch_id']}")
        print(f"    QR ID: {child['qr_id']}")
        print(f"    Material: {child['material_type']}")
        print(f"    Weight: {child['weight_kg']} kg")
        print(f"    QR Image: {'YES' if child.get('qr_image_base64') else 'NO'}")
        if child.get('qr_image_base64'):
            print(f"    QR Image Length: {len(child['qr_image_base64'])} characters")
else:
    print(f"Error: {response.text}")

print("\n" + "=" * 50)
print("TESTS COMPLETE")
print("=" * 50)
