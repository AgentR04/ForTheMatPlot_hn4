import apiClient from './client';

export const createCollection = async (data) => {
  const response = await apiClient.post('/api/v1/collection', data);
  return response.data;
};

export const getCollectionQR = async (batchId) => {
  const response = await apiClient.get(`/api/v1/collection/${batchId}/qr`);
  return response.data;
};
