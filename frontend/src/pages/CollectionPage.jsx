import { useState } from 'react';

const CollectionPage = () => {
  const [mode, setMode] = useState('ai'); // 'ai' or 'manual'
  const [aiInput, setAiInput] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  
  const [formData, setFormData] = useState({
    source_id: '',
    worker_id: 'W-001',
    facility_id: 'F-COL-001',
    material_type: 'MIXED',
    estimated_weight_kg: '',
    gps_lat: '',
    gps_lng: '',
    channel: 'WHATSAPP',
    agent_id: 'AI-FRONTEND-001'
  });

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

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData({
            ...formData,
            gps_lat: position.coords.latitude,
            gps_lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('Error getting location:', error);
          alert('Could not get location. Please enter manually.');
        }
      );
    }
  };

  const handleAISubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // In real implementation, this would:
      // 1. Send photo + text to AI agent
      // 2. AI extracts QR code from photo
      // 3. AI parses unstructured input to structured data
      // 4. AI calls backend API
      
      // For now, simulating AI processing
      alert('AI Agent Processing:\n\n' +
        '1. Extracting QR code from photo...\n' +
        '2. Parsing your message: "' + aiInput + '"\n' +
        '3. Extracting: material type, weight, location\n' +
        '4. Calling backend API...\n\n' +
        'In production, this would be handled by Gemini AI agent');
      
      // Simulate structured data extraction
      const aiExtractedData = {
        source_id: 'DB-001', // Extracted from photo
        worker_id: 'W-001',
        facility_id: 'F-COL-001',
        material_type: 'MIXED',
        estimated_weight_kg: 15.0, // Parsed from text
        gps_lat: formData.gps_lat || 19.0422,
        gps_lng: formData.gps_lng || 72.8553,
        channel: 'WHATSAPP',
        agent_id: 'AI-FRONTEND-001'
      };

      const response = await fetch('http://localhost:8000/api/v1/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(aiExtractedData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create collection');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to create collection');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = {
        ...formData,
        estimated_weight_kg: parseFloat(formData.estimated_weight_kg),
        gps_lat: parseFloat(formData.gps_lat),
        gps_lng: parseFloat(formData.gps_lng)
      };
      
      const response = await fetch('http://localhost:8000/api/v1/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create collection');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to create collection');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container p-6">
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Collection - Scan Dustbin QR
      </h1>

      {!result ? (
        <>
          <div style={{marginBottom: '1.5rem', display: 'flex', gap: '1rem'}}>
            <button
              onClick={() => setMode('ai')}
              style={{
                flex: 1,
                padding: '0.75rem',
                backgroundColor: mode === 'ai' ? '#2563eb' : '#e5e7eb',
                color: mode === 'ai' ? 'white' : '#374151',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              🤖 AI Agent Mode (Photo + Text)
            </button>
            <button
              onClick={() => setMode('manual')}
              style={{
                flex: 1,
                padding: '0.75rem',
                backgroundColor: mode === 'manual' ? '#2563eb' : '#e5e7eb',
                color: mode === 'manual' ? 'white' : '#374151',
                border: 'none',
                borderRadius: '0.5rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              📝 Manual Entry
            </button>
          </div>

          {mode === 'ai' ? (
            <form onSubmit={handleAISubmit} className="card" style={{maxWidth: '800px'}}>
              <div style={{
                backgroundColor: '#dbeafe',
                border: '2px solid #93c5fd',
                borderRadius: '0.5rem',
                padding: '1rem',
                marginBottom: '1.5rem'
              }}>
                <h4 style={{fontWeight: '600', color: '#1e40af', marginBottom: '0.5rem'}}>
                  🤖 AI Agent Workflow
                </h4>
                <ul style={{fontSize: '0.875rem', color: '#1e3a8a', lineHeight: '1.5'}}>
                  <li>1. Take photo of dustbin QR code</li>
                  <li>2. Tell AI in natural language: "Collected 15kg mixed waste from Dharavi"</li>
                  <li>3. AI extracts QR, parses data, gets location</li>
                  <li>4. System creates batch and generates tracking QR</li>
                </ul>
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
                  📸 Take Photo of Dustbin QR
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
                    borderRadius: '0.5rem'
                  }}
                  required
                />
                {photoPreview && (
                  <div style={{marginTop: '1rem', textAlign: 'center'}}>
                    <img src={photoPreview} alt="QR Preview" style={{maxWidth: '300px', borderRadius: '0.5rem'}} />
                  </div>
                )}
              </div>

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  💬 Tell AI What You Collected (Natural Language)
                </label>
                <textarea
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Example: 'Collected 15kg of mixed plastic waste from Dharavi bin. Mostly bottles and bags.'"
                  rows="4"
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem',
                    fontFamily: 'inherit'
                  }}
                  required
                />
              </div>

              <button
                type="button"
                onClick={getCurrentLocation}
                style={{
                  width: '100%',
                  backgroundColor: '#10b981',
                  color: 'white',
                  padding: '0.5rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
              >
                📍 Get Current Location
              </button>

              {formData.gps_lat && (
                <div style={{fontSize: '0.75rem', color: '#6b7280', marginBottom: '1rem'}}>
                  Location: {formData.gps_lat.toFixed(4)}, {formData.gps_lng.toFixed(4)}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  backgroundColor: loading ? '#9ca3af' : '#2563eb',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? '🤖 AI Processing...' : '🤖 Process with AI Agent'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleManualSubmit} className="card" style={{maxWidth: '800px'}}>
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
                  Source (Dustbin QR)
                </label>
                <select
                  name="source_id"
                  value={formData.source_id}
                  onChange={(e) => setFormData({...formData, source_id: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '0.5rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem'
                  }}
                  required
                >
                  <option value="">Select Dustbin</option>
                  <option value="DB-001">Dharavi Bin 12 (DB-001)</option>
                  <option value="DB-002">Kurla Market Bin (DB-002)</option>
                  <option value="DB-003">Andheri Residential Bin 5 (DB-003)</option>
                </select>
              </div>

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Material Type
                </label>
                <select
                  value={formData.material_type}
                  onChange={(e) => setFormData({...formData, material_type: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '0.5rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem'
                  }}
                  required
                >
                  <option value="MIXED">MIXED</option>
                  <option value="PET">PET</option>
                  <option value="HDPE">HDPE</option>
                  <option value="EWASTE">E-WASTE</option>
                  <option value="CARDBOARD">CARDBOARD</option>
                </select>
              </div>

              <div style={{marginBottom: '1rem'}}>
                <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                  Estimated Weight (kg)
                </label>
                <input
                  type="number"
                  value={formData.estimated_weight_kg}
                  onChange={(e) => setFormData({...formData, estimated_weight_kg: e.target.value})}
                  step="0.1"
                  min="0"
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
                    GPS Latitude
                  </label>
                  <input
                    type="number"
                    value={formData.gps_lat}
                    onChange={(e) => setFormData({...formData, gps_lat: e.target.value})}
                    step="0.0001"
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      border: '1px solid #d1d5db',
                      borderRadius: '0.5rem'
                    }}
                    required
                  />
                </div>
                <div>
                  <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
                    GPS Longitude
                  </label>
                  <input
                    type="number"
                    value={formData.gps_lng}
                    onChange={(e) => setFormData({...formData, gps_lng: e.target.value})}
                    step="0.0001"
                    style={{
                      width: '100%',
                      padding: '0.5rem',
                      border: '1px solid #d1d5db',
                      borderRadius: '0.5rem'
                    }}
                    required
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={getCurrentLocation}
                style={{
                  width: '100%',
                  backgroundColor: '#10b981',
                  color: 'white',
                  padding: '0.5rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  marginBottom: '1rem'
                }}
              >
                📍 Get Current Location
              </button>

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  backgroundColor: loading ? '#9ca3af' : '#2563eb',
                  color: 'white',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  fontSize: '1rem',
                  fontWeight: '600',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? 'Creating...' : 'Create Collection Batch'}
              </button>
            </form>
          )}
        </>
      ) : (
        <div style={{maxWidth: '800px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem'
          }}>
            ✓ Collection batch created successfully! QR-A generated for tracking.
          </div>

          <div className="card">
            <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
              Tracking QR Code (QR-A)
            </h3>
            <div style={{textAlign: 'center', marginBottom: '1rem'}}>
              <img 
                src={`data:image/png;base64,${result.qr_image_base64}`}
                alt="QR Code"
                style={{maxWidth: '300px', margin: '0 auto'}}
              />
            </div>
            <div style={{fontSize: '0.875rem', color: '#6b7280'}}>
              <p><strong>Batch ID:</strong> {result.batch_id}</p>
              <p><strong>QR ID:</strong> {result.qr_id}</p>
              <p><strong>Status:</strong> {result.status}</p>
              <p style={{marginTop: '1rem', color: '#2563eb'}}>
                📱 This QR will be scanned at segregation center
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setResult(null);
              setPhoto(null);
              setPhotoPreview(null);
              setAiInput('');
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
            Collect Another Batch
          </button>
        </div>
      )}
    </div>
  );
};

export default CollectionPage;
