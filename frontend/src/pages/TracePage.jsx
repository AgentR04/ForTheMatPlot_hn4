import { useState, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const TracePage = () => {
  // Feature selection
  const [activeFeature, setActiveFeature] = useState('sale'); // 'sale' or 'track'
  
  // Sale recording state
  const [cameraStream, setCameraStream] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [inputMode, setInputMode] = useState('camera');
  const [batchId, setBatchId] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [price, setPrice] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [saleResult, setSaleResult] = useState(null);
  
  // Tracking state
  const [trackBatchId, setTrackBatchId] = useState('');
  const [trackingResult, setTrackingResult] = useState(null);
  
  // Common state
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Cleanup camera on unmount
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' }
      });
      setCameraStream(stream);
      setShowCamera(true);
    } catch (err) {
      setError('Camera access denied: ' + err.message);
    }
  };

  const capturePhoto = () => {
    const video = document.getElementById('camera-video-trace');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    
    canvas.toBlob(async (blob) => {
      const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' });
      
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      setShowCamera(false);
      
      await processPhoto(file, canvas.toDataURL('image/jpeg'));
    }, 'image/jpeg');
  };

  const processPhoto = async (file, dataUrl) => {
    setPhotoPreview(dataUrl);
    setProcessing(true);
    setError('');

    try {
      const html5QrCode = new Html5Qrcode("reader-trace");
      const decodedText = await html5QrCode.scanFile(file, false);
      
      console.log('QR Code decoded (raw):', decodedText);
      
      // Parse QR data - handle both JSON and plain text
      let extractedBatchId;
      try {
        const parsed = JSON.parse(decodedText);
        console.log('Parsed QR JSON:', parsed);
        extractedBatchId = parsed.batch_id || parsed.qr_id || decodedText;
      } catch {
        // Not JSON, use as-is
        extractedBatchId = decodedText;
      }

      console.log('Extracted Batch ID:', extractedBatchId);
      setBatchId(extractedBatchId);
      setEmployeeId('EMP-' + Math.floor(Math.random() * 1000).toString().padStart(3, '0'));
      setProcessing(false);

    } catch (err) {
      console.error('QR Scan Error:', err);
      setError('Failed to scan QR code: ' + err.message);
      setProcessing(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      processPhoto(file, reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setError('');

    try {
      const payload = {
        batch_id: batchId,
        buyer_name: buyerName,
        weight_kg: parseFloat(weightKg),
        price: parseFloat(price),
        employee_id: employeeId
      };

      console.log('Submitting sale:', payload);

      const response = await fetch('http://localhost:8000/api/v1/trace/sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to record sale');
      }

      const responseData = await response.json();
      console.log('Sale response:', responseData);
      setSaleResult(responseData);
      setProcessing(false);

    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
      setProcessing(false);
    }
  };

  const handleTrackingSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setError('');

    try {
      const response = await fetch(`http://localhost:8000/api/v1/trace/${trackBatchId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to retrieve tracking');
      }

      const responseData = await response.json();
      console.log('Tracking response:', responseData);
      setTrackingResult(responseData);
      setProcessing(false);

    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
      setProcessing(false);
    }
  };

  const resetForm = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
    }
    setPhotoPreview(null);
    setShowCamera(false);
    setInputMode('camera');
    setBatchId('');
    setBuyerName('');
    setWeightKg('');
    setPrice('');
    setEmployeeId('');
    setSaleResult(null);
    setTrackBatchId('');
    setTrackingResult(null);
    setError('');
  };

  return (
    <div className="container p-6">
      {/* Hidden div for QR scanner */}
      <div id="reader-trace" style={{display: 'none'}}></div>
      
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Trace & Track
      </h1>

      {/* Feature Selector */}
      <div style={{
        display: 'flex',
        gap: '1rem',
        marginBottom: '2rem',
        maxWidth: '800px'
      }}>
        <button
          onClick={() => {
            setActiveFeature('sale');
            resetForm();
          }}
          style={{
            flex: 1,
            padding: '1rem',
            backgroundColor: activeFeature === 'sale' ? '#3b82f6' : 'white',
            color: activeFeature === 'sale' ? 'white' : '#374151',
            border: `2px solid ${activeFeature === 'sale' ? '#3b82f6' : '#d1d5db'}`,
            borderRadius: '0.5rem',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          💰 Record Sale
        </button>
        <button
          onClick={() => {
            setActiveFeature('track');
            resetForm();
          }}
          style={{
            flex: 1,
            padding: '1rem',
            backgroundColor: activeFeature === 'track' ? '#16a34a' : 'white',
            color: activeFeature === 'track' ? 'white' : '#374151',
            border: `2px solid ${activeFeature === 'track' ? '#16a34a' : '#d1d5db'}`,
            borderRadius: '0.5rem',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          🔍 View Tracking
        </button>
      </div>

      {/* Feature 1: Record Sale */}
      {activeFeature === 'sale' && !saleResult && (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#dbeafe',
            border: '2px solid #60a5fa',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#1e3a8a', marginBottom: '0.5rem'}}>
              💰 Record Product Sale
            </h4>
            <p style={{fontSize: '0.875rem', color: '#1e40af', lineHeight: '1.5'}}>
              Scan recycled product QR and record buyer information, weight, and price.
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

          <div style={{
            display: 'flex',
            gap: '0.5rem',
            marginBottom: '1.5rem',
            borderBottom: '2px solid #e5e7eb',
            paddingBottom: '0.5rem'
          }}>
            <button
              onClick={() => setInputMode('camera')}
              style={{
                flex: 1,
                padding: '0.5rem',
                backgroundColor: inputMode === 'camera' ? '#3b82f6' : 'transparent',
                color: inputMode === 'camera' ? 'white' : '#6b7280',
                border: 'none',
                borderRadius: '0.375rem',
                fontSize: '0.875rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              📷 Camera
            </button>
            <button
              onClick={() => setInputMode('upload')}
              style={{
                flex: 1,
                padding: '0.5rem',
                backgroundColor: inputMode === 'upload' ? '#3b82f6' : 'transparent',
                color: inputMode === 'upload' ? 'white' : '#6b7280',
                border: 'none',
                borderRadius: '0.375rem',
                fontSize: '0.875rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              📁 Upload
            </button>
            <button
              onClick={() => setInputMode('manual')}
              style={{
                flex: 1,
                padding: '0.5rem',
                backgroundColor: inputMode === 'manual' ? '#3b82f6' : 'transparent',
                color: inputMode === 'manual' ? 'white' : '#6b7280',
                border: 'none',
                borderRadius: '0.375rem',
                fontSize: '0.875rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              ✍️ Manual
            </button>
          </div>

          {inputMode === 'camera' && !photoPreview && !showCamera && !processing ? (
            <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
              <button
                onClick={openCamera}
                style={{
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  padding: '1rem 2rem',
                  borderRadius: '0.5rem',
                  fontSize: '1.125rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  border: 'none'
                }}
              >
                📷 Open Camera
              </button>
            </div>
          ) : null}

          {showCamera ? (
            <div style={{textAlign: 'center', padding: '1rem'}}>
              <video
                id="camera-video-trace"
                autoPlay
                playsInline
                ref={(video) => {
                  if (video && cameraStream) {
                    video.srcObject = cameraStream;
                  }
                }}
                style={{
                  width: '100%',
                  maxWidth: '500px',
                  borderRadius: '0.5rem',
                  border: '2px solid #3b82f6',
                  marginBottom: '1rem'
                }}
              />
              <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
                <button
                  onClick={capturePhoto}
                  style={{
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    padding: '0.75rem 1.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    border: 'none'
                  }}
                >
                  📸 Capture
                </button>
                <button
                  onClick={() => {
                    if (cameraStream) {
                      cameraStream.getTracks().forEach(track => track.stop());
                    }
                    setShowCamera(false);
                  }}
                  style={{
                    backgroundColor: '#6b7280',
                    color: 'white',
                    padding: '0.75rem 1.5rem',
                    borderRadius: '0.5rem',
                    fontSize: '1rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    border: 'none'
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          {inputMode === 'upload' && !photoPreview && !processing ? (
            <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
              <label style={{
                display: 'inline-block',
                backgroundColor: '#3b82f6',
                color: 'white',
                padding: '1rem 2rem',
                borderRadius: '0.5rem',
                fontSize: '1.125rem',
                fontWeight: '600',
                cursor: 'pointer',
                border: 'none'
              }}>
                📁 Choose Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  style={{display: 'none'}}
                />
              </label>
            </div>
          ) : null}

          {(photoPreview || inputMode === 'manual') && !saleResult ? (
            <form onSubmit={handleSaleSubmit} style={{padding: '1rem'}}>
              {photoPreview && (
                <div style={{textAlign: 'center', marginBottom: '1rem'}}>
                  <img 
                    src={photoPreview} 
                    alt="Scanned QR" 
                    style={{
                      maxWidth: '200px', 
                      borderRadius: '0.5rem', 
                      border: '2px solid #3b82f6'
                    }} 
                  />
                </div>
              )}

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Product Batch ID
                </label>
                <input
                  type="text"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder="e.g., ...-RECYCLED-123456-1"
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

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Buyer Name
                </label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g., ABC Manufacturing"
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

              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem'}}>
                <div>
                  <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="0.0"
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

                <div>
                  <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                    Price ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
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
              </div>

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Employee ID
                </label>
                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g., EMP-001"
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
                disabled={processing}
                style={{
                  width: '100%',
                  backgroundColor: processing ? '#9ca3af' : '#3b82f6',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: processing ? 'not-allowed' : 'pointer'
                }}
              >
                {processing ? 'Processing...' : '✓ Record Sale'}
              </button>
            </form>
          ) : null}
        </div>
      )}

      {/* Sale Success */}
      {activeFeature === 'sale' && saleResult && (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#dbeafe',
            color: '#1e3a8a',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            textAlign: 'center',
            border: '2px solid #60a5fa'
          }}>
            <div style={{fontSize: '2rem', marginBottom: '0.5rem'}}>✓</div>
            <div style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem'}}>
              Sale Recorded Successfully!
            </div>
            <p style={{fontSize: '0.875rem'}}>
              Product sold and stored in database
            </p>
          </div>

          <div className="card" style={{backgroundColor: '#f9fafb', marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem'}}>
              Sale Details
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {saleResult.batch_id}</p>
              <p><strong>Buyer:</strong> {saleResult.buyer_name}</p>
              <p><strong>Weight:</strong> {saleResult.weight_kg} kg</p>
              <p><strong>Price:</strong> ${saleResult.price}</p>
              <p><strong>Sold At:</strong> {new Date(saleResult.sold_at).toLocaleString()}</p>
            </div>
          </div>

          <div style={{
            backgroundColor: '#dbeafe',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            border: '1px solid #60a5fa'
          }}>
            <p style={{fontSize: '0.875rem', fontWeight: '600', color: '#1e3a8a', marginBottom: '0.5rem'}}>
              ✅ Stored in Database:
            </p>
            <ul style={{fontSize: '0.875rem', color: '#1e40af', marginLeft: '1.5rem', lineHeight: '1.75'}}>
              <li>✓ Sale info updated in <code style={{backgroundColor: '#bfdbfe', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>qr_registry</code> table</li>
              <li>✓ Sale event logged in <code style={{backgroundColor: '#bfdbfe', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>batch_events</code> table</li>
            </ul>
          </div>

          <button
            onClick={resetForm}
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
            💰 Record Another Sale
          </button>
        </div>
      )}

      {/* Feature 2: View Tracking */}
      {activeFeature === 'track' && !trackingResult && (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#dcfce7',
            border: '2px solid #86efac',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#166534', marginBottom: '0.5rem'}}>
              🔍 View End-to-End Tracking
            </h4>
            <p style={{fontSize: '0.875rem', color: '#15803d', lineHeight: '1.5'}}>
              Enter any batch ID to see the complete journey from collection to sale.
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

          <form onSubmit={handleTrackingSubmit} style={{padding: '1rem'}}>
            <div style={{marginBottom: '1rem'}}>
              <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                Batch ID or QR ID
              </label>
              <input
                type="text"
                value={trackBatchId}
                onChange={(e) => setTrackBatchId(e.target.value)}
                placeholder="e.g., B-20260325-0001 or any batch ID"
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
              disabled={processing}
              style={{
                width: '100%',
                backgroundColor: processing ? '#9ca3af' : '#16a34a',
                color: 'white',
                padding: '0.75rem 1rem',
                borderRadius: '0.5rem',
                border: 'none',
                fontSize: '1rem',
                fontWeight: '600',
                cursor: processing ? 'not-allowed' : 'pointer'
              }}
            >
              {processing ? 'Loading...' : '🔍 View Tracking'}
            </button>
          </form>
        </div>
      )}

      {/* Tracking Results */}
      {activeFeature === 'track' && trackingResult && (
        <div style={{maxWidth: '900px'}}>
          <div style={{
            backgroundColor: '#dcfce7',
            color: '#065f46',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            textAlign: 'center',
            border: '2px solid #86efac'
          }}>
            <div style={{fontSize: '2rem', marginBottom: '0.5rem'}}>🔍</div>
            <div style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem'}}>
              Complete Journey Tracking
            </div>
            <p style={{fontSize: '0.875rem'}}>
              {trackingResult.summary.total_stages} stages tracked
            </p>
          </div>

          <div className="card" style={{backgroundColor: '#f9fafb', marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem'}}>
              📊 Summary
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {trackingResult.summary.batch_id}</p>
              {trackingResult.qr_id && <p><strong>QR ID:</strong> {trackingResult.qr_id}</p>}
              <p><strong>Material Type:</strong> {trackingResult.summary.material_type}</p>
              <p><strong>Status:</strong> {trackingResult.summary.status}</p>
              <p><strong>QR Type:</strong> {trackingResult.summary.qr_type || 'N/A'}</p>
              <p><strong>Is Sold:</strong> {trackingResult.summary.is_sold ? '✅ Yes' : '❌ No'}</p>
            </div>
          </div>

          <div className="card" style={{backgroundColor: '#f0fdf4', marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem', color: '#166534'}}>
              🛤️ Journey Flowchart
            </h3>
            
            <div style={{position: 'relative', paddingLeft: '2rem'}}>
              <div style={{
                position: 'absolute',
                left: '1rem',
                top: 0,
                bottom: 0,
                width: '3px',
                backgroundColor: '#86efac'
              }}></div>

              {trackingResult.journey.map((stage, index) => (
                <div key={index} style={{
                  position: 'relative',
                  marginBottom: '2rem',
                  paddingLeft: '1.5rem'
                }}>
                  <div style={{
                    position: 'absolute',
                    left: '-0.75rem',
                    width: '2rem',
                    height: '2rem',
                    borderRadius: '50%',
                    backgroundColor: '#16a34a',
                    border: '4px solid white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: 'bold',
                    fontSize: '0.875rem',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }}>
                    {index + 1}
                  </div>

                  <div style={{
                    backgroundColor: 'white',
                    padding: '1rem',
                    borderRadius: '0.5rem',
                    border: '2px solid #86efac',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                  }}>
                    <h4 style={{fontSize: '1rem', fontWeight: '700', color: '#166534', marginBottom: '0.5rem'}}>
                      {stage.stage}
                    </h4>
                    <p style={{fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.75rem'}}>
                      {new Date(stage.timestamp).toLocaleString()}
                    </p>
                    <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
                      {Object.entries(stage.details).map(([key, value]) => (
                        <p key={key}>
                          <strong>{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}:</strong> {value}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={resetForm}
            style={{
              width: '100%',
              backgroundColor: '#16a34a',
              color: 'white',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              border: 'none',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            🔍 Track Another Batch
          </button>
        </div>
      )}
    </div>
  );
};

export default TracePage;
