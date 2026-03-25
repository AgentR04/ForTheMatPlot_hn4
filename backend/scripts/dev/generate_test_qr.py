"""
Generate a test QR code for collection to test the entire flow
"""
import qrcode
from PIL import Image
import os

# Create a simple bin ID for collection
bin_id = "BIN-TEST-001"

# Generate QR code
qr = qrcode.QRCode(
    version=1,
    error_correction=qrcode.constants.ERROR_CORRECT_L,
    box_size=10,
    border=4,
)
qr.add_data(bin_id)
qr.make(fit=True)

# Create image
img = qr.make_image(fill_color="black", back_color="white")

# Save to file
os.makedirs("static/qr", exist_ok=True)
output_path = "static/qr/TEST_BIN_QR.png"
img.save(output_path)

print("="*80)
print("TEST QR CODE GENERATED")
print("="*80)
print(f"\n📍 QR Code saved to: {output_path}")
print(f"\n📦 Bin ID: {bin_id}")
print("\n" + "="*80)
print("TESTING WORKFLOW:")
print("="*80)
print("\n1. COLLECTION PAGE:")
print(f"   - Upload the QR code from: {output_path}")
print(f"   - Or manually enter: {bin_id}")
print("   - This will log the collection event")
print("\n2. SEGREGATION PAGE:")
print("   - Feature 1: Receive at Segregation")
print(f"     - Scan/enter the same bin ID: {bin_id}")
print("   - Feature 2: Create Child Batches")
print(f"     - Enter parent batch ID: {bin_id}")
print("     - Add materials: PET (10kg), HDPE (5kg)")
print("     - This will generate NEW QR codes for each material")
print("\n3. RECYCLING PAGE:")
print("   - Feature 1: Receive at Recycling")
print("     - Scan the PET child batch QR (generated in step 2)")
print("   - Feature 2: Create Recycled Products")
print("     - Enter the PET child batch ID")
print("     - Add products: Recycled Pellets (8kg)")
print("     - This will generate NEW QR code for the product")
print("\n4. TRACE PAGE:")
print("   - Feature 1: Record Sale")
print("     - Scan the recycled product QR (generated in step 3)")
print("     - Enter buyer: ABC Manufacturing")
print("     - Weight: 8kg, Price: $100")
print("   - Feature 2: View Tracking")
print("     - Enter the recycled product batch ID")
print("     - See complete journey from collection to sale!")
print("\n" + "="*80)
print("\n✅ QR code is ready for testing!")
print(f"   Open: {os.path.abspath(output_path)}")
print("="*80)
