import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { FiUser, FiShield, FiTruck, FiArrowRight, FiCheckCircle } from 'react-icons/fi';

export const AuthLanding = () => {
  const { isAuthenticated, isAdmin, isDeliveryBoy, user } = useAuth();
  const { status } = useRestaurantStatus();

  const authOptions = [
    {
      id: 'customer',
      title: 'Customer Login',
      subtitle: 'Order Fresh & Hot Chinese',
      description:
        'Browse sizzling noodles, Manchurian & starters, place Cash on Delivery orders, and track live kitchen updates.',
      to: '/login',
      cta: 'Continue as Customer',
      icon: FiUser,
      accentBg: 'bg-brand-500/15 text-brand-400 border-brand-500/30',
      buttonClass:
        'bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white shadow-lg shadow-brand-600/30',
      secondaryLink: {
        label: 'New here? Create Customer Account',
        to: '/register',
      },
    },
    {
      id: 'delivery',
      title: 'Delivery Partner',
      subtitle: 'Rider Portal',
      description:
        'View your assigned orders, contact customers directly, and mark deliveries completed.',
      to: '/delivery/login',
      cta: 'Delivery Partner Login',
      icon: FiTruck,
      accentBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      buttonClass:
        'bg-emerald-600/90 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-700/25',
      secondaryLink: null,
    },
    {
      id: 'admin',
      title: 'Admin Login',
      subtitle: 'Kitchen & Store Console',
      description:
        'Manage incoming customer orders with instant audio alerts, update menu availability, and configure daily hours.',
      to: '/admin/login',
      cta: 'Sign In to Admin Console',
      icon: FiShield,
      accentBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      buttonClass:
        'bg-white/10 hover:bg-white/20 text-white border border-white/25 backdrop-blur-sm',
      secondaryLink: null,
    },
  ];

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-gray-950 text-white">
      {/* Restaurant Background Image + Atmospheric Overlay */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-105"
        style={{ backgroundImage: "url('/images/login-hero-food.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-gray-950/90 via-gray-950/80 to-gray-950/95"
        aria-hidden="true"
      />

      {/* Ambient Glow Accents */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-brand-600/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-amber-500/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Restaurant Branding Header */}
        <div className="text-center space-y-3 sm:space-y-4 mb-8 sm:mb-12 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs sm:text-sm font-semibold text-amber-200">
            <span
              className={`w-2 h-2 rounded-full ${
                status?.open ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
            />
            <span>{status?.open ? 'Kitchen Open Now' : 'Kitchen Currently Closed'}</span>
            <span className="text-white/30">•</span>
            <span>COD Delivery</span>
          </div>

          <div className="flex items-center justify-center gap-3">
            <img
              src="/images/restaurant-logo.jpg"
              alt={status?.restaurantName || 'Chourasiya Chinese'}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-amber-400/60 shadow-lg shrink-0"
            />
            <h1 className="font-script text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight">
              Chourasiya <span className="text-brand-400">Chinese</span>
            </h1>
          </div>

          <p className="text-sm sm:text-base lg:text-lg text-gray-300 max-w-xl mx-auto leading-relaxed">
            Good Food • Great Mood — Choose your portal to order steaming wok-tossed classics or manage restaurant operations.
          </p>
        </div>

        {/* Active Session Banner (if already logged in) */}
        {isAuthenticated && user && (
          <div className="w-full max-w-3xl mb-6 px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2 text-emerald-200 font-medium">
              <FiCheckCircle className="text-emerald-400 shrink-0 text-base" />
              <span>
                Signed in as <strong className="text-white">{user.fullName}</strong> ({user.role})
              </span>
            </div>
            <Link
              to={isAdmin ? '/admin' : isDeliveryBoy ? '/delivery/dashboard' : '/menu'}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition whitespace-nowrap"
            >
              <span>
                {isAdmin ? 'Open Admin Dashboard' : isDeliveryBoy ? 'Open Delivery Dashboard' : 'Go to Food Menu'}
              </span>
              <FiArrowRight />
            </Link>
          </div>
        )}

        {/* Three Portal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 w-full max-w-5xl">
          {authOptions.map((option) => {
            const Icon = option.icon;
            return (
              <div
                key={option.id}
                className="group relative flex flex-col justify-between rounded-3xl bg-white/[0.08] hover:bg-white/[0.11] border border-white/15 hover:border-brand-400/50 backdrop-blur-xl p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:-translate-y-1 animate-slide-up"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center text-2xl transition-transform duration-300 group-hover:scale-105 ${option.accentBg}`}
                    >
                      <Icon />
                    </div>
                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-300 bg-white/10 px-3 py-1 rounded-full">
                      {option.subtitle}
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-extrabold text-white mb-2.5">
                    {option.title}
                  </h2>

                  <p className="text-sm text-gray-300 leading-relaxed mb-6">
                    {option.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <Link
                    to={option.to}
                    className={`btn-touch w-full rounded-2xl px-5 py-3.5 font-bold text-sm sm:text-base gap-2 transition-all duration-200 ${option.buttonClass}`}
                  >
                    <span>{option.cta}</span>
                    <FiArrowRight className="transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>

                  {option.secondaryLink && (
                    <div className="text-center pt-1">
                      <Link
                        to={option.secondaryLink.to}
                        className="text-xs sm:text-sm font-semibold text-brand-300 hover:text-brand-200 underline underline-offset-4 transition"
                      >
                        {option.secondaryLink.label}
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Note */}
      <footer className="relative z-10 text-center px-4 py-5 text-xs text-gray-400 border-t border-white/10 bg-black/25 backdrop-blur-sm">
        © {new Date().getFullYear()} Chourasiya Chinese 🍜 • Freshly Prepared on Order
      </footer>
    </div>
  );
};
