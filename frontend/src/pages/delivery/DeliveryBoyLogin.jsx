import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../../components/PasswordInput';
import { FiTruck, FiArrowLeft, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

export const DeliveryBoyLogin = () => {
  const { loginDeliveryBoy, getRememberedDeliveryIdentifier } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState(() => getRememberedDeliveryIdentifier());
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(getRememberedDeliveryIdentifier()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your registered mobile/email and password.');
      return;
    }

    setLoading(true);
    try {
      await loginDeliveryBoy({ identifier: identifier.trim(), password, rememberMe });
      toast.success('Welcome to Chourasiya Chinese Delivery Portal!');
      navigate('/delivery/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <Link
          to="/auth"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-400 hover:text-white transition"
        >
          <FiArrowLeft />
          <span>Back to Portal Selection</span>
        </Link>

        <div className="bg-white/5 border border-white/10 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-3xl mx-auto">
              <FiTruck />
            </div>
            <h1 className="text-2xl font-black tracking-tight">Delivery Partner Login</h1>
            <p className="text-xs text-gray-400">
              Chourasiya Chinese • Sign in with the mobile number or email registered by your admin
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-start space-x-2">
              <FiAlertCircle className="shrink-0 mt-0.5 text-base" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">
                Mobile Number or Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="10-digit mobile or email"
                className="w-full px-4 py-3 rounded-xl bg-gray-900 border border-gray-700 text-white placeholder-gray-500 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">
                Password
              </label>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="!bg-gray-900 !border-gray-700 !text-white !placeholder-gray-500 focus:!border-emerald-500"
              />
            </div>

            <label className="flex items-center space-x-2 text-xs text-gray-400 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded text-emerald-500 bg-gray-800 border-gray-600"
              />
              <span>Remember my mobile / email on this device</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm shadow-lg transition disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In to Delivery Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
