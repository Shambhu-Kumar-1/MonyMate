import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('monymate_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const formatPaise = (paise = 0) => `₹${(Number(paise) / 100).toFixed(2)}`;
export const toPaise = (rupees) => Math.round(Number(rupees || 0) * 100);
