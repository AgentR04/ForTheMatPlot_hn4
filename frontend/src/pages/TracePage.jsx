import { useState } from 'react';

const TracePage = () => {
  const [qrId, setQrId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`http://localhost:8000/api/v1/trace/${qrId}`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail?.message || 'Failed to trace QR');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to trace QR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container p-6">
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Trace - View Material Journey
      </h1>

      <form onSubmit={handleSubmit} className="card" style={{maxWidth: '600px', marginBottom: '1.5rem'}}>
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
            QR ID to Trace
          </label>
          <input
            type="text"
            value={qrId}
            onChange={(e) => setQrId(e.target.value)}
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
          disabled={loading}
          style={{
            width: '100%',
            backgroundColor: loading ? '#9ca3af' : '#16a34a',
            color: 'white',
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            border: 'none',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Tracing...' : 'Trace QR Code'}
        </button>
      </form>

      {result && (
        <div style={{maxWidth: '900px'}}>
          <div className="card" style={{marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
              QR Information
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>QR ID:</strong> {result.qr_id}</p>
              <p><strong>Current Zone:</strong> {result.current_zone}</p>
              <p><strong>Status:</strong> {result.qr_status}</p>
            </div>
          </div>

          <div className="card" style={{marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
              Origin
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {result.root_batch.batch_id}</p>
              {result.root_batch.source && (
                <>
                  <p><strong>Source:</strong> {result.root_batch.source.name} ({result.root_batch.source.source_id})</p>
                </>
              )}
              {result.root_batch.vendor && (
                <p><strong>Vendor:</strong> {result.root_batch.vendor.name}</p>
              )}
              <p><strong>Created:</strong> {new Date(result.root_batch.created_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="card" style={{marginBottom: '1.5rem'}}>
            <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
              Current Batch
            </h3>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              <p><strong>Batch ID:</strong> {result.current_batch.batch_id}</p>
              <p><strong>Material:</strong> {result.current_batch.material_type}</p>
              <p><strong>Weight:</strong> {result.current_batch.current_weight_kg} kg</p>
              <p><strong>Status:</strong> {result.current_batch.status}</p>
            </div>
          </div>

          {result.journey && result.journey.length > 0 && (
            <div className="card" style={{marginBottom: '1.5rem'}}>
              <h3 style={{fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem'}}>
                Journey Timeline
              </h3>
              <div style={{borderLeft: '2px solid #e5e7eb', paddingLeft: '1rem'}}>
                {result.journey.map((event, index) => (
                  <div key={index} style={{marginBottom: '1rem', position: 'relative'}}>
                    <div style={{
                      position: 'absolute',
                      left: '-1.5rem',
                      width: '1rem',
                      height: '1rem',
                      borderRadius: '50%',
                      backgroundColor: event.anomaly_flag ? '#ef4444' : '#3b82f6',
                      border: '2px solid white'
                    }}></div>
                    <div style={{fontSize: '0.875rem'}}>
                      <strong>{event.event_type}</strong>
                      <p style={{color: '#6b7280', fontSize: '0.75rem'}}>
                        {new Date(event.timestamp).toLocaleString()}
                      </p>
                      {event.facility && <p>Facility: {event.facility}</p>}
                      {event.input_weight_kg && (
                        <p>Weight: {event.input_weight_kg} kg → {event.output_weight_kg} kg 
                        {event.loss_pct && ` (Loss: ${event.loss_pct.toFixed(2)}%)`}
                        </p>
                      )}
                      {event.anomaly_flag && (
                        <p style={{color: '#dc2626'}}>⚠ Anomaly detected</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.carbon_saved_kg && (
            <div className="card" style={{backgroundColor: '#d1fae5', border: '1px solid #86efac'}}>
              <h3 style={{fontSize: '1.125rem', fontWeight: '600', color: '#065f46', marginBottom: '0.5rem'}}>
                🌍 Environmental Impact
              </h3>
              <p style={{fontSize: '1.5rem', fontWeight: 'bold', color: '#047857'}}>
                {result.carbon_saved_kg.toFixed(2)} kg CO₂ saved
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TracePage;
