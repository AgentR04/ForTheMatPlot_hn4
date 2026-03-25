import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

const PassportPage = () => {
  const { batchId } = useParams();
  const [passport, setPassport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPassport = async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/v1/passport/${batchId}`);
        
        if (!response.ok) {
          throw new Error('Passport not found');
        }

        const data = await response.json();
        setPassport(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchPassport();
  }, [batchId]);

  if (loading) {
    return (
      <div className="container p-6">
        <div style={{textAlign: 'center', padding: '3rem'}}>
          Loading passport...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container p-6">
        <div style={{
          backgroundColor: '#fee2e2',
          color: '#dc2626',
          padding: '1rem',
          borderRadius: '0.5rem',
          textAlign: 'center'
        }}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="container p-6">
      <div style={{maxWidth: '900px', margin: '0 auto'}}>
        <div style={{textAlign: 'center', marginBottom: '2rem'}}>
          <h1 style={{fontSize: '2.5rem', fontWeight: 'bold', marginBottom: '0.5rem'}}>
            Material Passport
          </h1>
          <p style={{color: '#6b7280'}}>Verified Traceability Record</p>
        </div>

        <div className="card" style={{marginBottom: '1.5rem'}}>
          <h2 style={{fontSize: '1.5rem', fontWeight: '600', marginBottom: '1rem'}}>
            Batch Information
          </h2>
          <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
            <p><strong>Batch ID:</strong> {passport.batch_id}</p>
            <p><strong>Material Type:</strong> {passport.material_type}</p>
            <p><strong>Trust Score:</strong> {(passport.trust_score * 100).toFixed(0)}%</p>
            <p><strong>Status:</strong> {passport.passport_locked ? '🔒 Locked' : '🔓 Active'}</p>
          </div>
        </div>

        {passport.origin_vendor && (
          <div className="card" style={{marginBottom: '1.5rem'}}>
            <h2 style={{fontSize: '1.5rem', fontWeight: '600', marginBottom: '1rem'}}>
              Origin
            </h2>
            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75'}}>
              {passport.origin_vendor.source && (
                <p><strong>Source:</strong> {passport.origin_vendor.source.name} ({passport.origin_vendor.source.source_id})</p>
              )}
              {passport.origin_vendor.name && (
                <p><strong>Vendor:</strong> {passport.origin_vendor.name}</p>
              )}
            </div>
          </div>
        )}

        {passport.journey && passport.journey.length > 0 && (
          <div className="card" style={{marginBottom: '1.5rem'}}>
            <h2 style={{fontSize: '1.5rem', fontWeight: '600', marginBottom: '1rem'}}>
              Journey
            </h2>
            <div style={{borderLeft: '2px solid #e5e7eb', paddingLeft: '1rem'}}>
              {passport.journey.map((event, index) => (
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
                    {event.worker && <p>Worker: {event.worker}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {passport.carbon_saved_kg && (
          <div className="card" style={{backgroundColor: '#d1fae5', border: '1px solid #86efac'}}>
            <h2 style={{fontSize: '1.5rem', fontWeight: '600', color: '#065f46', marginBottom: '0.5rem'}}>
              🌍 Environmental Impact
            </h2>
            <p style={{fontSize: '2rem', fontWeight: 'bold', color: '#047857'}}>
              {passport.carbon_saved_kg.toFixed(2)} kg CO₂ saved
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PassportPage;
