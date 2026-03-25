import { useState, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const CollectionPage = () => {
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [cameraStream, setCameraStream] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [inputMode, setInputMode] = useState('camera');
  const [binId, setBinId] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [gpsLat, setGpsLat] = useState('');
  const [gpsLng, setGpsLng] = useState('');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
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
        video: { facingMode: 'environment' } // Use back camera on mobile
      });
      setCameraStream(stream);
      setShowCamera(true);
    } catch (err) {
      setError('Camera access denied: ' + err.message);
    }
  };

  const capturePhoto = () => {
    const video = document.getElementById('camera-video');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    
    canvas.toBlob(async (blob) => {
      const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' });
      
      // Stop camera
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      setShowCamera(false);
      
      // Process the captured photo with QR scanner
      await processPhoto(file, canvas.toDataURL('image/jpeg'));
    }, 'image/jpeg');
  };

  const processPhoto = async (file, dataUrl) => {
    setPhoto(file);
    setPhotoPreview(dataUrl);

    // Start processing
    setProcessing(true);
    setError('');

    try {
      // Use html5-qrcode to scan the uploaded image
      const html5QrCode = new Html5Qrcode("reader");
      
      const decodedText = await html5QrCode.scanFile(file, false);
      
      console.log('QR Code decoded:', decodedText);
      
      // Parse the QR code data
      // Assuming QR contains bin_id in format: "BIN-001" or JSON like {"bin_id": "BIN-001"}
      let extractedBinId;
      try {
        const parsed = JSON.parse(decodedText);
        extractedBinId = parsed.bin_id || decodedText;
      } catch {
        // If not JSON, use the raw text as bin_id
        extractedBinId = decodedText;
      }

      const extractedData = {
        bin_id: extractedBinId,
        worker_id: '+919876543210', // From WhatsApp/phone - will be dynamic later
      };

      // Auto-fill form
      setBinId(extractedData.bin_id);
      setWorkerId(extractedData.worker_id);

      // Auto-submit after extraction
      await submitCollection(extractedData);

    } catch (err) {
      setError('Failed to scan QR code: ' + err.message);
      setProcessing(false);
    }
  };

  const submitCollection = async (data) => {
    try {
      const payload = {
        bin_id: data.bin_id,
        worker_id: data.worker_id,
        gps_lat: parseFloat(gpsLat),
        gps_lng: parseFloat(gpsLng),
        vendor_id: data.worker_id,
        channel: 'MANUAL',
        raw_input: `Photo scan - Bin: ${data.bin_id}`,
      };

      const response = await fetch('http://localhost:8000/api/v1/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to log collection');
      }

      const responseData = await response.json();
      console.log('Collection response:', responseData);
      setResult({
        ...responseData,
        details: {
          bin_id: data.bin_id,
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
    setPhoto(null);
    setPhotoPreview(null);
    setShowCamera(false);
    setInputMode('camera');
    setBinId('');
    setWorkerId('');
    setResult(null);
    setError('');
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
        bin_id: binId,
        worker_id: workerId,
        gps_lat: parseFloat(gpsLat),
        gps_lng: parseFloat(gpsLng),
        vendor_id: workerId,
        channel: 'MANUAL',
        raw_input: `Manual entry - Bin: ${binId}`,
        confidence_score: 1.0
      };

      const response = await fetch('http://localhost:8000/api/v1/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to log collection');
      }

      const responseData = await response.json();
      console.log('Manual collection response:', responseData);
      setResult({
        ...responseData,
        details: {
          bin_id: binId,
          location: `${gpsLat}, ${gpsLng}`
        }
      });
      setProcessing(false);

    } catch (err) {
      setError(err.message);
      setProcessing(false);
    }
  };

  return (
    <div className="container p-6">
      {/* Hidden div for QR scanner */}
      <div id="reader" style={{display: 'none'}}></div>
      
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Collection - Scan Bin QR
      </h1>

      {!result ? (
        <div className="card" style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#dcfce7',
            border: '2px solid #86efac',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#166534', marginBottom: '0.5rem'}}>
              📸 Scan Bin QR Code
            </h4>
            <p style={{fontSize: '0.875rem', color: '#15803d', lineHeight: '1.5'}}>
              Take a photo of the bin QR. AI will extract details and log automatically.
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

          {/* Input Mode Selector */}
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
                backgroundColor: inputMode === 'camera' ? '#16a34a' : 'transparent',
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
                backgroundColor: inputMode === 'upload' ? '#16a34a' : 'transparent',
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
                backgroundColor: inputMode === 'manual' ? '#16a34a' : 'transparent',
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

          {/* Camera Mode - Open Camera Button */}
          {inputMode === 'camera' && !photoPreview && !showCamera && !processing ? (
            <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
              <button
                onClick={openCamera}
                style={{
                  backgroundColor: '#16a34a',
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
              <p style={{fontSize: '0.875rem', color: '#6b7280', marginTop: '1rem'}}>
                Camera will open to scan bin QR code
              </p>
            </div>
          ) : null}

          {/* Camera Mode - Video Stream */}
          {showCamera ? (
            <div style={{textAlign: 'center', padding: '1rem'}}>
              <video
                id="camera-video"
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
                  border: '2px solid #16a34a',
                  marginBottom: '1rem'
                }}
              />
              <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
                <button
                  onClick={capturePhoto}
                  style={{
                    backgroundColor: '#16a34a',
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

          {/* Upload Mode - Choose File Button */}
          {inputMode === 'upload' && !photoPreview && !processing ? (
            <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
              <label style={{
                display: 'inline-block',
                backgroundColor: '#16a34a',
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
              <p style={{fontSize: '0.875rem', color: '#6b7280', marginTop: '1rem'}}>
                Upload a photo of the bin QR code
              </p>
            </div>
          ) : null}

          {/* Manual Mode - Form */}
          {inputMode === 'manual' && !processing ? (
            <form onSubmit={handleManualSubmit} style={{padding: '1rem'}}>
              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Bin ID
                </label>
                <input
                  type="text"
                  value={binId}
                  onChange={(e) => setBinId(e.target.value)}
                  placeholder="e.g., BIN-001"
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
                  Worker ID (Phone Number)
                </label>
                <input
                  type="text"
                  value={workerId}
                  onChange={(e) => setWorkerId(e.target.value)}
                  placeholder="e.g., +919876543210"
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
                {processing ? 'Logging...' : '✓ Log Collection'}
              </button>
            </form>
          ) : null}

          {/* Processing State - Show for Camera and Upload modes */}
          {(inputMode === 'camera' || inputMode === 'upload') && processing && photoPreview ? (
            <div style={{textAlign: 'center', padding: '2rem'}}>
              <div style={{marginBottom: '1rem'}}>
                <img 
                  src={photoPreview} 
                  alt="Scanned QR" 
                  style={{
                    maxWidth: '300px', 
                    borderRadius: '0.5rem', 
                    border: '2px solid #16a34a',
                    opacity: 0.7
                  }} 
                />
              </div>
              <div style={{
                fontSize: '1.125rem',
                fontWeight: '600',
                color: '#16a34a',
                marginBottom: '0.5rem'
              }}>
                📷 Scanning QR Code...
              </div>
              <p style={{fontSize: '0.875rem', color: '#6b7280'}}>
                Reading bin ID from QR code
              </p>
              
              {/* Show extracted data as it fills in */}
              {binId && (
                <div style={{
                  marginTop: '1.5rem',
                  padding: '1rem',
                  backgroundColor: '#f0fdf4',
                  borderRadius: '0.5rem',
                  textAlign: 'left'
                }}>
                  <p style={{fontSize: '0.875rem', marginBottom: '0.5rem'}}>
                    <strong>Bin ID:</strong> {binId}
                  </p>
                  <p style={{fontSize: '0.875rem'}}>
                    <strong>Worker:</strong> {workerId}
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '1.5rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem',
            textAlign: 'center'
          }}>
            <div style={{fontSize: '2rem', marginBottom: '0.5rem'}}>✓</div>
            <div style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem'}}>
              Collected!
            </div>
            <p style={{fontSize: '0.875rem'}}>
              Collection logged successfully
            </p>
          </div>

          <div className="card" style={{backgroundColor: '#f9fafb'}}>
            <h3 style={{fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem'}}>
              Log Details
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Bin ID:</strong> {result.details.bin_id}</p>
              <p><strong>Location:</strong> {result.details.location}</p>
              <p><strong>Timestamp:</strong> {new Date(result.timestamp).toLocaleString()}</p>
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
              cursor: 'pointer',
              marginTop: '1rem'
            }}
          >
            📷 Scan Another Bin
          </button>
        </div>
      )}
    </div>
  );
};

export default CollectionPage;
