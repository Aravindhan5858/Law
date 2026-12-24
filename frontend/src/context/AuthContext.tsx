import React, { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'user' | 'admin';
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, role: User['role'], rememberMe: boolean) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/auth/me`, { withCredentials: true })
      .then(response => {
        if (active) setUser(response.data.user as User);
      })
      .catch(error => {
        if (active && !axios.isAxiosError(error)) console.error('[Auth] Unable to restore session', error);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function login(email: string, password: string, role: User['role'], rememberMe: boolean) {
    const path = role === 'admin' ? 'admin/login' : 'user/login';
    const response = await axios.post(
      `${API_BASE_URL}/auth/${path}`,
      { email, password, rememberMe },
      { withCredentials: true, headers: { 'X-Requested-With': 'XMLHttpRequest' } },
    );
    const nextUser = response.data.user as User;
    setUser(nextUser);
    return nextUser;
  }

  async function logout() {
    await axios.post(
      `${API_BASE_URL}/auth/logout`,
      {},
      { withCredentials: true, headers: { 'X-Requested-With': 'XMLHttpRequest' } },
    );
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
