import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const AuthenticatedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return children;
};

export const AdminRoute = ({ children }) => {
  const { isAuthenticated, isAdmin } = useAuth();
  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
};

export const DeliveryBoyRoute = ({ children }) => {
  const { isAuthenticated, isDeliveryBoy } = useAuth();
  if (!isAuthenticated || !isDeliveryBoy) {
    return <Navigate to="/delivery/login" replace />;
  }
  return children;
};

export const AdminRegisterGuard = ({ children }) => {
  const { adminRegistrationCompleted } = useAuth();
  if (adminRegistrationCompleted) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
};
