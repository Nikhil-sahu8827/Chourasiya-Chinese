import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from '../components/PasswordInput';
import { OtpVerificationCard } from '../components/OtpVerificationCard';
import { FiUser, FiMail, FiPhone, FiArrowLeft, FiUserPlus, FiX } from 'react-icons/fi';

export const Register = () => {
  const { sendCustomerRegisterOtp, verifyCustomerRegisterOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpMeta, setOtpMeta] = useState({ cooldown: 60, expiry: 300 });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms and Conditions to create your account.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await sendCustomerRegisterOtp({ fullName, email, mobileNumber, password });
      setEmail(res?.email || email.trim().toLowerCase());
      setOtpMeta({
        cooldown: res?.resendCooldownSeconds ?? 60,
        expiry: res?.expiresInSeconds ?? 300,
      });
      toast.success(res?.message || '6-digit verification OTP sent to your email!');
      setOtpStep(true);
    } catch (err) {
      setErrorMsg(err.message || 'Could not send verification OTP. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (otp) => {
    await verifyCustomerRegisterOtp({ email, otp });
    toast.success('Email verified & customer account created! Welcome to Chourasiya Chinese 🍜');
    navigate('/menu');
  };

  const handleResendOtp = async () => {
    return await resendOtp({ email, purpose: 'CUSTOMER_REGISTER' });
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
        <div className="lg:col-span-2 bg-gradient-to-br from-gray-900 via-gray-900 to-brand-900 text-white p-6 sm:p-8 flex flex-col justify-between">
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
              Create your customer account in seconds to save your details, browse today&apos;s menu, and order faster.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 space-y-2 text-xs text-gray-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-400" />
              <span>Quick 1-Tap Reordering</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Live Order Confirmation Alerts</span>
            </div>
          </div>
        </div>

        {/* Right Customer Registration Form / OTP Step */}
        <div className="lg:col-span-3 p-6 sm:p-8 lg:p-10 bg-white">
          {otpStep ? (
            <OtpVerificationCard
              email={email}
              title="Verify Your Email"
              subtitle="Enter the 6-digit OTP sent to your email to complete your customer registration."
              initialCooldownSeconds={otpMeta.cooldown}
              initialExpirySeconds={otpMeta.expiry}
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onBack={() => setOtpStep(false)}
              backLabel="Edit registration details"
            />
          ) : (
            <>
          <div className="mb-5">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider text-brand-700 bg-brand-50 border border-brand-200 px-3 py-1 rounded-full mb-2">
              Customer Registration
            </span>
            <h1 className="section-heading text-gray-900">Create Customer Account</h1>
            <p className="text-sm text-gray-500 mt-1">
              Sign up to start ordering from Chourasiya Chinese.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <div>
              <label htmlFor="reg-fullname" className="block label-text text-gray-700 mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base pointer-events-none" />
                <input
                  id="reg-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50/80 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-email" className="block label-text text-gray-700 mb-1.5">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50/80 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-mobile" className="block label-text text-gray-700 mb-1.5">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base pointer-events-none" />
                  <input
                    id="reg-mobile"
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="10-digit mobile number"
                    autoComplete="tel"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-gray-50/80 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PasswordInput
                id="reg-password"
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                autoComplete="new-password"
              />

              <PasswordInput
                id="reg-confirm-password"
                label="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer select-none text-xs sm:text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500 shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setTermsOpen(true)}
                    className="font-semibold text-brand-600 hover:text-brand-700 underline underline-offset-2"
                  >
                    Terms and Conditions
                  </button>{' '}
                  of Chourasiya Chinese.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-brand-500/25 gap-2 transition disabled:opacity-60"
            >
              <FiUserPlus className="text-lg" />
              <span>{submitting ? 'Sending Verification OTP...' : 'Continue & Verify Email'}</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
            Already have a customer account?{' '}
            <Link
              to="/login"
              className="font-bold text-brand-600 hover:text-brand-700 underline underline-offset-4 transition"
            >
              Login here
            </Link>
          </div>
            </>
          )}
        </div>
      </div>

      {/* Terms Modal */}
      {termsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 animate-slide-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-extrabold text-gray-900">Terms & Conditions</h2>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                aria-label="Close terms dialog"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <FiX className="text-xl" />
              </button>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-gray-600 list-disc pl-5 mb-5">
              <li>Orders are fulfilled within the 2.5 km restaurant delivery zone.</li>
              <li>Payment is collected via Cash on Delivery (COD) at doorstep.</li>
              <li>Please provide an accurate mobile number and delivery address for coordination.</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setTermsOpen(false);
              }}
              className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition"
            >
              Accept & Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
