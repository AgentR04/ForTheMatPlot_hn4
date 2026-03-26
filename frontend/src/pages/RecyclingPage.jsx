import { useState, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const RecyclingPage = () => {
  // Feature selection
  const [activeFeature, setActiveFeature] = useState('receive'); // 'receive' or 'recycle'
  
  // Receipt feature state
  const [cameraStream, setCameraStream] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [inputMode, setInputMode] = useState('camera');
  const [batchId, setBatchId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [receiptResult, setReceiptResult] = useState(null);
  
  // Recycling process state
  const [parentBatchId, setParentBatchId] = useState('');
  const [recyclingEmployeeId, setRecyclingEmployeeId] = useState('');
  const [gpsLat, setGpsLat] = useState('');
  const [gpsLng, setGpsLng] = useState('');
  const [recycledProducts, setRecycledProducts] = useState([{ product_name: '', product_type: 'PET', weight_kg: 0 }]);
  const [processing, setProcessing] = useState(false);
  const [recyclingResult, setRecyclingResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // Get GPS location automatically
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setGpsLat(position.coords.latitude.toString());
          setGpsLng(position.coords.longitude.toString());
        },
        (error) => {
          console.error('GPS error:', error);
        }
      );
    }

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
    const video = document.getElementById('camera-video-recycling');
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
      const html5QrCode = new Html5Qrcode("reader-recycling");
      const decodedText = await html5QrCode.scanFile(file, false);
      
      console.log('QR Code decoded:', decodedText);
      
      // Parse QR data
      let extractedBatchId;
      try {
        const parsed = JSON.parse(decodedText);
        extractedBatchId = parsed.batch_id || decodedText;
      } catch {
        extractedBatchId = decodedText;
      }

      const extractedData = {
        batch_id: extractedBatchId,
        employee_id: 'EMP-' + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      };

      setBatchId(extractedData.batch_id);
      setEmployeeId(extractedData.employee_id);

      await submitReceipt(extractedData);

    } catch (err) {
      setError('Failed to scan QR code: ' + err.message);
      setProcessing(false);
    }
  };

  const submitReceipt = async (data) => {
    try {
      const payload = {
        batch_id: data.batch_id,
        employee_id: data.employee_id,
        gps_lat: parseFloat(gpsLat),
        gps_lng: parseFloat(gpsLng),
      };

      const response = await fetch('http://localhost:8000/api/v1/recycling/receive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to acknowledge receipt');
      }

      const responseData = await response.json();
      console.log('Recycling receipt response:', responseData);
      setReceiptResult({
        ...responseData,
        details: {
          batch_id: data.batch_id,
          employee_id: data.employee_id,
          location: `${gpsLat}, ${gpsLng}`
        }
      });
      setProcessing(false);

    } catch (err) {
      setError(err.message);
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

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setError('');

    try {
      const payload = {
        batch_id: batchId,
        employee_id: employeeId,
        gps_lat: parseFloat(gpsLat),
        gps_lng: parseFloat(gpsLng),
      };

      const response = await fetch('http://localhost:8000/api/v1/recycling/receive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to acknowledge receipt');
      }

      const responseData = await response.json();
      console.log('Manual recycling receipt response:', responseData);
      setReceiptResult({
        ...responseData,
        details: {
          batch_id: batchId,
          employee_id: employeeId,
          location: `${gpsLat}, ${gpsLng}`
        }
      });
      setProcessing(false);

    } catch (err) {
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
    setEmployeeId('');
    setReceiptResult(null);
    setParentBatchId('');
    setRecyclingEmployeeId('');
    setRecycledProducts([{ product_name: '', product_type: 'PET', weight_kg: 0 }]);
    setRecyclingResult(null);
    setError('');
  };

  // Recycling process functions
  const addProduct = () => {
    setRecycledProducts([...recycledProducts, { product_name: '', product_type: 'PET', weight_kg: 0 }]);
  };

  const removeProduct = (index) => {
    setRecycledProducts(recycledProducts.filter((_, i) => i !== index));
  };

  const updateProduct = (index, field, value) => {
    const updated = [...recycledProducts];
    updated[index][field] = field === 'weight_kg' ? parseFloat(value) || 0 : value;
    setRecycledProducts(updated);
  };

  const handleRecyclingSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setError('');

    try {
      const payload = {
        parent_batch_id: parentBatchId,
        employee_id: recyclingEmployeeId,
        gps_lat: parseFloat(gpsLat),
        gps_lng: parseFloat(gpsLng),
        recycled_products: recycledProducts
      };

      console.log('Submitting recycling:', payload);

      const response = await fetch('http://localhost:8000/api/v1/recycling/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('Recycling error:', errorData);
        const errorMessage = typeof errorData.detail === 'string' 
          ? errorData.detail 
          : JSON.stringify(errorData.detail || errorData);
        throw new Error(errorMessage);
      }

      const responseData = await response.json();
      console.log('Recycling process response:', responseData);
      setRecyclingResult(responseData);
      setProcessing(false);

    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
      setProcessing(false);
    }
  };

  return (
    <div className="container p-6">
      {/* Hidden div for QR scanner */}
      <div id="reader-recycling" style={{display: 'none'}}></div>
      
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Recycling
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
            setActiveFeature('receive');
            setError('');
          }}
          style={{
            flex: 1,
            padding: '1rem',
            backgroundColor: activeFeature === 'receive' ? '#f59e0b' : 'white',
            color: activeFeature === 'receive' ? 'white' : '#374151',
            border: `2px solid ${activeFeature === 'receive' ? '#f59e0b' : '#d1d5db'}`,
            borderRadius: '0.5rem',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          📦 Receive Child Batches
        </button>
        <button
          onClick={() => {
            setActiveFeature('recycle');
            setError('');
          }}
          style={{
            flex: 1,
            padding: '1rem',
            backgroundColor: activeFeature === 'recycle' ? '#10b981' : 'white',
            color: activeFeature === 'recycle' ? 'white' : '#374151',
            border: `2px solid ${activeFeature === 'recycle' ? '#10b981' : '#d1d5db'}`,
            borderRadius: '0.5rem',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          ♻️ Create Recycled Products
        </button>
      </div>

      {/* Feature 1: Receive Child Batches */}
      {activeFeature === 'receive' && !receiptResult && (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#fef3c7',
            border: '2px solid #fbbf24',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#92400e', marginBottom: '0.5rem'}}>
              ♻️ Scan Child Batch QR
            </h4>
            <p style={{fontSize: '0.875rem', color: '#78350f', lineHeight: '1.5'}}>
              Scan the child batch QR (from segregation) to acknowledge receipt at recycling site.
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
                backgroundColor: inputMode === 'camera' ? '#f59e0b' : 'transparent',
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
                backgroundColor: inputMode === 'upload' ? '#f59e0b' : 'transparent',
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
                backgroundColor: inputMode === 'manual' ? '#f59e0b' : 'transparent',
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
                  backgroundColor: '#f59e0b',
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
                id="camera-video-recycling"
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
                  border: '2px solid #f59e0b',
                  marginBottom: '1rem'
                }}
              />
              <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
                <button
                  onClick={capturePhoto}
                  style={{
                    backgroundColor: '#f59e0b',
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
                backgroundColor: '#f59e0b',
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

          {inputMode === 'manual' && !processing ? (
            <form onSubmit={handleManualSubmit} style={{padding: '1rem'}}>
              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Child Batch ID
                </label>
                <input
                  type="text"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  placeholder="e.g., BATCH-...-PET-123456-1"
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
                  backgroundColor: processing ? '#9ca3af' : '#f59e0b',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: processing ? 'not-allowed' : 'pointer'
                }}
              >
                {processing ? 'Processing...' : '✓ Acknowledge Receipt'}
              </button>
            </form>
          ) : null}

          {(inputMode === 'camera' || inputMode === 'upload') && processing && photoPreview ? (
            <div style={{textAlign: 'center', padding: '2rem'}}>
              <div style={{marginBottom: '1rem'}}>
                <img 
                  src={photoPreview} 
                  alt="Scanned QR" 
                  style={{
                    maxWidth: '300px', 
                    borderRadius: '0.5rem', 
                    border: '2px solid #f59e0b',
                    opacity: 0.7
                  }} 
                />
              </div>
              <div style={{
                fontSize: '1.125rem',
                fontWeight: '600',
                color: '#f59e0b',
                marginBottom: '0.5rem'
              }}>
                📷 Scanning QR Code...
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Receipt Success */}
      {activeFeature === 'receive' && receiptResult && (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#fef3c7',
            color: '#78350f',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            textAlign: 'center',
            border: '2px solid #fbbf24'
          }}>
            <div style={{fontSize: '2rem', marginBottom: '0.5rem'}}>✓</div>
            <div style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem'}}>
              Receipt Acknowledged!
            </div>
            <p style={{fontSize: '0.875rem'}}>
              Child batch received at recycling site
            </p>
          </div>

          <div className="card" style={{backgroundColor: '#f9fafb', marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem'}}>
              Receipt Details
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {receiptResult.details.batch_id}</p>
              <p><strong>Employee:</strong> {receiptResult.details.employee_id}</p>
              <p><strong>Location:</strong> {receiptResult.details.location}</p>
              <p><strong>Received At:</strong> {new Date(receiptResult.received_at).toLocaleString()}</p>
            </div>
          </div>

          <div style={{
            backgroundColor: '#fef3c7',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            border: '1px solid #fbbf24'
          }}>
            <p style={{fontSize: '0.875rem', fontWeight: '600', color: '#92400e', marginBottom: '0.5rem'}}>
              ✅ Stored in Database:
            </p>
            <ul style={{fontSize: '0.875rem', color: '#78350f', marginLeft: '1.5rem', lineHeight: '1.75'}}>
              <li>✓ Receipt logged in <code style={{backgroundColor: '#fde68a', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>qr_registry</code> table</li>
              <li>✓ Event logged in <code style={{backgroundColor: '#fde68a', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>batch_events</code> table</li>
            </ul>
          </div>

          <button
            onClick={resetForm}
            style={{
              width: '100%',
              backgroundColor: '#f59e0b',
              color: 'white',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              border: 'none',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            📷 Scan Another QR
          </button>
        </div>
      )}

      {/* Feature 2: Create Recycled Products - Form */}
      {activeFeature === 'recycle' && !recyclingResult && (
        <div style={{maxWidth: '800px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            border: '2px solid #86efac',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#166534', marginBottom: '0.5rem'}}>
              ♻️ Create Recycled Products
            </h4>
            <p style={{fontSize: '0.875rem', color: '#15803d', lineHeight: '1.5'}}>
              Process child batch into recycled products. Each product will get a unique QR code.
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

          <form onSubmit={handleRecyclingSubmit}>
            <div className="card" style={{backgroundColor: '#f9fafb', marginBottom: '1.5rem'}}>
              <h3 style={{fontSize: '1rem', fontWeight: '600', marginBottom: '1rem'}}>
                Basic Information
              </h3>
              
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem'}}>
                <div>
                  <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                    Parent Batch ID (Child from Segregation)
                  </label>
                  <input
                    type="text"
                    value={parentBatchId}
                    onChange={(e) => setParentBatchId(e.target.value)}
                    placeholder="e.g., BATCH-...-PET-123456-1"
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
                    Employee ID
                  </label>
                  <input
                    type="text"
                    value={recyclingEmployeeId}
                    onChange={(e) => setRecyclingEmployeeId(e.target.value)}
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
              </div>
            </div>

            <div className="card" style={{backgroundColor: '#f0fdf4', marginBottom: '1.5rem'}}>
              <h3 style={{fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: '#166534'}}>
                Recycled Products
              </h3>

              {recycledProducts.map((product, index) => (
                <div key={index} style={{
                  backgroundColor: 'white',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  marginBottom: '1rem',
                  border: '1px solid #d1d5db'
                }}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem'}}>
                    <h4 style={{fontSize: '0.875rem', fontWeight: '600', color: '#374151'}}>
                      Product {index + 1}
                    </h4>
                    {recycledProducts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeProduct(index)}
                        style={{
                          backgroundColor: '#ef4444',
                          color: 'white',
                          padding: '0.25rem 0.5rem',
                          borderRadius: '0.25rem',
                          border: 'none',
                          fontSize: '0.75rem',
                          cursor: 'pointer'
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem'}}>
                    <div>
                      <label style={{display: 'block', fontSize: '0.75rem', fontWeight: '500', marginBottom: '0.25rem'}}>
                        Product Name
                      </label>
                      <input
                        type="text"
                        value={product.product_name}
                        onChange={(e) => updateProduct(index, 'product_name', e.target.value)}
                        placeholder="e.g., Recycled Pellets"
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '0.375rem',
                          fontSize: '0.875rem'
                        }}
                        required
                      />
                    </div>

                    <div>
                      <label style={{display: 'block', fontSize: '0.75rem', fontWeight: '500', marginBottom: '0.25rem'}}>
                        Product Type
                      </label>
                      <select
                        value={product.product_type}
                        onChange={(e) => updateProduct(index, 'product_type', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '0.375rem',
                          fontSize: '0.875rem'
                        }}
                        required
                      >
                        <option value="PET">PET</option>
                        <option value="HDPE">HDPE</option>
                        <option value="MIXED">MIXED</option>
                        <option value="EWASTE">E-WASTE</option>
                        <option value="OIL">OIL</option>
                        <option value="CARDBOARD">CARDBOARD</option>
                      </select>
                    </div>

                    <div>
                      <label style={{display: 'block', fontSize: '0.75rem', fontWeight: '500', marginBottom: '0.25rem'}}>
                        Weight (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={product.weight_kg}
                        onChange={(e) => updateProduct(index, 'weight_kg', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '0.5rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '0.375rem',
                          fontSize: '0.875rem'
                        }}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addProduct}
                style={{
                  width: '100%',
                  backgroundColor: '#e0f2fe',
                  color: '#0369a1',
                  padding: '0.5rem',
                  borderRadius: '0.375rem',
                  border: '1px dashed #0369a1',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
              >
                + Add Another Product
              </button>

              <div style={{
                backgroundColor: '#eff6ff',
                padding: '0.75rem',
                borderRadius: '0.375rem',
                marginBottom: '1rem'
              }}>
                <p style={{fontSize: '0.875rem', color: '#1e40af'}}>
                  <strong>Total Weight:</strong> {recycledProducts.reduce((sum, p) => sum + p.weight_kg, 0).toFixed(2)} kg
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={processing}
              style={{
                width: '100%',
                backgroundColor: processing ? '#9ca3af' : '#10b981',
                color: 'white',
                padding: '1rem',
                borderRadius: '0.5rem',
                border: 'none',
                fontSize: '1.125rem',
                fontWeight: '600',
                cursor: processing ? 'not-allowed' : 'pointer'
              }}
            >
              {processing ? 'Processing...' : '✓ Complete Recycling & Generate QR Codes'}
            </button>
          </form>
        </div>
      )}

      {/* Recycling Success */}
      {activeFeature === 'recycle' && recyclingResult && (
        <div style={{maxWidth: '800px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '2rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            textAlign: 'center',
            border: '3px solid #10b981'
          }}>
            <div style={{fontSize: '4rem', marginBottom: '0.5rem'}}>✓</div>
            <div style={{fontSize: '1.75rem', fontWeight: '700', marginBottom: '0.75rem'}}>
              Recycling Complete!
            </div>
            <div style={{fontSize: '1.25rem', fontWeight: '600', color: '#047857', marginBottom: '0.5rem'}}>
              ✅ All Data Stored in Database
            </div>
            <p style={{fontSize: '1rem', marginTop: '0.5rem'}}>
              {recyclingResult.recycled_products.length} recycled products created with QR codes
            </p>
          </div>

          <div className="card" style={{backgroundColor: '#f9fafb', marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.25rem', fontWeight: '700', marginBottom: '1.5rem'}}>
              ♻️ Recycled Products & QR Codes
            </h3>
            {recyclingResult.recycled_products.map((product, index) => (
              <div key={index} style={{
                backgroundColor: 'white',
                padding: '1.5rem',
                borderRadius: '0.75rem',
                marginBottom: '1.5rem',
                border: '3px solid #10b981',
                boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
              }}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem'}}>
                  <div style={{flex: 1}}>
                    <h4 style={{fontSize: '1.125rem', fontWeight: '700', marginBottom: '1rem', color: '#10b981'}}>
                      Product {index + 1}: {product.product_name}
                    </h4>
                    <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '2'}}>
                      <p><strong>Batch ID:</strong></p>
                      <p style={{fontFamily: 'monospace', fontSize: '0.75rem', backgroundColor: '#f3f4f6', padding: '0.5rem', borderRadius: '0.25rem', marginBottom: '0.5rem'}}>
                        {product.batch_id}
                      </p>
                      <p><strong>QR ID:</strong></p>
                      <p style={{fontFamily: 'monospace', fontSize: '0.75rem', backgroundColor: '#f3f4f6', padding: '0.5rem', borderRadius: '0.25rem', marginBottom: '0.5rem'}}>
                        {product.qr_id}
                      </p>
                      <p><strong>Type:</strong> {product.product_type}</p>
                      <p><strong>Weight:</strong> {product.weight_kg} kg</p>
                    </div>
                  </div>
                  <div style={{textAlign: 'center'}}>
                    <img 
                      src={`data:image/png;base64,${product.qr_image_base64}`}
                      alt={`QR Code for ${product.batch_id}`}
                      style={{
                        width: '200px',
                        height: '200px',
                        border: '3px solid #10b981',
                        borderRadius: '0.5rem',
                        padding: '0.75rem',
                        backgroundColor: 'white'
                      }}
                    />
                    <p style={{fontSize: '0.875rem', fontWeight: '600', color: '#10b981', marginTop: '0.75rem'}}>
                      📷 Scan for Sale/Dispatch
                    </p>
                  </div>
                </div>
                
                <div style={{
                  backgroundColor: '#f0fdf4',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  marginTop: '1.5rem',
                  border: '2px solid #86efac'
                }}>
                  <p style={{fontSize: '0.875rem', fontWeight: '700', color: '#166534', marginBottom: '0.75rem'}}>
                    ✅ Stored in Database:
                  </p>
                  <ul style={{fontSize: '0.875rem', color: '#15803d', marginLeft: '1.5rem', lineHeight: '1.75'}}>
                    <li>✓ Product batch created in <code style={{backgroundColor: '#dcfce7', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>batches</code> table</li>
                    <li>✓ QR registered in <code style={{backgroundColor: '#dcfce7', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>qr_registry</code> table</li>
                    <li>✓ Lineage tracked in <code style={{backgroundColor: '#dcfce7', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>batch_lineage</code> table</li>
                    <li>✓ Event logged in <code style={{backgroundColor: '#dcfce7', padding: '0.125rem 0.25rem', borderRadius: '0.25rem'}}>batch_events</code> table</li>
                  </ul>
                </div>
              </div>
            ))}
            
            <div style={{
              backgroundColor: '#eff6ff',
              padding: '1.25rem',
              borderRadius: '0.5rem',
              marginTop: '1.5rem',
              border: '2px solid #93c5fd'
            }}>
              <p style={{fontSize: '1.125rem', color: '#1e40af', fontWeight: '700', marginBottom: '0.5rem'}}>
                📊 Summary
              </p>
              <p style={{fontSize: '1rem', color: '#1e3a8a'}}>
                <strong>Total Weight:</strong> {recyclingResult.total_weight} kg
              </p>
              <p style={{fontSize: '1rem', color: '#1e3a8a'}}>
                <strong>Parent Batch:</strong> {recyclingResult.parent_batch_id}
              </p>
              <p style={{fontSize: '1rem', color: '#1e3a8a'}}>
                <strong>Products Created:</strong> {recyclingResult.recycled_products.length}
              </p>
            </div>
          </div>

          <button
            onClick={resetForm}
            style={{
              width: '100%',
              backgroundColor: '#f59e0b',
              color: 'white',
              padding: '1rem',
              borderRadius: '0.5rem',
              border: 'none',
              fontSize: '1.125rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            ♻️ Process Another Batch
          </button>
        </div>
      )}
    </div>
  );
};

export default RecyclingPage;
