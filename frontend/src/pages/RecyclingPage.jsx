import { useState } from 'react';

const RecyclingPage = () => {
  const [step, setStep] = useState(1); // 1: Scan QR, 2: Enter output weight
  const [qrId, setQrId] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [outputWeight, setOutputWeight] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoCapture = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    // In production, AI would extract QR from photo
    if (photo) {
      alert('AI would extract QR ID from photo. For now, using manual entry.');
    }
    setStep(2);
  };

  const handleRecyclingSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = {
        qr_id: qrId,
        worker_id: 'W-003',
        facility_id: 'F-REC-001',
        output_weight_kg: parseFloat(outputWeight),
        gps_lat: 19.0728,
        gps_lng: 73.0123
      };

      const response = await fetch('http://localhost:8000/api/v1/recycling/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail?.message || 'Failed to complete recycling');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to complete recycling');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container p-6">
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Recycling - Complete Process
      </h1>

      {!result ? (
        <>
          {step === 1 ? (
            <form onSubmit={handleScanSubmit} className="card" style={{maxWidth: '600px'}}>
              <div style={{
                backgroundColor: '#dbeafe',
                border: '2px solid #93c5fd',
                borderRadius: '0.5rem',
                padding: '1rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{fontWeight: '600', color: '#1e40af', marginBottom: '0.5rem'}}>
                  📸 Step 1: Scan QR-B/C from Segregation
                </h4>
                <p style={{fontSize: '0.875rem', color: '#1e3a8a', lineHeight: '1.5'}}>
                  Scan the QR code attached to the segregated material batch
                </p>
              </div>

              {error && (
                <div style={{
                  backgroundColor: '#fee2e2',
                  color: '#dc2626',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  marginBottom: '1rem'
                }}>
                  {error}
                </div>
              )}

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  📸 Scan QR-B/C (Photo)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoCapture}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    marginBottom: '0.5rem'
                  }}
                />
                {photoPreview && (
                  <div style={{marginTop: '1rem', textAlign: 'center'}}>
                    <img src={photoPreview} alt="QR Preview" style={{maxWidth: '200px', borderRadius: '0.5rem'}} />
                  </div>
                )}
              </div>

              <div style={{
                textAlign: 'center',
                margin: '1rem 0',
                color: '#6b7280',
                fontSize: '0.875rem'
              }}>
                OR
              </div>

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  ✍️ Enter QR ID Manually
                </label>
                <input
                  type="text"
                  value={qrId}
                  onChange={(e) => setQrId(e.target.value)}
                  placeholder="QR-SEGREGATED-20240325-0001"
                  style={{
                    width: '100%',
                    padding: '0.5rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem'
                  }}
                  required
                />
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Next: Enter Output Weight →
              </button>
            </form>
          ) : (
            <form onSubmit={handleRecyclingSubmit} className="card" style={{maxWidth: '600px'}}>
              <div style={{
                backgroundColor: '#dbeafe',
                border: '2px solid #93c5fd',
                borderRadius: '0.5rem',
                padding: '1rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{fontWeight: '600', color: '#1e40af', marginBottom: '0.5rem'}}>
                  ♻️ Step 2: Enter Recycling Output
                </h4>
                <p style={{fontSize: '0.875rem', color: '#1e3a8a'}}>
                  Processing: <strong>{qrId}</strong>
                </p>
              </div>

              {error && (
                <div style={{
                  backgroundColor: '#fee2e2',
                  color: '#dc2626',
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  marginBottom: '1rem'
                }}>
                  {error}
                </div>
              )}

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Output Weight After Recycling (kg)
                </label>
                <input
                  type="number"
                  value={outputWeight}
                  onChange={(e) => setOutputWeight(e.target.value)}
                  step="0.1"
                  min="0"
                  placeholder="e.g., 6.5"
                  style={{
                    width: '100%',
                    padding: '0.5rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem'
                  }}
                  required
                />
                <p style={{fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem'}}>
                  Enter the weight of recycled material after processing
                </p>
              </div>

              <div style={{display: 'flex', gap: '0.5rem'}}>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  style={{
                    flex: 1,
                    backgroundColor: '#6b7280',
                    color: 'white',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.5rem',
                    border: 'none',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  ← Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    flex: 2,
                    backgroundColor: loading ? '#9ca3af' : '#3b82f6',
                    color: 'white',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.5rem',
                    border: 'none',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: loading ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? 'Processing...' : '♻️ Complete Recycling'}
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        <div style={{maxWidth: '600px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem'
          }}>
            ✓ Recycling completed successfully! Material is now ready for product creation.
          </div>

          <div className="card">
            <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
              Recycling Summary
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {result.batch_id}</p>
              <p><strong>QR ID:</strong> {result.qr_id}</p>
              <p><strong>Status:</strong> <span style={{color: '#16a34a', fontWeight: '600'}}>{result.status}</span></p>
              <p><strong>Weight Loss:</strong> {result.loss_pct.toFixed(2)}%</p>
              {result.anomaly_flag && (
                <div style={{
                  backgroundColor: '#fef3c7',
                  border: '1px solid #fbbf24',
                  padding: '0.75rem',
                  borderRadius: '0.375rem',
                  marginTop: '0.75rem'
                }}>
                  <p style={{color: '#92400e', fontWeight: '600'}}>
                    ⚠ Anomaly Detected
                  </p>
                  <p style={{color: '#92400e', fontSize: '0.875rem'}}>
                    {result.anomaly_reason}
                  </p>
                </div>
              )}
              {result.parent_qr_retired && (
                <div style={{
                  backgroundColor: '#dbeafe',
                  border: '1px solid #60a5fa',
                  padding: '0.75rem',
                  borderRadius: '0.375rem',
                  marginTop: '0.75rem'
                }}>
                  <p style={{color: '#1e40af', fontWeight: '600'}}>
                    ✓ Parent QR Retired
                  </p>
                  <p style={{color: '#1e40af', fontSize: '0.875rem'}}>
                    {result.parent_qr_id} - All sibling batches completed
                  </p>
                </div>
              )}
            </div>
          </div>

          <div style={{
            backgroundColor: '#f0f9ff',
            border: '1px solid #bae6fd',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginTop: '1rem'
          }}>
            <p style={{fontSize: '0.875rem', color: '#0c4a6e'}}>
              <strong>Next Step:</strong> Use this recycled material to create a product and generate QR-D
            </p>
          </div>

          <button
            onClick={() => {
              setResult(null);
              setQrId('');
              setOutputWeight('');
              setPhoto(null);
              setPhotoPreview(null);
              setStep(1);
            }}
            style={{
              width: '100%',
              backgroundColor: '#4b5563',
              color: 'white',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              border: 'none',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: 'pointer',
              marginTop: '1rem'
            }}
          >
            Process Another Batch
          </button>
        </div>
      )}
    </div>
  );
};

export default RecyclingPage;
