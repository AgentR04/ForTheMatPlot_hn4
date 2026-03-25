import { useState } from 'react';

const ProductPage = () => {
  const [batchIds, setBatchIds] = useState(['']);
  const [productType, setProductType] = useState('');
  const [productWeight, setProductWeight] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const addBatchId = () => {
    setBatchIds([...batchIds, '']);
  };

  const removeBatchId = (index) => {
    setBatchIds(batchIds.filter((_, i) => i !== index));
  };

  const updateBatchId = (index, value) => {
    const newBatchIds = [...batchIds];
    newBatchIds[index] = value;
    setBatchIds(newBatchIds);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const data = {
        source_batch_ids: batchIds.filter(id => id.trim() !== ''),
        worker_id: 'W-003',
        facility_id: 'F-REC-001',
        product_weight_kg: parseFloat(productWeight),
        product_type: productType,
        gps_lat: 19.0728,
        gps_lng: 73.0123,
        agent_id: 'AI-FRONTEND-001'
      };

      const response = await fetch('http://localhost:8000/api/v1/product/ready', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail?.message || 'Failed to create product');
      }

      const responseData = await response.json();
      setResult(responseData);
    } catch (err) {
      setError(err.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container p-6">
      <h1 style={{fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem'}}>
        Product Ready - Generate QR-D
      </h1>

      {!result ? (
        <form onSubmit={handleSubmit} className="card" style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#fef3c7',
            border: '2px solid #fbbf24',
            borderRadius: '0.5rem',
            padding: '1rem',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{fontWeight: '600', color: '#92400e', marginBottom: '0.5rem'}}>
              📦 Create Product from Recycled Materials
            </h4>
            <p style={{fontSize: '0.875rem', color: '#78350f', lineHeight: '1.5'}}>
              After recycling is complete, create a product and generate QR-D for tracking to buyer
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
            Source Batch IDs (After Recycling)
          </h3>

          {batchIds.map((batchId, index) => (
            <div key={index} style={{marginBottom: '1rem'}}>
              <div style={{display: 'flex', gap: '0.5rem', alignItems: 'center'}}>
                <input
                  type="text"
                  value={batchId}
                  onChange={(e) => updateBatchId(index, e.target.value)}
                  placeholder="B-20240325-0002"
                  style={{
                    flex: 1,
                    padding: '0.5rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.5rem',
                    fontSize: '1rem'
                  }}
                  required
                />
                {batchIds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeBatchId(index)}
                    style={{
                      backgroundColor: '#ef4444',
                      color: 'white',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '0.375rem',
                      border: 'none',
                      fontSize: '0.875rem',
                      cursor: 'pointer'
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addBatchId}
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
              marginBottom: '1.5rem'
            }}
          >
            + Add Another Batch
          </button>

          <div style={{marginBottom: '1rem'}}>
            <label style={{display: 'block', fontSize: '0.875rem', fontWeight: '500', marginBottom: '0.5rem'}}>
              Product Type
            </label>
            <input
              type="text"
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              placeholder="e.g., Recycled PET Pellets"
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
              Product Weight (kg)
            </label>
            <input
              type="number"
              value={productWeight}
              onChange={(e) => setProductWeight(e.target.value)}
              step="0.1"
              min="0"
              placeholder="e.g., 13.0"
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
              backgroundColor: loading ? '#9ca3af' : '#f59e0b',
              color: 'white',
              padding: '0.75rem 1rem',
              borderRadius: '0.5rem',
              border: 'none',
              fontSize: '1rem',
              fontWeight: '600',
              cursor: loading ? 'not-allowed' : 'pointer',
              marginTop: '1rem'
            }}
          >
            {loading ? 'Generating QR-D...' : '📦 Create Product & Generate QR-D'}
          </button>
        </form>
      ) : (
        <div style={{maxWidth: '700px'}}>
          <div style={{
            backgroundColor: '#d1fae5',
            color: '#065f46',
            padding: '1rem',
            borderRadius: '0.5rem',
            marginBottom: '1.5rem'
          }}>
            ✓ Product created successfully! QR-D generated for tracking to buyer.
          </div>

          <div className="card" style={{backgroundColor: '#fffbeb'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem'}}>
              <div>
                <h3 style={{fontSize: '1.5rem', fontWeight: '600', marginBottom: '0.5rem'}}>
                  {result.product_type}
                </h3>
                <p style={{fontSize: '1rem', color: '#6b7280'}}>
                  {result.product_weight_kg} kg
                </p>
              </div>
              <span style={{
                backgroundColor: '#f59e0b',
                color: 'white',
                padding: '0.5rem 1rem',
                borderRadius: '0.5rem',
                fontSize: '0.875rem',
                fontWeight: '600'
              }}>
                QR-D
              </span>
            </div>

            <div style={{
              textAlign: 'center',
              marginBottom: '1.5rem',
              backgroundColor: 'white',
              padding: '1.5rem',
              borderRadius: '0.5rem',
              border: '2px solid #fbbf24'
            }}>
              <p style={{fontSize: '0.875rem', fontWeight: '600', color: '#92400e', marginBottom: '1rem'}}>
                PRODUCT QR CODE (QR-D)
              </p>
              <img 
                src={`data:image/png;base64,${result.qr_image_base64}`}
                alt="Product QR Code"
                style={{maxWidth: '300px', margin: '0 auto'}}
              />
            </div>

            <div style={{fontSize: '0.875rem', color: '#374151', lineHeight: '1.75', marginBottom: '1rem'}}>
              <p><strong>Batch ID:</strong> {result.batch_id}</p>
              <p><strong>QR ID:</strong> {result.qr_id}</p>
              <p><strong>Product Type:</strong> {result.product_type}</p>
              <p><strong>Weight:</strong> {result.product_weight_kg} kg</p>
            </div>

            <div style={{
              backgroundColor: '#dbeafe',
              border: '1px solid #60a5fa',
              padding: '0.75rem',
              borderRadius: '0.375rem',
              marginBottom: '1rem'
            }}>
              <p style={{fontSize: '0.875rem', color: '#1e40af'}}>
                <strong>📱 Next Step:</strong> Scan this QR-D when dispatching to buyer
              </p>
            </div>

            <button
              onClick={() => {
                const link = document.createElement('a');
                link.href = `data:image/png;base64,${result.qr_image_base64}`;
                link.download = `${result.qr_id}.png`;
                link.click();
              }}
              style={{
                width: '100%',
                backgroundColor: '#2563eb',
                color: 'white',
                padding: '0.75rem',
                borderRadius: '0.5rem',
                border: 'none',
                fontSize: '1rem',
                fontWeight: '600',
                cursor: 'pointer',
                marginBottom: '0.5rem'
              }}
            >
              📥 Download QR-D
            </button>

            <a
              href={result.passport_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'block',
                width: '100%',
                backgroundColor: '#16a34a',
                color: 'white',
                padding: '0.75rem',
                borderRadius: '0.5rem',
                border: 'none',
                fontSize: '1rem',
                fontWeight: '600',
                cursor: 'pointer',
                textAlign: 'center',
                textDecoration: 'none'
              }}
            >
              📄 View Material Passport
            </a>
          </div>

          <button
            onClick={() => {
              setResult(null);
              setBatchIds(['']);
              setProductType('');
              setProductWeight('');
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
            Create Another Product
          </button>
        </div>
      )}
    </div>
  );
};

export default ProductPage;
