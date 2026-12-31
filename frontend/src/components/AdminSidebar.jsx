import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAudioAlert } from '../hooks/useAudioAlert';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../api/adminApi';
import { restaurantApi } from '../api/restaurantApi';
import { extractApiErrorMessage } from '../api/axiosClient';
import {
  FiGrid,
  FiShoppingBag,
  FiBookOpen,
  FiSettings,
  FiDatabase,
  FiTruck,
  FiTag,
  FiArrowLeft,
  FiMenu,
  FiX,
  FiLogOut
} from 'react-icons/fi';
import toast from 'react-hot-toast';

export const AdminSidebar = ({ pendingOrdersCount = 0 }) => {
  const { playBellStrike } = useAudioAlert();
  const { status, applySettingsSnapshot, refreshStatus } = useRestaurantStatus();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileAdminOpen, setMobileAdminOpen] = useState(false);
  const [togglingRestaurant, setTogglingRestaurant] = useState(false);

  const handleToggleRestaurant = async () => {
    if (togglingRestaurant) return;
    setTogglingRestaurant(true);
    try {
      const settingsRes = await restaurantApi.getSettings();
      const current = settingsRes.data || {};
      const nextOverride = status?.open ? 'FORCE_CLOSED' : 'FORCE_OPEN';
      const payload = {
        restaurantName: current.restaurantName || status?.restaurantName || 'Chourasiya Chinese 🍜',
        restaurantAddress: current.restaurantAddress || status?.restaurantAddress || '',
        whatsappNumber: current.whatsappNumber || status?.whatsappNumber || '919876543210',
        timezone: current.timezone || 'Asia/Kolkata',
        minimumOrderAmount: Number(current.minimumOrderAmount ?? status?.minimumOrderAmount ?? 150),
        restaurantLatitude: Number(current.restaurantLatitude ?? status?.restaurantLatitude ?? 22.7676454),
        restaurantLongitude: Number(current.restaurantLongitude ?? status?.restaurantLongitude ?? 75.8577363),
        maxDeliveryRadiusKm: Number(current.maxDeliveryRadiusKm ?? status?.maxDeliveryRadiusKm ?? 2.5),
        homeDeliveryEnabled: current.homeDeliveryEnabled ?? true,
        manualOverride: nextOverride,
        overrideExpiryMinutes: 0,
      };
      const res = await adminApi.updateSettings(payload);
      applySettingsSnapshot(res.data);
      await refreshStatus();
      toast.success(nextOverride === 'FORCE_OPEN' ? 'Restaurant is now OPEN!' : 'Restaurant is now CLOSED!');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not toggle restaurant status.'));
    } finally {
      setTogglingRestaurant(false);
    }
  };

  const handleLogout = () => {
    logout();
    setMobileAdminOpen(false);
    toast.success('Logged out from Admin Console.');
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    {
      to: '/admin/orders',
      label: "Today's Orders",
      icon: <FiShoppingBag />,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : null,
    },
    { to: '/admin/delivery-boys', label: 'Delivery Boys', icon: <FiTruck /> },
    { to: '/admin/menu', label: 'Add & Manage Menu', icon: <FiBookOpen /> },
    { to: '/admin/offers', label: 'Offers & Discounts', icon: <FiTag /> },
    { to: '/admin', label: 'Dashboard & Stats', icon: <FiGrid /> },
    { to: '/admin/settings', label: 'Hours & Settings', icon: <FiSettings /> },
    { to: '/admin/monitoring', label: 'Storage & Health', icon: <FiDatabase /> },
  ];

  return (
    <aside className="w-full md:w-64 bg-gray-900 text-gray-200 md:min-h-screen flex flex-col justify-between shrink-0 border-b md:border-b-0 md:border-r border-gray-800">
      <div>
        {/* Header with Mobile Menu Toggle */}
        <div className="p-4 md:p-6 border-b border-gray-800 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <img
              src="/images/restaurant-logo.jpg"
              alt={status?.restaurantName || 'Chourasiya Chinese'}
              className="w-10 h-10 rounded-full object-cover border-2 border-brand-500/50 shadow shrink-0"
            />
            <div className="min-w-0">
              <span className="block font-extrabold text-white text-sm md:text-base tracking-tight leading-tight truncate">
                {status?.restaurantName || 'Chourasiya Chinese 🍜'}
              </span>
              <span className="block text-[10px] text-brand-400 uppercase tracking-widest font-bold truncate">Admin Console • Kitchen Ops</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0 md:hidden">
            <button
              type="button"
              onClick={playBellStrike}
              className="text-xs font-bold text-amber-300 bg-amber-500/20 px-2.5 py-2 rounded-lg min-h-[38px] flex items-center justify-center"
              title="Test bell"
            >
              🔔
            </button>
            <button
              onClick={() => setMobileAdminOpen(!mobileAdminOpen)}
              className="p-2 text-gray-400 hover:text-white bg-gray-800 rounded-lg text-sm min-w-[38px] min-h-[38px] flex items-center justify-center"
              aria-label="Toggle admin navigation"
            >
              {mobileAdminOpen ? <FiX className="text-xl" /> : <FiMenu className="text-xl" />}
            </button>
          </div>
        </div>

        {/* Top Single-Click Restaurant Open / Close Toggle */}
        <div className="px-4 pt-4 pb-4 md:pb-0">
          <button
            type="button"
            disabled={togglingRestaurant}
            onClick={handleToggleRestaurant}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-extrabold transition border ${
              status?.open
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
            } disabled:opacity-60`}
            title={status?.open ? 'Click to Close Restaurant' : 'Click to Open Restaurant'}
          >
            <span className="inline-flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${status?.open ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`}></span>
              <span>{status?.open ? 'Restaurant OPEN' : 'Restaurant CLOSED'}</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-black/30 text-white">
              {togglingRestaurant ? '...' : status?.open ? 'Close' : 'Open'}
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className={`p-4 space-y-1.5 ${mobileAdminOpen ? 'block' : 'hidden md:block'}`}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin'}
              onClick={() => setMobileAdminOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${isActive
                  ? 'bg-brand-600 text-white shadow-md'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`
              }
            >
              <div className="flex items-center space-x-3">
                <span className="text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="bg-rose-500 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full shadow animate-pulse">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Footer User Info & Exit */}
      <div className={`p-4 border-t border-gray-800 space-y-2.5 ${mobileAdminOpen ? 'block' : 'hidden md:block'}`}>
        {/* Order Bell Status & Test */}
        <div className="p-2.5 bg-gray-800/80 rounded-xl border border-gray-700/60 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[11px] font-bold text-gray-300">Order Bell Active</span>
          </div>
          <button
            type="button"
            onClick={playBellStrike}
            className="text-[11px] font-bold text-amber-300 hover:text-white bg-amber-500/20 hover:bg-amber-500/40 px-2 py-0.5 rounded-lg transition"
            title="Click to test kitchen bell ring"
          >
            🔔 Test Ring
          </button>
        </div>

        {user && (
          <div className="px-3 py-2 rounded-xl bg-gray-800/60 border border-gray-800 text-xs">
            <span className="block font-bold text-white truncate">{user.fullName}</span>
            <span className="block text-[11px] text-gray-400 truncate">{user.email}</span>
          </div>
        )}

        <Link
          to="/"
          className="flex items-center space-x-2 text-xs font-semibold text-gray-400 hover:text-white px-3 py-2 rounded-lg hover:bg-gray-800 transition"
        >
          <FiArrowLeft />
          <span>Back to Restaurant Site</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center space-x-2 text-xs font-bold text-rose-300 hover:text-white bg-rose-500/15 hover:bg-rose-600/80 px-3 py-2.5 rounded-xl transition"
        >
          <FiLogOut />
          <span>Logout Admin</span>
        </button>
      </div>
    </aside>
  );
};
