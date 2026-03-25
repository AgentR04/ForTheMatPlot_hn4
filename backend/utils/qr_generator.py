import qrcode
import json
import base64
from io import BytesIO
import os

def generate_qr(payload: dict, qr_id: str) -> tuple[str, bytes]:
    """
    Generate QR code PNG from payload
    Returns (base64_string, raw_bytes)
    """
    # Encode payload as JSON
    payload_json = json.dumps(payload)
    
    # Generate QR code
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(payload_json)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Save to bytes
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    raw_bytes = buffer.getvalue()
    
    # Save to file
    os.makedirs("static/qr", exist_ok=True)
    with open(f"static/qr/{qr_id}.png", "wb") as f:
        f.write(raw_bytes)
    
    # Convert to base64
    base64_string = base64.b64encode(raw_bytes).decode('utf-8')
    
    return (base64_string, raw_bytes)
