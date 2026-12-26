import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from '../components/PasswordInput';
import { FiMail, FiArrowLeft, FiLogIn, FiKey, FiX } from 'react-icons/fi';

export const CustomerLogin = () => {
  const { loginCustomer, resetCustomerPassword, getRememberedCustomerIdentifier } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState(() => getRememberedCustomerIdentifier());
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(getRememberedCustomerIdentifier()));
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetError, setResetError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginCustomer({ identifier, password, rememberMe });
      toast.success('Welcome back to Chourasiya Chinese! 🍜');
      navigate('/menu');
    } catch (err) {
      setErrorMsg(err.message || 'Login failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('New password and confirm password do not match.');
      return;
    }
    try {
      await resetCustomerPassword({ identifier: resetIdentifier, newPassword: resetNewPassword });
      toast.success('Password updated! You can now sign in.');
      setIdentifier(resetIdentifier);
      setForgotOpen(false);
      setResetIdentifier('');
      setResetNewPassword('');
      setResetConfirmPassword('');
    } catch (err) {
      setResetError(err.message || 'Could not reset password.');
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-950 px-4 py-8 sm:py-12">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/login-hero-food.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-gray-950/90 via-gray-900/80 to-brand-950/85"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-white animate-slide-up">
        {/* Left Brand Showcase Panel */}
        <div className="lg:col-span-2 relative bg-gradient-to-br from-gray-900 via-gray-900 to-brand-900 text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-300 hover:text-white transition mb-6"
            >
              <FiArrowLeft />
              <span>Back to Portal</span>
            </Link>

            <div className="flex items-center gap-2.5 mb-3">
              <span className="text-2xl sm:text-3xl" aria-hidden="true">🍜</span>
              <span className="font-script text-2xl sm:text-3xl text-white">
                Chourasiya <span className="text-brand-400">Chinese</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
              Sizzling Indo-Chinese favorites cooked fresh to order. Sign in to explore the menu and track your delivery live.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 space-y-2 text-xs text-gray-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>2.5 km Express Doorstep Delivery</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>Cash on Delivery (COD) Available</span>
            </div>
          </div>
        </div>

        {/* Right Customer Login Form */}
        <div className="lg:col-span-3 p-6 sm:p-8 lg:p-10 bg-white">
          <div className="mb-6">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 border border-brand-200 px-3 py-1 rounded-full mb-2.5">
              Customer Portal
            </span>
            <h1 className="section-heading text-gray-900">Customer Login</h1>
            <p className="text-sm text-gray-500 mt-1">
              Sign in with your email address or 10-digit mobile number.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="customer-identifier" className="block label-text text-gray-700 mb-1.5">
                Email or Mobile Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base pointer-events-none" />
                <input
                  id="customer-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or 9876543210"
                  autoComplete="username"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50/80 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
                />
              </div>
            </div>

            <PasswordInput
              id="customer-password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setResetIdentifier(identifier);
                  setResetError('');
                  setForgotOpen(true);
                }}
                className="text-sm font-semibold text-brand-600 hover:text-brand-700 transition"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-brand-500/25 gap-2 transition disabled:opacity-60"
            >
              <FiLogIn className="text-lg" />
              <span>{submitting ? 'Signing In...' : 'Login'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
            Don&apos;t have a customer account?{' '}
            <Link
              to="/register"
              className="font-bold text-brand-600 hover:text-brand-700 underline underline-offset-4 transition"
            >
              Create Customer Account
            </Link>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-gray-900 font-extrabold text-lg">
                <FiKey className="text-brand-600" />
                <h2>Reset Password</h2>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close password reset modal"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              >
                <FiX className="text-xl" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-500 mb-4">
              Enter your registered email or mobile number and choose a new password.
            </p>

            {resetError && (
              <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 font-medium">
                {resetError}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label htmlFor="reset-identifier" className="block label-text text-gray-700 mb-1">
                  Registered Email or Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reset-identifier"
                  type="text"
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="you@example.com or 9876543210"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <PasswordInput
                id="reset-new-password"
                label="New Password"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
              />

              <PasswordInput
                id="reset-confirm-password"
                label="Confirm New Password"
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-700 text-white shadow transition"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
