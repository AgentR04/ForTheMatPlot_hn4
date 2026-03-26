export const decodeQRPayload = (rawString) => {
  try {
    // Try parsing as JSON first (new CIRCULENS QRs)
    const payload = JSON.parse(rawString);
    return payload;
  } catch (e) {
    // Fallback: treat as plain batch_id string (legacy)
    return {
      batch_id: rawString,
      qr_id: rawString
    };
  }
};
