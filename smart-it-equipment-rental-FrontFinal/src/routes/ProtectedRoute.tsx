import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    // Redirect to user's own dashboard
    const dashboards: Record<UserRole, string> = {
      ADMIN: '/admin/dashboard',
      IT_MANAGER: '/it-manager/dashboard',
      TECHNICIAN: '/technician/dashboard',
      EMPLOYEE: '/employee/dashboard',
      CLIENT: '/client/dashboard',
    };
    return <Navigate to={dashboards[user.role]} replace />;
  }

  return <Outlet />;
};


export default ProtectedRoute;

