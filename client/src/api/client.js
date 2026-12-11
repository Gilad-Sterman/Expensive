import axios from 'axios';
import { store } from '../store/index.js';
import { logoutLocal } from '../store/authSlice.js';

export const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('exp_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      store.dispatch(logoutLocal());
    }
    return Promise.reject(err);
  },
);
