// One function per backend endpoint, so pages never build URLs themselves.
import { apiRequest } from './client.js';

export const login = (username, password) =>
  apiRequest('/auth/login', { method: 'POST', body: { username, password } });

export const getRoutes = () => apiRequest('/routes');

export const registerVisit = (payload) =>
  apiRequest('/visits', { method: 'POST', body: payload });

export const lookupPass = (passCode) =>
  apiRequest('/visits/lookup', { method: 'POST', body: { passCode }, auth: true });

export const listVisits = (status) =>
  apiRequest(status ? `/visits?status=${encodeURIComponent(status)}` : '/visits', { auth: true });

export const transitionVisit = (id, action, note) =>
  apiRequest(`/visits/${id}/status`, {
    method: 'PATCH',
    body: note ? { action, note } : { action },
    auth: true,
  });
