import { useState } from 'react';

const SegregationPage = () => {
  const [step, setStep] = useState(1); // 1: Scan QR, 2: Enter splits
  const [parentQrId, setParentQrId] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [splits, setSplits] = useState([
    { material_type: 'PET', weight_kg: '', recycling_facility_id: 'F-REC-001' }
  ]);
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

  const addSplit = () => {
    setSplits([...splits, { material_type: 'HDPE', weight_kg: '', recycling_facility_id: 'F-REC-002' }]);
  };

  const removeSplit = (index) => {
    setSplits(splits.filter((_, i) => i !== index));
  };

  const updateSplit = (index, field, value) => {
    const newSplits = [...splits];
    newSplits[index][field] = value;
    setSplits(newSplits);
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    // In production, AI would extract QR from photo
    if (photo) {
      alert('AI would extract QR ID from photo. For now, using manual entry.');
    }
    setStep(2);
  };

  const handleSegregationSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = {
        parent_qr_id: parentQrId,
        worker_id: 'W-002',
        facility_id: 'F-SEG-001',
        splits: splits.map(s => ({
          ...s,
          weight_kg: parseFloat(s.weight_kg)
        })),
        gps_lat: 19.0728,
        gps_lng: 72.8826
      };

      const response = await fetch('http://localhost:8000/api/v1/segregate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail?.message || 'Failed to segregate batch');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to segregate batch');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container p-6">
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Segregation - Split Batch by Material
      </h1>

      {!result ? (
        <>
          {step === 1 ? (
            <form onSubmit={handleScanSubmit} className="card" style={{maxWidth: '600px'}}>
              <div style={{
                backgroundColor: '#f3e8ff',
                border: '2px solid #d8b4fe',
                borderRadius: '0.5rem',
                padding: '1rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{fontWeight: '600', color: '#6b21a8', marginBottom: '0.5rem'}}>
                  📸 Step 1: Scan QR-A from Collection
                </h4>
                <p style={{fontSize: '0.875rem', color: '#7c3aed', lineHeight: '1.5'}}>
                  Scan the QR code that was generated during collection (QR-A)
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
                  📸 Scan QR-A (Photo)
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
                  ✍️ Enter QR-A ID Manually
                </label>
                <input
                  type="text"
                  value={parentQrId}
                  onChange={(e) => setParentQrId(e.target.value)}
                  placeholder="QR-COLLECTION-20240325-0001"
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
                  backgroundColor: '#9333ea',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Next: Enter Material Splits →
              </button>
            </form>
          ) : (
            <form onSubmit={handleSegregationSubmit} className="card" style={{maxWidth: '800px'}}>
              <div style={{
                backgroundColor: '#f3e8ff',
                border: '2px solid #d8b4fe',
                borderRadius: '0.5rem',
                padding: '1rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{fontWeight: '600', color: '#6b21a8', marginBottom: '0.5rem'}}>
                  ✂️ Step 2: Enter Material Splits
                </h4>
                <p style={{fontSize: '0.875rem', color: '#7c3aed'}}>
                  Scanning: <strong>{parentQrId}</strong>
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

              <h3 style={{fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem'}}>
                Material Splits
              </h3>

              {splits.map((split, index) => (
                <div key={index} style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  padding: '1rem',
                  marginBottom: '1rem',
                  backgroundColor: '#fafafa'
                }}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem'}}>
                    <strong>Split {index + 1}</strong>
                    {splits.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSplit(index)}
                        style={{
                          backgroundColor: '#ef4444',
                          color: 'white',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '0.25rem',
                          border: 'none',
                          fontSize: '0.875rem',
                          cursor: 'pointer'
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{marginBottom: '0.75rem'}}>
                    <label style={{display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem'}}>
                      Material Type
                    </label>
                    <select
                      value={split.material_type}
                      onChange={(e) => updateSplit(index, 'material_type', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #d1d5db',
                        borderRadius: '0.375rem'
                      }}
                      required
                    >
                      <option value="PET">PET</option>
                      <option value="HDPE">HDPE</option>
                      <option value="CARDBOARD">CARDBOARD</option>
                      <option value="EWASTE">E-WASTE</option>
                    </select>
                  </div>

                  <div style={{marginBottom: '0.75rem'}}>
                    <label style={{display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem'}}>
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      value={split.weight_kg}
                      onChange={(e) => updateSplit(index, 'weight_kg', e.target.value)}
                      step="0.1"
                      min="0"
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #d1d5db',
                        borderRadius: '0.375rem'
                      }}
                      required
                    />
                  </div>

                  <div>
                    <label style={{display: 'block', fontSize: '0.875rem', marginBottom: '0.25rem'}}>
                      Recycling Facility
                    </label>
                    <select
                      value={split.recycling_facility_id}
                      onChange={(e) => updateSplit(index, 'recycling_facility_id', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #d1d5db',
                        borderRadius: '0.375rem'
                      }}
                      required
                    >
                      <option value="F-REC-001">Turbhe PET Recycling Plant</option>
                      <option value="F-REC-002">Taloja HDPE Plant</option>
                    </select>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addSplit}
                style={{
                  width: '100%',
                  backgroundColor: '#10b981',
                  color: 'white',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
              >
                + Add Another Material Split
              </button>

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
                    backgroundColor: loading ? '#9ca3af' : '#9333ea',
                    color: 'white',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.5rem',
                    border: 'none',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: loading ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? 'Generating QRs...' : '✂️ Complete Segregation & Generate QRs'}
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        <div style={{maxWidth: '900px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem'
          }}>
            ✓ Batch segregated successfully! {result.children.length} NEW QR codes generated.
          </div>

          <h2 style={{fontSize: '1.5rem', fontWeight: '600', marginBottom: '1rem'}}>
            Generated QR Codes (Print & Attach to Each Material)
          </h2>

          <div style={{display: 'grid', gap: '1.5rem'}}>
            {result.children.map((child, index) => (
              <div key={index} className="card" style={{backgroundColor: '#fafafa'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem'}}>
                  <div>
                    <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem'}}>
                      {child.material_type} - {child.weight_kg} kg
                    </h3>
                    <p style={{fontSize: '0.875rem', color: '#6b7280'}}>
                      Facility: {child.assigned_facility}
                    </p>
                  </div>
                  <span style={{
                    backgroundColor: '#9333ea',
                    color: 'white',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '0.25rem',
                    fontSize: '0.75rem',
                    fontWeight: '600'
                  }}>
                    QR-{String.fromCharCode(66 + index)}
                  </span>
                </div>

                <div style={{textAlign: 'center', marginBottom: '1rem', backgroundColor: 'white', padding: '1rem', borderRadius: '0.5rem'}}>
                  <img 
                    src={`data:image/png;base64,${child.qr_image_base64}`}
                    alt={`QR Code for ${child.material_type}`}
                    style={{maxWidth: '250px', margin: '0 auto'}}
                  />
                </div>

                <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
                  <p><strong>Batch ID:</strong> {child.batch_id}</p>
                  <p><strong>QR ID:</strong> {child.qr_id}</p>
                  <p style={{marginTop: '0.5rem', color: '#2563eb'}}>
                    📱 Scan this QR at recycling center
                  </p>
                </div>

                <button
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = `data:image/png;base64,${child.qr_image_base64}`;
                    link.download = `${child.qr_id}.png`;
                    link.click();
                  }}
                  style={{
                    width: '100%',
                    backgroundColor: '#2563eb',
                    color: 'white',
                    padding: '0.5rem',
                    borderRadius: '0.375rem',
                    border: 'none',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    marginTop: '1rem'
                  }}
                >
                  📥 Download QR Code
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={() => {
              setResult(null);
              setParentQrId('');
              setPhoto(null);
              setPhotoPreview(null);
              setStep(1);
              setSplits([{ material_type: 'PET', weight_kg: '', recycling_facility_id: 'F-REC-001' }]);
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
              marginTop: '1.5rem'
            }}
          >
            Segregate Another Batch
          </button>
        </div>
      )}
    </div>
  );
};

export default SegregationPage;
