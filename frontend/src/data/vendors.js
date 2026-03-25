/**
 * Vendor master data — 5 collection partners
 * trust_score reflects weighted history of weight accuracy, contamination rate, timeliness
 */
export const vendors = [
  {
    vendor_id: 'VND-001',
    name: 'Rajan Traders',
    location: 'Narela, Delhi',
    gps_lat: 28.8534,
    gps_lng: 77.0850,
    contact: 'Rajan Kumar',
    phone: '+91-98110-12345',
    material_types: ['PET', 'HDPE'],
    trust_score: 88,
    total_collected_kg: 12400,
    avg_contamination_pct: 3.2,
    on_time_pct: 92,
    active: true,
  },
  {
    vendor_id: 'VND-002',
    name: 'Mehta Scrap',
    location: 'Mayapuri, Delhi',
    gps_lat: 28.6362,
    gps_lng: 77.1022,
    contact: 'Suresh Mehta',
    phone: '+91-98100-67890',
    material_types: ['PET', 'MIXED', 'CARDBOARD'],
    trust_score: 74,
    total_collected_kg: 9800,
    avg_contamination_pct: 6.8,
    on_time_pct: 81,
    active: true,
  },
  {
    vendor_id: 'VND-003',
    name: 'Anand Recyclers',
    location: 'Okhla Phase II, Delhi',
    gps_lat: 28.5384,
    gps_lng: 77.2701,
    contact: 'Anand Verma',
    phone: '+91-99990-33221',
    material_types: ['HDPE', 'EWASTE'],
    trust_score: 91,
    total_collected_kg: 7200,
    avg_contamination_pct: 2.1,
    on_time_pct: 96,
    active: true,
  },
  {
    vendor_id: 'VND-004',
    name: 'Priya Waste Co.',
    location: 'Tughlaqabad, Delhi',
    gps_lat: 28.5013,
    gps_lng: 77.2747,
    contact: 'Priya Sharma',
    phone: '+91-97110-55678',
    material_types: ['MIXED', 'CARDBOARD'],
    trust_score: 62,
    total_collected_kg: 4100,
    avg_contamination_pct: 11.4,
    on_time_pct: 70,
    active: true,
  },
  {
    vendor_id: 'VND-005',
    name: 'Delhi Plastics Hub',
    location: 'Wazirpur, Delhi',
    gps_lat: 28.7085,
    gps_lng: 77.1664,
    contact: 'Mohammed Rafi',
    phone: '+91-98989-11223',
    material_types: ['PET', 'HDPE', 'MIXED'],
    trust_score: 79,
    total_collected_kg: 6600,
    avg_contamination_pct: 5.5,
    on_time_pct: 86,
    active: true,
  },
]

export const getVendorById = (id) => vendors.find((v) => v.vendor_id === id)

export const vendorTrustColor = (score) => {
  if (score >= 85) return 'var(--success)'
  if (score >= 70) return 'var(--amber)'
  return 'var(--danger)'
}
