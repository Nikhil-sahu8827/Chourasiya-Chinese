import React, { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AdminSidebar } from './components/AdminSidebar';
import { AdminOrderNotifier } from './components/AdminOrderNotifier';
import { AuthenticatedRoute, AdminRoute, AdminRegisterGuard, DeliveryBoyRoute } from './components/AuthRoutes';
import { useAuth } from './context/AuthContext';

import { AuthLanding } from './pages/AuthLanding';
import { CustomerLogin } from './pages/CustomerLogin';
import { Register } from './pages/Register';
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminRegister } from './pages/admin/AdminRegister';

import { Home } from './pages/Home';
import { Menu } from './pages/Menu';
import { Checkout } from './pages/Checkout';
import { OrderSuccess } from './pages/OrderSuccess';
import { MyOrders } from './pages/MyOrders';
import { MyProfile } from './pages/MyProfile';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminOrders } from './pages/admin/AdminOrders';
import { AdminDeliveryBoys } from './pages/admin/AdminDeliveryBoys';
import { AdminMenu } from './pages/admin/AdminMenu';
import { AdminOffers } from './pages/admin/AdminOffers';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminMonitoring } from './pages/admin/AdminMonitoring';
import { DeliveryBoyLogin } from './pages/delivery/DeliveryBoyLogin';
import { DeliveryBoyDashboard } from './pages/delivery/DeliveryBoyDashboard';

const AUTH_PATHS = ['/auth', '/login', '/register', '/admin/login', '/admin/register', '/delivery/login'];

export const App = () => {
  const [cartOpen, setCartOpen] = useState(false);
  const { isAuthenticated, isAdmin, isDeliveryBoy } = useAuth();
  const location = useLocation();

  const isAuthPage = AUTH_PATHS.includes(location.pathname);
  const isAdminWorkspace =
    location.pathname.startsWith('/admin') &&
    location.pathname !== '/admin/login' &&
    location.pathname !== '/admin/register';
  const isDeliveryWorkspace =
    location.pathname.startsWith('/delivery') && location.pathname !== '/delivery/login';

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />

      {isAuthPage ? (
        // Fullscreen Authentication Views
        <main className="flex-1 flex flex-col">
          <Routes>
            <Route path="/auth" element={<AuthLanding />} />
            <Route
              path="/login"
              element={isAuthenticated && !isAdmin ? <Navigate to="/menu" replace /> : <CustomerLogin />}
            />
            <Route
              path="/register"
              element={isAuthenticated && !isAdmin ? <Navigate to="/menu" replace /> : <Register />}
            />
            <Route
              path="/admin/login"
              element={isAuthenticated && isAdmin ? <Navigate to="/admin" replace /> : <AdminLogin />}
            />
            <Route
              path="/admin/register"
              element={
                <AdminRegisterGuard>
                  <AdminRegister />
                </AdminRegisterGuard>
              }
            />
            <Route
              path="/delivery/login"
              element={isAuthenticated && isDeliveryBoy ? <Navigate to="/delivery/dashboard" replace /> : <DeliveryBoyLogin />}
            />
          </Routes>
        </main>
      ) : isDeliveryWorkspace ? (
        // Protected Delivery Boy Portal
        <DeliveryBoyRoute>
          <main className="flex-1 bg-gray-950 min-h-screen">
            <Routes>
              <Route path="/delivery/dashboard" element={<DeliveryBoyDashboard />} />
              <Route path="/delivery/*" element={<Navigate to="/delivery/dashboard" replace />} />
            </Routes>
          </main>
        </DeliveryBoyRoute>
      ) : isAdminWorkspace ? (
        // Protected Admin Console Layout
        <AdminRoute>
          <div className="flex-1 flex flex-col md:flex-row relative min-w-0 w-full">
            <AdminOrderNotifier />
            <AdminSidebar />
            <main className="flex-1 min-w-0 w-full overflow-y-auto bg-gray-50 md:min-h-screen">
              <Routes>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/orders" element={<AdminOrders />} />
                <Route path="/admin/delivery-boys" element={<AdminDeliveryBoys />} />
                <Route path="/admin/menu" element={<AdminMenu />} />
                <Route path="/admin/offers" element={<AdminOffers />} />
                <Route path="/admin/settings" element={<AdminSettings />} />
                <Route path="/admin/monitoring" element={<AdminMonitoring />} />
              </Routes>
            </main>
          </div>
        </AdminRoute>
      ) : (
        // Customer Facing Storefront Layout
        <div className="flex-1 flex flex-col">
          <Navbar onOpenCart={() => setCartOpen(true)} />
          <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />

          <main className="flex-1 pb-24 md:pb-0">
            <Routes>
              <Route
                path="/"
                element={
                  <AuthenticatedRoute>
                    <Home />
                  </AuthenticatedRoute>
                }
              />
              <Route
                path="/menu"
                element={
                  <AuthenticatedRoute>
                    <Menu />
                  </AuthenticatedRoute>
                }
              />
              <Route
                path="/checkout"
                element={
                  <AuthenticatedRoute>
                    <Checkout />
                  </AuthenticatedRoute>
                }
              />
              <Route
                path="/order-success/:orderNumber"
                element={
                  <AuthenticatedRoute>
                    <OrderSuccess />
                  </AuthenticatedRoute>
                }
              />
              <Route
                path="/my-orders"
                element={
                  <AuthenticatedRoute>
                    <MyOrders />
                  </AuthenticatedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <AuthenticatedRoute>
                    <MyProfile />
                  </AuthenticatedRoute>
                }
              />
              <Route path="*" element={<Navigate to={isAuthenticated ? '/' : '/auth'} replace />} />
            </Routes>
          </main>

          <Footer />
          <MobileBottomNav onOpenCart={() => setCartOpen(true)} />
        </div>
      )}
    </div>
  );
};

export default App;
