import axios from 'axios';
import { applySessionToken, getSessionToken } from '../utils/authSession';

const api = axios.create({
  baseURL: '/api'
});

api.interceptors.request.use(
  (config) => {
    const token = getSessionToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      applySessionToken(null);
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
