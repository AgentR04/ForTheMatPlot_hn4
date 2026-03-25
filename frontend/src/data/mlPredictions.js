/**
 * ML prediction records — YIELD_PREDICTOR, ANOMALY_DETECTOR, TRUST_SCORER
 * predicted_value vs actual_value shows model accuracy over time
 */
export const mlPredictions = [
  // Yield predictions (predicted_value = predicted yield %, actual_value = real yield %)
  { pred_id: 'ML-Y-001', batch_id: 'BCH-2025-D01', model_name: 'YIELD_PREDICTOR', predicted_value: 86.0, actual_value: 86.0,  material_type: 'PET',       timestamp: '2025-03-01T08:30:00Z' },
  { pred_id: 'ML-Y-002', batch_id: 'BCH-2025-D02', model_name: 'YIELD_PREDICTOR', predicted_value: 82.0, actual_value: 81.9,  material_type: 'HDPE',      timestamp: '2025-03-03T09:30:00Z' },
  { pred_id: 'ML-Y-003', batch_id: 'BCH-2025-D03', model_name: 'YIELD_PREDICTOR', predicted_value: 71.0, actual_value: 70.4,  material_type: 'MIXED',     timestamp: '2025-03-05T07:30:00Z' },
  { pred_id: 'ML-Y-004', batch_id: 'BCH-2025-D04', model_name: 'YIELD_PREDICTOR', predicted_value: 86.0, actual_value: 85.9,  material_type: 'PET',       timestamp: '2025-03-08T08:30:00Z' },
  { pred_id: 'ML-Y-005', batch_id: 'BCH-2025-D05', model_name: 'YIELD_PREDICTOR', predicted_value: 85.0, actual_value: 84.1,  material_type: 'EWASTE',    timestamp: '2025-03-10T10:30:00Z' },
  { pred_id: 'ML-Y-006', batch_id: 'BCH-2025-D06', model_name: 'YIELD_PREDICTOR', predicted_value: 90.0, actual_value: 90.0,  material_type: 'CARDBOARD', timestamp: '2025-03-06T08:00:00Z' },
  { pred_id: 'ML-Y-007', batch_id: 'BCH-2025-D07', model_name: 'YIELD_PREDICTOR', predicted_value: 82.0, actual_value: 82.1,  material_type: 'HDPE',      timestamp: '2025-03-12T09:30:00Z' },
  { pred_id: 'ML-Y-008', batch_id: 'BCH-2025-D08', model_name: 'YIELD_PREDICTOR', predicted_value: 86.0, actual_value: 85.8,  material_type: 'PET',       timestamp: '2025-03-14T08:30:00Z' },
  { pred_id: 'ML-Y-009', batch_id: 'BCH-2025-001', model_name: 'YIELD_PREDICTOR', predicted_value: 86.0, actual_value: 85.9,  material_type: 'PET',       timestamp: '2025-03-18T09:00:00Z' },
  { pred_id: 'ML-Y-010', batch_id: 'BCH-2025-006', model_name: 'YIELD_PREDICTOR', predicted_value: 82.0, actual_value: 82.6,  material_type: 'HDPE',      timestamp: '2025-03-16T10:00:00Z' },

  // Anomaly detections (predicted_value = anomaly probability 0–1)
  { pred_id: 'ML-A-001', batch_id: 'BCH-2025-003', model_name: 'ANOMALY_DETECTOR', predicted_value: 0.87, actual_value: 1,    material_type: 'MIXED',  timestamp: '2025-03-23T11:30:00Z' },
  { pred_id: 'ML-A-002', batch_id: 'BCH-2025-007', model_name: 'ANOMALY_DETECTOR', predicted_value: 0.91, actual_value: 1,    material_type: 'MIXED',  timestamp: '2025-03-23T12:15:00Z' },
  { pred_id: 'ML-A-003', batch_id: 'BCH-2025-011', model_name: 'ANOMALY_DETECTOR', predicted_value: 0.78, actual_value: 1,    material_type: 'PET',    timestamp: '2025-03-23T14:45:00Z' },
  { pred_id: 'ML-A-004', batch_id: 'BCH-2025-D03', model_name: 'ANOMALY_DETECTOR', predicted_value: 0.82, actual_value: 1,    material_type: 'MIXED',  timestamp: '2025-03-05T14:00:00Z' },
  { pred_id: 'ML-A-005', batch_id: 'BCH-2025-004', model_name: 'ANOMALY_DETECTOR', predicted_value: 0.12, actual_value: 0,    material_type: 'PET',    timestamp: '2025-03-17T07:00:00Z' },

  // Trust scores (predicted_value = trust score 0–100)
  { pred_id: 'ML-T-001', batch_id: 'BCH-2025-001', model_name: 'TRUST_SCORER', predicted_value: 88, actual_value: null, material_type: 'PET',       timestamp: '2025-03-18T08:35:00Z' },
  { pred_id: 'ML-T-002', batch_id: 'BCH-2025-002', model_name: 'TRUST_SCORER', predicted_value: 91, actual_value: null, material_type: 'HDPE',      timestamp: '2025-03-19T10:05:00Z' },
  { pred_id: 'ML-T-003', batch_id: 'BCH-2025-003', model_name: 'TRUST_SCORER', predicted_value: 74, actual_value: null, material_type: 'MIXED',     timestamp: '2025-03-20T07:20:00Z' },
  { pred_id: 'ML-T-004', batch_id: 'BCH-2025-004', model_name: 'TRUST_SCORER', predicted_value: 94, actual_value: null, material_type: 'PET',       timestamp: '2025-03-17T06:05:00Z' },
  { pred_id: 'ML-T-005', batch_id: 'BCH-2025-005', model_name: 'TRUST_SCORER', predicted_value: 79, actual_value: null, material_type: 'EWASTE',    timestamp: '2025-03-23T13:05:00Z' },
]

export const getPredictionsByBatch = (batchId) =>
  mlPredictions.filter((p) => p.batch_id === batchId)

export const getAnomalyPredictions = () =>
  mlPredictions.filter((p) => p.model_name === 'ANOMALY_DETECTOR')

/** Model accuracy across completed batches (for dashboard stat) */
export const yieldModelAccuracy = (() => {
  const yieldPreds = mlPredictions.filter(
    (p) => p.model_name === 'YIELD_PREDICTOR' && p.actual_value !== null
  )
  const totalError = yieldPreds.reduce(
    (acc, p) => acc + Math.abs(p.predicted_value - p.actual_value), 0
  )
  return (100 - totalError / yieldPreds.length).toFixed(1)
})()
