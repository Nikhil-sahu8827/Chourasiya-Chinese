import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../../components/PasswordInput';
import { OtpVerificationCard } from '../../components/OtpVerificationCard';
import { FiUser, FiMail, FiPhone, FiArrowLeft, FiShield, FiUserPlus } from 'react-icons/fi';

export const AdminRegister = () => {
  const { sendAdminRegisterOtp, verifyAdminRegisterOtp, resendOtp, adminRegistrationCompleted } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpMeta, setOtpMeta] = useState({ cooldown: 60, expiry: 300 });

  // One-time admin registration UI guard
  if (adminRegistrationCompleted) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await sendAdminRegisterOtp({ fullName, email, mobileNumber, password });
      setEmail(res?.email || email.trim().toLowerCase());
      setOtpMeta({
        cooldown: res?.resendCooldownSeconds ?? 60,
        expiry: res?.expiresInSeconds ?? 300,
      });
      toast.success(res?.message || '6-digit admin verification OTP sent!');
      setOtpStep(true);
    } catch (err) {
      setErrorMsg(err.message || 'Could not send admin verification OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (otp) => {
    await verifyAdminRegisterOtp({ email, otp });
    toast.success('Admin email verified! One-time setup complete.');
    navigate('/admin', { replace: true });
  };

  const handleResendOtp = async () => {
    return await resendOtp({ email, purpose: 'ADMIN_REGISTER' });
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

      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-gray-900/90 border border-gray-800 backdrop-blur-xl p-6 sm:p-8 shadow-2xl text-white animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition"
          >
            <FiArrowLeft />
            <span>Back to Admin Login</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full">
            <FiShield className="text-xs" />
            <span>One-Time Setup</span>
          </span>
        </div>

        {otpStep ? (
          <OtpVerificationCard
            email={email}
            title="Verify Admin Email"
            subtitle="Enter the 6-digit OTP sent to your email to complete one-time admin setup."
            initialCooldownSeconds={otpMeta.cooldown}
            initialExpirySeconds={otpMeta.expiry}
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onBack={() => setOtpStep(false)}
            backLabel="Edit admin details"
            dark={true}
          />
        ) : (
          <>
        <div className="text-center mb-6">
          <p className="font-script text-xl text-brand-400 mb-0.5">Chourasiya Chinese 🍜</p>
          <h1 className="section-heading !text-white">Admin Registration</h1>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Create the primary restaurant administrator account. This setup option hides automatically once completed.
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
            <label htmlFor="admin-reg-name" className="block label-text text-gray-300 mb-1.5">
              Admin Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-base pointer-events-none" />
              <input
                id="admin-reg-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Restaurant owner / manager name"
                autoComplete="name"
                required
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-700 bg-gray-800/90 text-sm text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-reg-email" className="block label-text text-gray-300 mb-1.5">
                Email <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-base pointer-events-none" />
                <input
                  id="admin-reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@chourasiyachinese.com"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-700 bg-gray-800/90 text-sm text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-reg-mobile" className="block label-text text-gray-300 mb-1.5">
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 text-base pointer-events-none" />
                <input
                  id="admin-reg-mobile"
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="10-digit mobile number"
                  autoComplete="tel"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-700 bg-gray-800/90 text-sm text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PasswordInput
              id="admin-reg-password"
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              autoComplete="new-password"
              dark={true}
            />

            <PasswordInput
              id="admin-reg-confirm-password"
              label="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
              dark={true}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-amber-600 hover:from-brand-600 hover:to-amber-700 text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-brand-500/25 gap-2 transition disabled:opacity-60"
          >
            <FiUserPlus className="text-lg" />
            <span>{submitting ? 'Sending Verification OTP...' : 'Continue & Verify Email'}</span>
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-gray-800 text-center text-xs sm:text-sm text-gray-400">
          Already registered?{' '}
          <Link
            to="/admin/login"
            className="font-bold text-amber-400 hover:text-amber-300 underline underline-offset-4 transition"
          >
            Go to Admin Login
          </Link>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
