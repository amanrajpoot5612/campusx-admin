import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' }
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers['x-auth-token'] = token;
  return config;
});

// Auth
export const login = (data) => api.post('/auth/login', data);
export const register = (data) => api.post('/auth/register', data);
export const getMe = () => api.get('/auth/me');

// Complaints
export const getComplaints = (params) => api.get('/complaints', { params });
export const getComplaint = (id) => api.get(`/complaints/${id}`);
export const createComplaint = (data) => api.post('/complaints', data);
export const updateComplaint = (id, data) => api.put(`/complaints/${id}`, data);
export const upvoteComplaint = (id) => api.put(`/complaints/${id}/upvote`);
export const deleteComplaint = (id) => api.delete(`/complaints/${id}`);
export const getAnalytics = () => api.get('/complaints/analytics');

// Departments
export const getDepartments = () => api.get('/departments');

export default api;