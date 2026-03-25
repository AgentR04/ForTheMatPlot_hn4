import React, { useState, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { decodeQRPayload } from '../utils/qrDecoder';

const Scanner = ({ onScan }) => {
  const [scanning, setScanning] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');
  const [scanner, setScanner] = useState(null);

  const startScanning = async () => {
    try {
      const html5QrCode = new Html5Qrcode("qr-reader");
      setScanner(html5QrCode);

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 }
        },
        (decodedText) => {
          const payload = decodeQRPayload(decodedText);
          onScan(payload);
          stopScanning();
        },
        (errorMessage) => {
          // Ignore scan errors
        }
      );

      setScanning(true);
      setError('');
    } catch (err) {
      setError('Camera access denied or not available');
      console.error(err);
    }
  };

  const stopScanning = () => {
    if (scanner) {
      scanner.stop().then(() => {
        setScanning(false);
        setScanner(null);
      }).catch(err => console.error(err));
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (manualInput.trim()) {
      const payload = decodeQRPayload(manualInput.trim());
      onScan(payload);
      setManualInput('');
    }
  };

  useEffect(() => {
    return () => {
      if (scanner) {
        scanner.stop().catch(err => console.error(err));
      }
    };
  }, [scanner]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4">Scan QR Code</h3>
        
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <div id="qr-reader" className="mb-4"></div>

        {!scanning ? (
          <button
            onClick={startScanning}
            className="w-full bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 transition"
          >
            Start Camera Scan
          </button>
        ) : (
          <button
            onClick={stopScanning}
            className="w-full bg-red-600 text-white px-4 py-3 rounded-lg hover:bg-red-700 transition"
          >
            Stop Scanning
          </button>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold mb-4">Manual Entry</h3>
        <form onSubmit={handleManualSubmit} className="space-y-3">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Enter QR ID manually"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            type="submit"
            className="w-full bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
          >
            Submit
          </button>
        </form>
      </div>
    </div>
  );
};

export default Scanner;
