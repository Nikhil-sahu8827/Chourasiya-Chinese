import React, { useState } from 'react';
import { FiLock, FiEye, FiEyeOff } from 'react-icons/fi';

/**
 * Reusable password field with accessible show/hide visibility toggle.
 */
export const PasswordInput = ({
  id,
  label = 'Password',
  value,
  onChange,
  placeholder = 'Enter your password',
  autoComplete = 'current-password',
  required = true,
  dark = false,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className={`block label-text mb-1.5 ${dark ? 'text-gray-300' : 'text-gray-700'}`}
      >
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="relative">
        <FiLock
          className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-base pointer-events-none ${
            dark ? 'text-gray-500' : 'text-gray-400'
          }`}
        />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          className={`w-full pl-10 pr-11 py-3 rounded-xl border text-sm transition focus:outline-none focus:ring-2 ${
            dark
              ? 'bg-gray-800/90 border-gray-700 text-white placeholder-gray-500 focus:border-brand-500 focus:ring-brand-500/30'
              : 'bg-gray-50/80 border-gray-200 text-gray-900 placeholder-gray-400 focus:bg-white focus:border-brand-500 focus:ring-brand-500/20'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition ${
            dark
              ? 'text-gray-400 hover:text-white hover:bg-gray-700'
              : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/70'
          }`}
        >
          {visible ? <FiEyeOff className="text-base" /> : <FiEye className="text-base" />}
        </button>
      </div>
    </div>
  );
};
