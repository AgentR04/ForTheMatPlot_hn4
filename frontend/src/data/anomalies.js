/**
 * Detailed anomaly records for Anomaly Review page
 * status: UNREVIEWED | UNDER_REVIEW | RESOLVED
 * 2 unreviewed, 1 under review, 5 resolved
 *
 * Demo-only fields (optional; merged from sessionStorage on the Anomalies page):
 *   escalated_to_audit — true after manager clicks “Escalate to audit”
 *   audit_escalated_at — ISO timestamp for that action
 */

const MATERIAL_BASELINES = {
  PET:       { min_loss: 8,  max_loss: 14, min_processing_mins: 45 },
  HDPE:      { min_loss: 10, max_loss: 18, min_processing_mins: 60 },
  MIXED:     { min_loss: 18, max_loss: 29, min_processing_mins: 50 },
  EWASTE:    { min_loss: 12, max_loss: 20, min_processing_mins: 90 },
  CARDBOARD: { min_loss: 5,  max_loss: 10, min_processing_mins: 30 },
}

export const anomalies = [
  {
    id: 'ANM-001',
    batch_id: 'BCH-2025-003',
    material_type: 'MIXED',
    vendor_id: 'VND-002',
    vendor_name: 'Mehta Scrap',
    status: 'UNREVIEWED',
    created_at: '2025-03-23T11:20:00Z',
    resolved_at: null,
    resolved_by: null,
    flags: ['SEGREGATION_MISMATCH'],
    intake_weight: 180,
    output_weight: 155,
    loss_kg: 25,
    loss_pct: 13.9,
    processing_time_mins: 52,
    llm_explanation:
      'This batch shows child weights of 155 kg against a parent weight of 180 kg — a 13.9% drop during segregation alone. For MIXED material, segregation loss is typically 5–8%. The 25 kg gap suggests either an uncounted sub-batch was separated and not logged, or material was diverted before the segregation weighbridge reading. Recommend physical audit of segregation bay records.',
  },
  {
    id: 'ANM-002',
    batch_id: 'BCH-2025-007',
    material_type: 'MIXED',
    vendor_id: 'VND-004',
    vendor_name: 'Priya Waste Co.',
    status: 'UNREVIEWED',
    created_at: '2025-03-23T12:00:00Z',
    resolved_at: null,
    resolved_by: null,
    flags: ['EXCESSIVE_LOSS', 'PROCESSING_TOO_FAST'],
    intake_weight: 230,
    output_weight: 176,
    loss_kg: 54,
    loss_pct: 23.5,
    processing_time_mins: 18,
    llm_explanation:
      'This batch shows a loss of 23.5%, significantly higher than the MIXED baseline of 18–29%. The processing time was 18 minutes, well below the minimum of 50 minutes for this material type. This combination suggests the batch may have been partially diverted before processing was completed. The vendor, Priya Waste Co., has a historically high contamination rate (11.4%), but this alone does not explain the speed anomaly.',
  },
  {
    id: 'ANM-003',
    batch_id: 'BCH-2025-011',
    material_type: 'PET',
    vendor_id: 'VND-005',
    vendor_name: 'Delhi Plastics Hub',
    status: 'UNDER_REVIEW',
    created_at: '2025-03-23T14:30:00Z',
    resolved_at: null,
    resolved_by: null,
    flags: ['VENDOR_QUALITY_ANOMALY'],
    intake_weight: 345,
    output_weight: 298,
    loss_kg: 47,
    loss_pct: 13.6,
    processing_time_mins: 68,
    llm_explanation:
      'Contamination for this batch from Delhi Plastics Hub was measured at 12.3%, more than double their historical average of 5.5%. While the loss percentage of 13.6% is within the PET baseline (8–14%), the unusually high contamination suggests a possible change in source material or mixing with lower-grade feedstock. Processing time was normal. Recommend vendor review meeting.',
  },
  {
    id: 'ANM-004',
    batch_id: 'BCH-2025-D03',
    material_type: 'MIXED',
    vendor_id: 'VND-004',
    vendor_name: 'Priya Waste Co.',
    status: 'RESOLVED',
    created_at: '2025-03-12T16:00:00Z',
    resolved_at: '2025-03-14T10:30:00Z',
    resolved_by: 'Anil Kapoor',
    flags: ['EXCESSIVE_LOSS'],
    intake_weight: 260,
    output_weight: 183,
    loss_kg: 77,
    loss_pct: 29.6,
    processing_time_mins: 55,
    llm_explanation:
      'High loss attributed to contaminated source material. Vendor confirmed collection from an unsorted municipal bin. Loss within acceptable range after accounting for contamination correction. Cleared after physical verification.',
  },
  {
    id: 'ANM-005',
    batch_id: 'BCH-2025-X01',
    material_type: 'PET',
    vendor_id: 'VND-001',
    vendor_name: 'Rajan Traders',
    status: 'RESOLVED',
    created_at: '2025-03-08T09:00:00Z',
    resolved_at: '2025-03-09T11:15:00Z',
    resolved_by: 'Deepak Verma',
    flags: ['IMPOSSIBLE_WEIGHT_GAIN'],
    intake_weight: 410,
    output_weight: 418,
    loss_kg: -8,
    loss_pct: -1.95,
    processing_time_mins: 72,
    llm_explanation:
      'Output exceeded input by 8 kg. Investigation revealed a calibration error on weighbridge B-02. After recalibration, corrected output was 398 kg (2.9% loss). Weighbridge service log updated.',
  },
  {
    id: 'ANM-006',
    batch_id: 'BCH-2025-X02',
    material_type: 'HDPE',
    vendor_id: 'VND-003',
    vendor_name: 'Anand Recyclers',
    status: 'RESOLVED',
    created_at: '2025-03-05T14:20:00Z',
    resolved_at: '2025-03-06T09:00:00Z',
    resolved_by: 'Anil Kapoor',
    flags: ['PROCESSING_TOO_FAST'],
    intake_weight: 190,
    output_weight: 162,
    loss_kg: 28,
    loss_pct: 14.7,
    processing_time_mins: 25,
    llm_explanation:
      'Processing time of 25 minutes was below the 60-minute HDPE baseline. Operator confirmed batch was pre-sorted by vendor, skipping one washing cycle. Quality passed QC. Documented as a process exception.',
  },
  {
    id: 'ANM-007',
    batch_id: 'BCH-2025-X03',
    material_type: 'EWASTE',
    vendor_id: 'VND-003',
    vendor_name: 'Anand Recyclers',
    status: 'RESOLVED',
    created_at: '2025-03-02T10:45:00Z',
    resolved_at: '2025-03-03T16:20:00Z',
    resolved_by: 'Deepak Verma',
    flags: ['VENDOR_QUALITY_ANOMALY', 'EXCESSIVE_LOSS'],
    intake_weight: 120,
    output_weight: 84,
    loss_kg: 36,
    loss_pct: 30.0,
    processing_time_mins: 110,
    llm_explanation:
      'E-waste batch had 30% loss and contamination 3× vendor average. Source was a mixed electronics lot with high non-recoverable content. Vendor has been notified of new acceptance criteria. No fraud suspected.',
  },
  {
    id: 'ANM-008',
    batch_id: 'BCH-2025-X04',
    material_type: 'CARDBOARD',
    vendor_id: 'VND-002',
    vendor_name: 'Mehta Scrap',
    status: 'RESOLVED',
    created_at: '2025-02-28T08:30:00Z',
    resolved_at: '2025-03-01T10:00:00Z',
    resolved_by: 'Anil Kapoor',
    flags: ['EXCESSIVE_LOSS'],
    intake_weight: 380,
    output_weight: 312,
    loss_kg: 68,
    loss_pct: 17.9,
    processing_time_mins: 35,
    llm_explanation:
      'Cardboard batch showed 17.9% loss against a 5–10% baseline. Moisture content was 22% at intake due to rain exposure during transport. After drying adjustment, effective dry weight was consistent with expected yield. Process documented.',
  },
]

export const ANOMALY_FLAG_META = {
  EXCESSIVE_LOSS:         { label: 'Excessive Loss',         color: 'var(--danger)',   severity: 'high' },
  IMPOSSIBLE_WEIGHT_GAIN: { label: 'Impossible Weight Gain', color: '#991B1B',         severity: 'critical' },
  PROCESSING_TOO_FAST:    { label: 'Processing Too Fast',    color: 'var(--amber)',    severity: 'medium' },
  SEGREGATION_MISMATCH:   { label: 'Segregation Mismatch',   color: '#EA580C',         severity: 'medium' },
  VENDOR_QUALITY_ANOMALY: { label: 'Vendor Quality Anomaly', color: 'var(--amber)',    severity: 'medium' },
}

export const getAnomaliesByStatus = (status) =>
  anomalies.filter((a) => a.status === status)

export const MATERIAL_BASELINES_DATA = MATERIAL_BASELINES
