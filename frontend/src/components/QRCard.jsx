import React from 'react';

const QRCard = ({ qr_id, qr_image_base64, batch_id, zone, status }) => {
  const downloadQR = () => {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${qr_image_base64}`;
    link.download = `${qr_id}.png`;
    link.click();
  };

  const copyQRId = () => {
    navigator.clipboard.writeText(qr_id);
    alert('QR ID copied to clipboard');
  };

  const statusColor = status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800';
  const zoneColors = {
    COLLECTION: 'bg-teal-100 text-teal-800',
    SEGREGATED: 'bg-purple-100 text-purple-800',
    RECYCLED_PRODUCT: 'bg-blue-100 text-blue-800'
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 max-w-md">
      <div className="flex justify-between items-start mb-4">
        <div>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${zoneColors[zone] || 'bg-gray-100'}`}>
            {zone}
          </span>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColor}`}>
          {status}
        </span>
      </div>

      <div className="flex justify-center mb-4">
        <img 
          src={`data:image/png;base64,${qr_image_base64}`} 
          alt={`QR Code ${qr_id}`}
          className="w-64 h-64"
        />
      </div>

      <div className="space-y-2 mb-4">
        <p className="text-sm text-gray-600">
          <span className="font-semibold">QR ID:</span> {qr_id}
        </p>
        <p className="text-sm text-gray-600">
          <span className="font-semibold">Batch ID:</span> {batch_id}
        </p>
      </div>

      <div className="flex gap-2">
        <button
          onClick={downloadQR}
          className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
        >
          Download PNG
        </button>
        <button
          onClick={copyQRId}
          className="flex-1 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
        >
          Copy QR ID
        </button>
      </div>
    </div>
  );
};

export default QRCard;
