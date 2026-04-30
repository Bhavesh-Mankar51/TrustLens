import { createContext, useContext, useState, useCallback } from 'react';
import axios from 'axios';

const GATEWAY = import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:3001';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]   = useState(() => {
    try { return JSON.parse(localStorage.getItem('tl_user')); } catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem('tl_token') || null);

  const persist = (tok, usr) => {
    setToken(tok);
    setUser(usr);
    localStorage.setItem('tl_token', tok);
    localStorage.setItem('tl_user',  JSON.stringify(usr));
  };

  const login = useCallback(async (email, password) => {
    const { data } = await axios.post(`${GATEWAY}/auth/login`, { email, password });
    persist(data.token, data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (name, email, password, phone) => {
    const { data } = await axios.post(`${GATEWAY}/auth/signup`, { name, email, password, phone });
    persist(data.token, data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('tl_token');
    localStorage.removeItem('tl_user');
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
