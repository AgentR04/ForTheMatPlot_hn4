import apiClient from './client';

export const traceQR = async (qrId) => {
  const response = await apiClient.get(`/api/v1/trace/${qrId}`);
  return response.data;
};

export const getPassport = async (batchId) => {
  const response = await apiClient.get(`/api/v1/passport/${batchId}`);
  return response.data;
};
