import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, User } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  role?: User['role'];
}

export default function ProtectedRoute({ children, role = 'user' }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <div className="loading-screen" role="status" aria-live="polite">Checking your session…</div>;
  }
  if (!user) return <Navigate to={role === 'admin' ? '/admin-login' : '/login'} replace />;
  if (user.role !== role) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard'} replace />;
  }
  return <>{children}</>;
}
