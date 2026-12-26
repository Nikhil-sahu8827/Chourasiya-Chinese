import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { useAuth } from '../context/AuthContext';
import { FiShoppingBag, FiMenu, FiX, FiShield, FiLogOut, FiUser } from 'react-icons/fi';
import toast from 'react-hot-toast';

export const Navbar = ({ onOpenCart }) => {
  const { cartCount } = useCart();
  const { status } = useRestaurantStatus();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    const wasAdmin = isAdmin;
    logout();
    setMobileMenuOpen(false);
    toast.success('Signed out successfully.');
    navigate(wasAdmin ? '/admin/login' : '/auth', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">

          {/* Logo & Status Badge */}
          <div className="flex items-center space-x-2.5 sm:space-x-4 min-w-0">
            <Link to="/" className="flex items-center space-x-2.5 min-w-0">
              <img
                src="/images/restaurant-logo.jpg"
                alt={status?.restaurantName || 'Chourasiya Chinese'}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover border-2 border-brand-500/40 shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <span className="text-base sm:text-lg lg:text-xl font-extrabold tracking-tight text-gray-900 block leading-tight truncate max-w-[140px] min-[375px]:max-w-[180px] sm:max-w-[260px] lg:max-w-none">
                  {status?.restaurantName || 'Chourasiya Chinese 🍜'}
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-brand-600 block uppercase tracking-wider truncate">
                  Artisanal Kitchen
                </span>
              </div>
            </Link>

            {/* Restaurant Open/Closed Pill */}
            <div className={`hidden lg:inline-flex items-center px-2.5 py-1 rounded-full label-text shrink-0 ${
              status?.open
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}>
              <span className={`w-2 h-2 rounded-full mr-1.5 ${status?.open ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
              {status?.open ? 'OPEN NOW' : 'CLOSED'}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center space-x-4 lg:space-x-7 shrink-0">
            <Link to="/" className="text-sm font-semibold text-gray-700 hover:text-brand-600 transition whitespace-nowrap">
              Home
            </Link>
            <Link to="/menu" className="text-sm font-semibold text-gray-700 hover:text-brand-600 transition whitespace-nowrap">
              Food Menu
            </Link>
            <Link
              to="/my-orders"
              className="inline-flex items-center text-sm font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-3 py-1.5 rounded-xl shadow-xs transition whitespace-nowrap"
            >
              <span>📦 My Orders</span>
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center text-sm font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl shadow-xs transition whitespace-nowrap"
              >
                <FiShield className="mr-1.5 text-amber-600 text-base shrink-0" /> Admin Console
              </Link>
            )}
          </nav>

          {/* Action Buttons: Cart & Account */}
          <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
            {isAuthenticated && user ? (
              <div className="hidden md:flex items-center">
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-800 transition max-w-[180px]"
                  title="My Profile"
                >
                  <FiUser className="text-brand-600 shrink-0" />
                  <span className="truncate">My Profile</span>
                </Link>
              </div>
            ) : (
              <Link
                to="/auth"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 transition"
              >
                <FiUser className="text-sm" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Shopping Cart Button */}
            <button
              onClick={onOpenCart}
              className="relative p-2.5 rounded-xl text-gray-700 hover:bg-gray-100 transition focus:outline-none"
              aria-label="Shopping Cart"
            >
              <FiShoppingBag className="text-2xl text-gray-800" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-brand-600 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-md animate-bounce">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-gray-700 hover:bg-gray-100 focus:outline-none"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <FiX className="text-2xl" /> : <FiMenu className="text-2xl" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-200 px-4 pt-3 pb-6 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-gray-100">
            <span className="text-xs font-semibold text-gray-500">Status</span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
              status?.open ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}>
              {status?.open ? 'OPEN NOW' : 'CLOSED'}
            </span>
          </div>

          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-800 hover:bg-brand-50"
          >
            Home
          </Link>
          <Link
            to="/menu"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-800 hover:bg-brand-50"
          >
            Food Menu
          </Link>
          <Link
            to="/my-orders"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-gray-800 hover:bg-brand-50"
          >
            My Orders
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-base font-bold text-amber-700 bg-amber-50"
            >
              🛡️ Admin Console
            </Link>
          )}
          {isAuthenticated ? (
            <Link
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-base font-bold text-gray-800 bg-gray-100 hover:bg-gray-200"
            >
              <FiUser className="text-brand-600" />
              <span>My Profile ({user?.fullName})</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-base font-bold text-white bg-brand-600 text-center"
            >
              Sign In
            </Link>
          )}
        </div>
      )}
    </header>
  );
};
