import axios from 'axios';

const FEEDBACK_URL  = import.meta.env.VITE_FEEDBACK_URL      || 'http://localhost:3003';
const PROCESSOR_URL = import.meta.env.VITE_PROCESSOR_URL     || 'http://localhost:3002';
const GATEWAY_URL   = import.meta.env.VITE_API_GATEWAY_URL   || 'http://localhost:3001';

const feedbackApi  = axios.create({ baseURL: FEEDBACK_URL });
const processorApi = axios.create({ baseURL: PROCESSOR_URL });
const gatewayApi   = axios.create({ baseURL: GATEWAY_URL });

gatewayApi.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('tl_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export const api = {
  getStats:             () => feedbackApi.get('/api/feedback/stats').then(r => r.data),
  getRecentTransactions:() => processorApi.get('/api/transactions/recent').then(r => r.data),
  submitFeedback:       (data) => feedbackApi.post('/api/feedback', data).then(r => r.data),

  getMyTransactions:    () => gatewayApi.get('/api/transactions/me').then(r => r.data),
  submitTransaction:    (body) => gatewayApi.post('/api/transactions', body).then(r => r.data),

  getUsers:             () => gatewayApi.get('/admin/users').then(r => r.data),
  getAnalysts:          () => gatewayApi.get('/admin/analysts').then(r => r.data),
  createAnalyst:        (body) => gatewayApi.post('/admin/analysts', body).then(r => r.data),
  deleteAnalyst:        (id) => gatewayApi.delete(`/admin/analysts/${id}`).then(r => r.data),
};
