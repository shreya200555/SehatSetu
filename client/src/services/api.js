import axios from 'axios';
import { clearSessionTokenIfCurrent, getSessionToken } from '../utils/authSession';

const api = axios.create({
  baseURL: '/api'
});

api.interceptors.request.use(
  (config) => {
    const token = getSessionToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestToken = error.config?.headers?.Authorization?.replace(/^Bearer\s+/i, '');
    if (error.response?.status === 401 && requestToken) {
      if (clearSessionTokenIfCurrent(requestToken)) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
