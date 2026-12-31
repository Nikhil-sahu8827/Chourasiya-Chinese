import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FiKey, FiMail, FiX, FiCheckCircle, FiSend } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { OtpVerificationCard } from './OtpVerificationCard';
import { PasswordInput } from './PasswordInput';

export const ForgotPasswordModal = ({ isOpen, onClose, initialEmail = '', onSuccess, dark = false }) => {
  const { sendForgotPasswordOtp, verifyForgotPasswordOtp, resetPasswordWithOtp, resendOtp } = useAuth();

  const [step, setStep] = useState('EMAIL'); // 'EMAIL' | 'OTP' | 'RESET' | 'DONE'
  const [email, setEmail] = useState(initialEmail);
  const [otpMeta, setOtpMeta] = useState({ cooldown: 60, expiry: 300 });
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setStep('EMAIL');
    setErrorMsg('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    onClose();
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const normalized = email.trim().toLowerCase();
      const res = await sendForgotPasswordOtp({ email: normalized });
      setEmail(normalized);
      setOtpMeta({
        cooldown: res?.resendCooldownSeconds ?? 60,
        expiry: res?.expiresInSeconds ?? 300,
      });
      toast.success(res?.message || 'Verification code sent if the email is registered.');
      setStep('OTP');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (otp) => {
    const res = await verifyForgotPasswordOtp({ email, otp });
    setResetToken(res.resetToken);
    toast.success('OTP verified! Please set your new password.');
    setStep('RESET');
  };

  const handleResendOtp = async () => {
    return await resendOtp({ email, purpose: 'FORGOT_PASSWORD' });
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordWithOtp({
        email,
        resetToken,
        newPassword,
        confirmPassword,
      });
      toast.success('Password Reset Successful! You can now sign in.');
      setStep('DONE');
      if (onSuccess) onSuccess(email);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm px-4 py-6 overflow-y-auto">
      <div
        className={`w-full max-w-md rounded-2xl p-6 shadow-2xl border animate-slide-up ${
          dark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-gray-100 text-gray-900'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 font-extrabold text-lg">
            <FiKey className={dark ? 'text-amber-400' : 'text-brand-600'} />
            <h2>Reset Password</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close password reset modal"
            className={`p-1.5 rounded-lg transition ${
              dark
                ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
            }`}
          >
            <FiX className="text-xl" />
          </button>
        </div>

        {step === 'EMAIL' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <p className={`text-xs sm:text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              Enter your registered email address. We&apos;ll send a 6-digit OTP to verify your identity.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium border ${
                  dark
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="forgot-email"
                className={`block label-text mb-1.5 ${dark ? 'text-gray-300' : 'text-gray-700'}`}
              >
                Registered Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FiMail
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-base pointer-events-none ${
                    dark ? 'text-gray-500' : 'text-gray-400'
                  }`}
                />
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm transition focus:outline-none focus:ring-2 ${
                    dark
                      ? 'bg-gray-800/90 border-gray-700 text-white placeholder-gray-500 focus:border-brand-500 focus:ring-brand-500/30'
                      : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:ring-brand-500/20'
                  }`}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                  dark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-700 text-white shadow inline-flex items-center gap-2 transition disabled:opacity-60"
              >
                <FiSend />
                <span>{submitting ? 'Sending OTP...' : 'Send OTP'}</span>
              </button>
            </div>
          </form>
        )}

        {step === 'OTP' && (
          <OtpVerificationCard
            email={email}
            title="Verify Password Reset"
            subtitle="Enter the 6-digit OTP sent to your email to continue."
            initialCooldownSeconds={otpMeta.cooldown}
            initialExpirySeconds={otpMeta.expiry}
            onVerify={handleVerifyOtp}
            onResend={handleResendOtp}
            onBack={() => setStep('EMAIL')}
            backLabel="Change email address"
            dark={dark}
          />
        )}

        {step === 'RESET' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className={`text-xs sm:text-sm ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
              Email verified for <strong className={dark ? 'text-white' : 'text-gray-900'}>{email}</strong>. Choose a strong new password.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium border ${
                  dark
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {errorMsg}
              </div>
            )}

            <PasswordInput
              id="reset-new-password"
              label="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              dark={dark}
            />

            <PasswordInput
              id="reset-confirm-password"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              dark={dark}
            />

            <button
              type="submit"
              disabled={submitting}
              className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-bold text-sm py-3 px-5 shadow-lg transition disabled:opacity-60"
            >
              {submitting ? 'Saving Password...' : 'Save New Password'}
            </button>
          </form>
        )}

        {step === 'DONE' && (
          <div className="text-center space-y-4 py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center text-3xl">
              <FiCheckCircle />
            </div>
            <div>
              <h3 className={`text-lg font-extrabold ${dark ? 'text-white' : 'text-gray-900'}`}>
                Password Reset Successful
              </h3>
              <p className={`text-xs sm:text-sm mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                Your password has been updated securely. You can now sign in with your new password.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
