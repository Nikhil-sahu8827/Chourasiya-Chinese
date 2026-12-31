import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../../components/PasswordInput';
import { ForgotPasswordModal } from '../../components/ForgotPasswordModal';
import { FiPhone, FiShield, FiArrowLeft, FiLogIn, FiUserPlus } from 'react-icons/fi';

export const AdminLogin = () => {
  const { loginAdmin, adminRegistrationCompleted } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginAdmin({ identifier, password, rememberMe });
      toast.success('Admin console unlocked! 👨‍🍳');
      navigate('/admin');
    } catch (err) {
      setErrorMsg(err.message || 'Admin login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-950 px-4 py-8 sm:py-12">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url('/images/login-hero-food.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-gray-950 via-gray-900/95 to-amber-950/80"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-gray-900/90 border border-gray-800 backdrop-blur-xl p-6 sm:p-8 shadow-2xl text-white animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition"
          >
            <FiArrowLeft />
            <span>Back to Portal</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full">
            <FiShield className="text-xs" />
            <span>Admin Only</span>
          </span>
        </div>

        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-brand-500 to-amber-600 flex items-center justify-center text-2xl shadow-lg shadow-brand-500/25">
            👨‍🍳
          </div>
          <p className="font-script text-xl text-brand-400 mb-0.5">Chourasiya Chinese 🍜</p>
          <h1 className="section-heading !text-white">Admin Login</h1>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Sign in to manage kitchen orders, menu items & restaurant status.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-sm text-rose-200 font-medium"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label htmlFor="admin-identifier" className="block label-text text-gray-300 mb-1.5">
              Mobile Number or Email <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-base pointer-events-none" />
              <input
                id="admin-identifier"
                name="admin-login-id"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="9876543210 or admin@restaurant.com"
                autoComplete="off"
                required
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-700 bg-gray-800/90 text-sm text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition"
              />
            </div>
          </div>

          <PasswordInput
            id="admin-password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter admin password"
            autoComplete="new-password"
            dark={true}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-sm text-gray-300">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-brand-500 focus:ring-brand-500"
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-sm font-semibold text-amber-400 hover:text-amber-300 transition"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-amber-600 hover:from-brand-600 hover:to-amber-700 text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-brand-500/25 gap-2 transition disabled:opacity-60"
          >
            <FiLogIn className="text-lg" />
            <span>{submitting ? 'Signing In...' : 'Login to Admin Console'}</span>
          </button>
        </form>

        {/* Visible ONLY before first admin registration is completed */}
        {!adminRegistrationCompleted && (
          <div className="mt-6 pt-5 border-t border-gray-800">
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-center space-y-2.5">
              <p className="text-xs text-amber-200 font-medium">
                First-time setup: No admin account has been registered yet.
              </p>
              <Link
                to="/admin/register"
                className="btn-touch w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-gray-950 font-extrabold text-xs sm:text-sm py-2.5 px-4 gap-2 transition"
              >
                <FiUserPlus className="text-base" />
                <span>Admin Registration (One-Time Setup)</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      <ForgotPasswordModal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={identifier.includes('@') ? identifier : ''}
        onSuccess={(resetEmail) => setIdentifier(resetEmail)}
        dark={true}
      />
    </div>
  );
};
