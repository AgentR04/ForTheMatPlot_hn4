/**
 * Process event timeline — tracks each stage transition per batch
 * event_type: INTAKE_SCAN | SEGREGATION | PROCESSING_START | PROCESSING_END | QC_PASS | QC_FAIL | DISPATCH
 */
export const processEvents = [
  // BCH-2025-001 (PET, QC stage)
  { event_id: 'EVT-001-01', batch_id: 'BCH-2025-001', event_type: 'INTAKE_SCAN',      input_weight: 320, output_weight: 320, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-18T08:30:00Z', operator_id: 'WRK-002' },
  { event_id: 'EVT-001-02', batch_id: 'BCH-2025-001', event_type: 'SEGREGATION',      input_weight: 320, output_weight: 308, loss_pct: 3.75, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-18T14:00:00Z', operator_id: 'WRK-003' },
  { event_id: 'EVT-001-03', batch_id: 'BCH-2025-001', event_type: 'PROCESSING_START', input_weight: 308, output_weight: null, loss_pct: null, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-19T09:00:00Z', operator_id: 'WRK-003' },
  { event_id: 'EVT-001-04', batch_id: 'BCH-2025-001', event_type: 'PROCESSING_END',   input_weight: 308, output_weight: 278, loss_pct: 9.74, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-21T17:00:00Z', operator_id: 'WRK-003' },
  { event_id: 'EVT-001-05', batch_id: 'BCH-2025-001', event_type: 'QC_PASS',          input_weight: 278, output_weight: 275, loss_pct: 1.08, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-22T14:10:00Z', operator_id: 'WRK-004' },

  // BCH-2025-002 (HDPE, PROCESSING)
  { event_id: 'EVT-002-01', batch_id: 'BCH-2025-002', event_type: 'INTAKE_SCAN',      input_weight: 210, output_weight: 210, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-19T10:00:00Z', operator_id: 'WRK-001' },
  { event_id: 'EVT-002-02', batch_id: 'BCH-2025-002', event_type: 'SEGREGATION',      input_weight: 210, output_weight: 203, loss_pct: 3.33, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-20T08:00:00Z', operator_id: 'WRK-002' },
  { event_id: 'EVT-002-03', batch_id: 'BCH-2025-002', event_type: 'PROCESSING_START', input_weight: 203, output_weight: null, loss_pct: null, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-23T09:45:00Z', operator_id: 'WRK-003' },

  // BCH-2025-003 (MIXED, SEGREGATED — anomaly)
  { event_id: 'EVT-003-01', batch_id: 'BCH-2025-003', event_type: 'INTAKE_SCAN',      input_weight: 180, output_weight: 180, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-20T07:15:00Z', operator_id: 'WRK-001' },
  { event_id: 'EVT-003-02', batch_id: 'BCH-2025-003', event_type: 'SEGREGATION',      input_weight: 180, output_weight: 155, loss_pct: 13.9, anomaly_flag: true, anomaly_reason: 'SEGREGATION_MISMATCH', timestamp: '2025-03-23T11:20:00Z', operator_id: 'WRK-002' },

  // BCH-2025-007 (MIXED, PROCESSING — EXCESSIVE_LOSS anomaly)
  { event_id: 'EVT-007-01', batch_id: 'BCH-2025-007', event_type: 'INTAKE_SCAN',      input_weight: 230, output_weight: 230, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-21T08:00:00Z', operator_id: 'WRK-001' },
  { event_id: 'EVT-007-02', batch_id: 'BCH-2025-007', event_type: 'SEGREGATION',      input_weight: 230, output_weight: 218, loss_pct: 5.2, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-22T07:00:00Z', operator_id: 'WRK-002' },
  { event_id: 'EVT-007-03', batch_id: 'BCH-2025-007', event_type: 'PROCESSING_START', input_weight: 218, output_weight: null, loss_pct: null, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-23T08:00:00Z', operator_id: 'WRK-003' },

  // BCH-2025-D01 (PET, DISPATCHED)
  { event_id: 'EVT-D01-01', batch_id: 'BCH-2025-D01', event_type: 'INTAKE_SCAN',      input_weight: 500, output_weight: 500, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-01T08:00:00Z', operator_id: 'WRK-001' },
  { event_id: 'EVT-D01-02', batch_id: 'BCH-2025-D01', event_type: 'SEGREGATION',      input_weight: 500, output_weight: 481, loss_pct: 3.8, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-02T10:00:00Z', operator_id: 'WRK-002' },
  { event_id: 'EVT-D01-03', batch_id: 'BCH-2025-D01', event_type: 'PROCESSING_START', input_weight: 481, output_weight: null, loss_pct: null, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-03T09:00:00Z', operator_id: 'WRK-003' },
  { event_id: 'EVT-D01-04', batch_id: 'BCH-2025-D01', event_type: 'PROCESSING_END',   input_weight: 481, output_weight: 437, loss_pct: 9.1, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-06T17:00:00Z', operator_id: 'WRK-003' },
  { event_id: 'EVT-D01-05', batch_id: 'BCH-2025-D01', event_type: 'QC_PASS',          input_weight: 437, output_weight: 430, loss_pct: 1.6, anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-07T12:00:00Z', operator_id: 'WRK-004' },
  { event_id: 'EVT-D01-06', batch_id: 'BCH-2025-D01', event_type: 'DISPATCH',         input_weight: 430, output_weight: 430, loss_pct: 0,   anomaly_flag: false, anomaly_reason: null, timestamp: '2025-03-07T17:00:00Z', operator_id: 'WRK-005' },
]

export const getEventsByBatch = (batchId) =>
  processEvents.filter((e) => e.batch_id === batchId)

export const eventTypeLabel = {
  INTAKE_SCAN:      'Intake Scan',
  SEGREGATION:      'Segregation',
  PROCESSING_START: 'Processing Start',
  PROCESSING_END:   'Processing Complete',
  QC_PASS:          'QC Passed',
  QC_FAIL:          'QC Failed',
  DISPATCH:         'Dispatched',
}
