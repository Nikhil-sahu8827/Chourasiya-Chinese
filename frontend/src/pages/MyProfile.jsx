import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiUser, FiMail, FiPhone, FiLogOut, FiPackage, FiShoppingBag } from 'react-icons/fi';
import toast from 'react-hot-toast';

export const MyProfile = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    const wasAdmin = isAdmin;
    logout();
    toast.success('Signed out successfully.');
    navigate(wasAdmin ? '/admin/login' : '/auth', { replace: true });
  };

  return (
    <div className="page-container !max-w-2xl space-y-6">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-6">
        {/* Profile Header */}
        <div className="flex items-center space-x-4 pb-5 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 text-brand-600 border border-brand-200 flex items-center justify-center text-2xl font-black shrink-0">
            {user?.fullName?.charAt(0)?.toUpperCase() || <FiUser />}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 truncate">
              {user?.fullName || 'Customer'}
            </h1>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-50 text-brand-700 border border-brand-200">
              My Profile
            </span>
          </div>
        </div>

        {/* Account Details */}
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
            <span className="inline-flex items-center gap-2 text-gray-500 font-semibold">
              <FiUser className="text-brand-600" /> Full Name
            </span>
            <span className="font-bold text-gray-900">{user?.fullName || 'N/A'}</span>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
            <span className="inline-flex items-center gap-2 text-gray-500 font-semibold">
              <FiPhone className="text-brand-600" /> Mobile Number
            </span>
            <span className="font-bold text-gray-900">{user?.mobileNumber || 'N/A'}</span>
          </div>

          {user?.email && (
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
              <span className="inline-flex items-center gap-2 text-gray-500 font-semibold">
                <FiMail className="text-brand-600" /> Email
              </span>
              <span className="font-bold text-gray-900 truncate max-w-[60%]">{user.email}</span>
            </div>
          )}
        </div>

        {/* Quick Actions & Logout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            to="/my-orders"
            className="btn-touch flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-sm transition"
          >
            <FiPackage />
            <span>My Orders</span>
          </Link>
          <Link
            to="/menu"
            className="btn-touch flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition"
          >
            <FiShoppingBag />
            <span>Browse Menu</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full btn-touch flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-extrabold text-sm transition"
        >
          <FiLogOut />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};
