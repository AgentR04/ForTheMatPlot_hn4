import apiClient from './client';

export const scanQR = async (data) => {
  const response = await apiClient.post('/api/v1/scan', data);
  return response.data;
};

export const segregateBatch = async (data) => {
  const response = await apiClient.post('/api/v1/segregate', data);
  return response.data;
};

export const completeRecycling = async (data) => {
  const response = await apiClient.post('/api/v1/recycling/complete', data);
  return response.data;
};

export const productReady = async (data) => {
  const response = await apiClient.post('/api/v1/product/ready', data);
  return response.data;
};

export const dispatchProduct = async (data) => {
  const response = await apiClient.post('/api/v1/dispatch', data);
  return response.data;
};

export const recordSale = async (data) => {
  const response = await apiClient.post('/api/v1/sale', data);
  return response.data;
};
