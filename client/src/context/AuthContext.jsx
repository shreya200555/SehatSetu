import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import {
  AUTH_TOKEN_KEY,
  applySessionToken,
  readStoredToken,
  setSessionToken,
  tokenFromStorageEvent,
} from '../utils/authSession';

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    const storedToken = readStoredToken();
    setSessionToken(storedToken);
    return storedToken;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchUser = async () => {
      if (!token) {
        if (active) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await api.get('/auth/me');
        if (active) setUser(response.data.user);
      } catch (error) {
        console.error('Error fetching user', error);
        if (active) {
          applySessionToken(null);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchUser();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key !== AUTH_TOKEN_KEY) return;
      const nextToken = tokenFromStorageEvent(event, token);
      if (nextToken === token) return;
      setUser(null);
      setLoading(Boolean(nextToken));
      setSessionToken(nextToken);
      setToken(nextToken);
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [token]);

  const login = async (email, password) => {
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token: newToken, _id, name, email: userEmail, role } = response.data;
      
      applySessionToken(newToken);
      setToken(newToken);
      setUser({ _id, name, email: userEmail, role });
      
      return { success: true, role };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || 'Login failed' };
    }
  };

  const register = async (data) => {
    try {
      const response = await api.post('/auth', data);
      const { token: newToken, _id, name, email: userEmail, role } = response.data;
      
      applySessionToken(newToken);
      setToken(newToken);
      setUser({ _id, name, email: userEmail, role });
      
      return { success: true, role };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || 'Registration failed' };
    }
  };

  const logout = () => {
    applySessionToken(null);
    setToken(null);
    setUser(null);
  };

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
