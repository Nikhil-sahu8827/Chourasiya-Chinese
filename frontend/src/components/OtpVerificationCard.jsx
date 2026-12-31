import React, { useEffect, useRef, useState } from 'react';
import { FiMail, FiCheckCircle, FiRefreshCw, FiArrowLeft, FiClock } from 'react-icons/fi';

function formatTimer(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const OtpVerificationCard = ({
  email,
  title = 'Verify Your Email',
  subtitle = 'Enter the 6-digit verification code sent to your email address.',
  initialCooldownSeconds = 60,
  initialExpirySeconds = 300,
  onVerify,
  onResend,
  onBack,
  backLabel = 'Change details',
  dark = false,
}) => {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);
  const [expiresIn, setExpiresIn] = useState(initialExpirySeconds);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const otpValue = digits.join('');
  const isComplete = otpValue.length === 6 && /^\d{6}$/.test(otpValue);

  const handleChange = (index, value) => {
    const cleaned = value.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((char, idx) => {
        next[idx] = char;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((char, idx) => {
      next[idx] = char;
    });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (verifying || resending) return;
    if (!isComplete) {
      setErrorMsg('Please enter all 6 digits of the OTP.');
      return;
    }
    if (expiresIn <= 0) {
      setErrorMsg('This OTP has expired. Please click Resend OTP to receive a new code.');
      return;
    }

    setErrorMsg('');
    setInfoMsg('');
    setVerifying(true);
    try {
      await onVerify(otpValue);
    } catch (err) {
      setErrorMsg(err?.message || 'OTP verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || resending || verifying) return;
    setErrorMsg('');
    setInfoMsg('');
    setResending(true);
    try {
      const res = await onResend();
      setDigits(['', '', '', '', '', '']);
      setCooldown(res?.resendCooldownSeconds ?? initialCooldownSeconds);
      setExpiresIn(res?.expiresInSeconds ?? initialExpirySeconds);
      setInfoMsg(res?.message || `A new 6-digit OTP has been sent to ${email}.`);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not resend OTP. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-5">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={verifying || resending}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold transition disabled:opacity-50 ${
            dark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <FiArrowLeft />
          <span>{backLabel}</span>
        </button>
      )}

      <div>
        <h2 className={`text-xl sm:text-2xl font-extrabold ${dark ? 'text-white' : 'text-gray-900'}`}>
          {title}
        </h2>
        <p className={`text-xs sm:text-sm mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
          {subtitle}
        </p>
      </div>

      <div
        className={`flex items-center gap-3 rounded-xl px-4 py-3 border ${
          dark
            ? 'bg-gray-800/80 border-gray-700 text-gray-200'
            : 'bg-brand-50/70 border-brand-200 text-gray-800'
        }`}
      >
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            dark ? 'bg-brand-500/20 text-brand-400' : 'bg-brand-100 text-brand-600'
          }`}
        >
          <FiMail className="text-base" />
        </div>
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
            OTP sent to
          </p>
          <p className="text-sm font-bold truncate">{email}</p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border ${
            dark
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-medium border ${
            dark
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          {infoMsg}
        </div>
      )}

      <form onSubmit={handleVerifySubmit} className="space-y-5">
        <div>
          <label
            className={`block text-xs font-bold uppercase tracking-wider mb-2.5 ${
              dark ? 'text-gray-300' : 'text-gray-700'
            }`}
          >
            Enter 6-Digit OTP
          </label>
          <div className="grid grid-cols-6 gap-2 sm:gap-3" onPaste={handlePaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                value={digit}
                disabled={verifying || resending}
                aria-label={`OTP digit ${index + 1}`}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className={`w-full h-12 sm:h-14 text-center text-lg sm:text-2xl font-extrabold rounded-xl border transition focus:outline-none focus:ring-2 ${
                  dark
                    ? 'bg-gray-800 border-gray-700 text-white focus:border-brand-500 focus:ring-brand-500/30'
                    : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-brand-500 focus:ring-brand-500/20'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              expiresIn <= 60
                ? 'text-rose-500'
                : dark
                ? 'text-gray-400'
                : 'text-gray-500'
            }`}
          >
            <FiClock />
            <span>
              {expiresIn > 0 ? `Expires in ${formatTimer(expiresIn)}` : 'OTP expired'}
            </span>
          </span>

          <button
            type="button"
            onClick={handleResendClick}
            disabled={cooldown > 0 || resending || verifying}
            className={`inline-flex items-center gap-1.5 font-bold transition disabled:opacity-50 disabled:cursor-not-allowed ${
              dark
                ? 'text-amber-400 hover:text-amber-300'
                : 'text-brand-600 hover:text-brand-700'
            }`}
          >
            <FiRefreshCw className={resending ? 'animate-spin' : ''} />
            <span>
              {resending
                ? 'Sending...'
                : cooldown > 0
                ? `Resend OTP in ${cooldown}s`
                : 'Resend OTP'}
            </span>
          </button>
        </div>

        <button
          type="submit"
          disabled={verifying || resending || !isComplete || expiresIn <= 0}
          className="btn-touch w-full rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-brand-500/25 flex items-center justify-center gap-2 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {verifying ? (
            <>
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              <span>Verifying OTP...</span>
            </>
          ) : (
            <>
              <FiCheckCircle className="text-lg" />
              <span>Verify OTP</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
