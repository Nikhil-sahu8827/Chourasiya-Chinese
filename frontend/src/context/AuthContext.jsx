import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { authApi } from '../api/authApi';
import { extractApiErrorMessage, getCurrentPortalRole, getStoredToken } from '../api/axiosClient';

const AuthContext = createContext(null);

const STORAGE_KEYS = {
  ADMIN_REG_COMPLETED: 'adminRegistrationCompleted',
  AUTH_TOKEN: 'chourasiya_auth_token',
  SESSION_USER: 'chourasiya_auth_session',
  ADMIN_TOKEN: 'chourasiya_admin_token',
  ADMIN_SESSION: 'chourasiya_admin_session',
  DELIVERY_TOKEN: 'chourasiya_delivery_token',
  DELIVERY_SESSION: 'chourasiya_delivery_session',
  CUSTOMER_TOKEN: 'chourasiya_customer_token',
  CUSTOMER_SESSION: 'chourasiya_customer_session',
  REMEMBER_CUSTOMER: 'chourasiya_remember_customer',
  REMEMBER_ADMIN: 'chourasiya_remember_admin',
  REMEMBER_DELIVERY: 'chourasiya_remember_delivery',
};

function readInitialAdminCompleted() {
  try {
    return localStorage.getItem(STORAGE_KEYS.ADMIN_REG_COMPLETED) === 'true';
  } catch {
    return false;
  }
}

function getRoleStorageKeys(role) {
  if (role === 'ADMIN') {
    return { tokenKey: STORAGE_KEYS.ADMIN_TOKEN, sessionKey: STORAGE_KEYS.ADMIN_SESSION };
  }
  if (role === 'DELIVERY_BOY') {
    return { tokenKey: STORAGE_KEYS.DELIVERY_TOKEN, sessionKey: STORAGE_KEYS.DELIVERY_SESSION };
  }
  return { tokenKey: STORAGE_KEYS.CUSTOMER_TOKEN, sessionKey: STORAGE_KEYS.CUSTOMER_SESSION };
}

function clearRoleStorage(role) {
  const { tokenKey, sessionKey } = getRoleStorageKeys(role);
  try {
    localStorage.removeItem(tokenKey);
    sessionStorage.removeItem(tokenKey);
    localStorage.removeItem(sessionKey);
    sessionStorage.removeItem(sessionKey);
  } catch {
    // Ignore storage errors
  }
}

function readInitialSession() {
  try {
    const portalRole = getCurrentPortalRole();
    const token = getStoredToken(portalRole);
    if (!token) return null;
    const { sessionKey } = getRoleStorageKeys(portalRole);
    const localSession = localStorage.getItem(sessionKey);
    if (localSession) return JSON.parse(localSession);
    const tabSession = sessionStorage.getItem(sessionKey);
    if (tabSession) return JSON.parse(tabSession);
  } catch {
    // Ignore malformed storage entries
  }
  return null;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readInitialSession());
  const [adminRegistrationCompleted, setAdminRegistrationCompleted] = useState(() =>
    readInitialAdminCompleted()
  );

  const persistSession = useCallback((sessionUser, token = null, rememberMe = true) => {
    setUser(sessionUser);
    try {
      const target = rememberMe ? localStorage : sessionStorage;
      if (sessionUser && token) {
        const serialized = JSON.stringify(sessionUser);
        if (sessionUser.role === 'ADMIN') {
          localStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
          sessionStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
          target.setItem(STORAGE_KEYS.ADMIN_TOKEN, token);
          target.setItem(STORAGE_KEYS.ADMIN_SESSION, serialized);
        } else if (sessionUser.role === 'DELIVERY_BOY') {
          localStorage.removeItem(STORAGE_KEYS.DELIVERY_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.DELIVERY_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.DELIVERY_SESSION);
          sessionStorage.removeItem(STORAGE_KEYS.DELIVERY_SESSION);
          target.setItem(STORAGE_KEYS.DELIVERY_TOKEN, token);
          target.setItem(STORAGE_KEYS.DELIVERY_SESSION, serialized);
        } else {
          localStorage.removeItem(STORAGE_KEYS.CUSTOMER_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.CUSTOMER_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.CUSTOMER_SESSION);
          sessionStorage.removeItem(STORAGE_KEYS.CUSTOMER_SESSION);
          target.setItem(STORAGE_KEYS.CUSTOMER_TOKEN, token);
          target.setItem(STORAGE_KEYS.CUSTOMER_SESSION, serialized);
        }
        // Keep active generic session key updated for current tab continuity
        localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        sessionStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        target.setItem(STORAGE_KEYS.SESSION_USER, serialized);
        target.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
      } else {
        localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        sessionStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const syncAdminStatus = useCallback(async () => {
    try {
      const res = await authApi.getAdminStatus();
      const completed = Boolean(res.data?.adminRegistrationCompleted);
      setAdminRegistrationCompleted(completed);
      localStorage.setItem(STORAGE_KEYS.ADMIN_REG_COMPLETED, String(completed));
      return completed;
    } catch {
      return readInitialAdminCompleted();
    }
  }, []);

  useEffect(() => {
    syncAdminStatus();
    const portalRole = getCurrentPortalRole();
    const token = getStoredToken(portalRole);
    if (token) {
      authApi
        .getCurrentUser()
        .then((res) => {
          if (res.data) {
            setUser(res.data);
            const { tokenKey, sessionKey } = getRoleStorageKeys(res.data.role || portalRole);
            const target = localStorage.getItem(tokenKey) ? localStorage : sessionStorage;
            target.setItem(sessionKey, JSON.stringify(res.data));
          }
        })
        .catch(() => {
          clearRoleStorage(portalRole);
          setUser(null);
        });
    }
  }, [syncAdminStatus]);

  useEffect(() => {
    const onAuthExpired = (event) => {
      const expiredRole = event?.detail?.role || getCurrentPortalRole();
      clearRoleStorage(expiredRole);
      setUser((prev) => (prev && prev.role === expiredRole ? null : prev));
    };
    window.addEventListener('chourasiya:auth-expired', onAuthExpired);
    return () => window.removeEventListener('chourasiya:auth-expired', onAuthExpired);
  }, []);

  const sendCustomerRegisterOtp = useCallback(async ({ fullName, email, mobileNumber, password }) => {
    try {
      const res = await authApi.sendCustomerRegisterOtp({
        fullName: String(fullName || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        mobileNumber: String(mobileNumber || '').trim(),
        password,
      });
      return res.data;
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Could not send verification OTP. Please check your details.'));
    }
  }, []);

  const verifyCustomerRegisterOtp = useCallback(
    async ({ email, otp }) => {
      try {
        const res = await authApi.verifyCustomerRegisterOtp({
          email: String(email || '').trim().toLowerCase(),
          otp: String(otp || '').trim(),
        });
        const { token, user: profile, adminRegistrationCompleted: completed } = res.data;
        if (typeof completed === 'boolean') {
          setAdminRegistrationCompleted(completed);
          localStorage.setItem(STORAGE_KEYS.ADMIN_REG_COMPLETED, String(completed));
        }
        localStorage.setItem('guest_customer_name', profile.fullName);
        localStorage.setItem('guest_customer_mobile', profile.mobileNumber);
        persistSession(profile, token, true);
        return profile;
      } catch (err) {
        throw new Error(extractApiErrorMessage(err, 'OTP verification failed. Please check the code and try again.'));
      }
    },
    [persistSession]
  );

  const loginCustomer = useCallback(
    async ({ identifier, password, rememberMe }) => {
      const rawId = String(identifier || '').trim();
      try {
        const res = await authApi.loginCustomer({
          identifier: rawId,
          password,
        });
        const { token, user: profile, adminRegistrationCompleted: completed } = res.data;
        if (typeof completed === 'boolean') {
          setAdminRegistrationCompleted(completed);
          localStorage.setItem(STORAGE_KEYS.ADMIN_REG_COMPLETED, String(completed));
        }
        if (rememberMe) {
          localStorage.setItem(STORAGE_KEYS.REMEMBER_CUSTOMER, rawId);
        } else {
          localStorage.removeItem(STORAGE_KEYS.REMEMBER_CUSTOMER);
        }
        localStorage.setItem('guest_customer_name', profile.fullName);
        localStorage.setItem('guest_customer_mobile', profile.mobileNumber);
        persistSession(profile, token, rememberMe);
        return profile;
      } catch (err) {
        throw new Error(extractApiErrorMessage(err, 'Invalid email/mobile number or password.'));
      }
    },
    [persistSession]
  );

  const sendForgotPasswordOtp = useCallback(async ({ email }) => {
    try {
      const res = await authApi.sendForgotPasswordOtp({
        email: String(email || '').trim().toLowerCase(),
      });
      return res.data;
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Could not send password reset OTP.'));
    }
  }, []);

  const verifyForgotPasswordOtp = useCallback(async ({ email, otp }) => {
    try {
      const res = await authApi.verifyForgotPasswordOtp({
        email: String(email || '').trim().toLowerCase(),
        otp: String(otp || '').trim(),
      });
      return res.data;
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Invalid or expired OTP.'));
    }
  }, []);

  const resetPasswordWithOtp = useCallback(async ({ email, resetToken, newPassword, confirmPassword }) => {
    try {
      const res = await authApi.resetPasswordWithOtp({
        email: String(email || '').trim().toLowerCase(),
        resetToken,
        newPassword,
        confirmPassword,
      });
      return res.data;
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Could not reset password.'));
    }
  }, []);

  const resendOtp = useCallback(async ({ email, purpose }) => {
    try {
      const res = await authApi.resendOtp({
        email: String(email || '').trim().toLowerCase(),
        purpose,
      });
      return res.data;
    } catch (err) {
      throw new Error(extractApiErrorMessage(err, 'Could not resend OTP. Please wait and try again.'));
    }
  }, []);

  const sendAdminRegisterOtp = useCallback(
    async ({ fullName, email, mobileNumber, password }) => {
      try {
        const res = await authApi.sendAdminRegisterOtp({
          fullName: String(fullName || '').trim(),
          email: String(email || '').trim().toLowerCase(),
          mobileNumber: String(mobileNumber || '').trim(),
          password,
        });
        return res.data;
      } catch (err) {
        if (err?.response?.status === 409) {
          await syncAdminStatus();
        }
        throw new Error(extractApiErrorMessage(err, 'Could not send admin verification OTP.'));
      }
    },
    [syncAdminStatus]
  );

  const verifyAdminRegisterOtp = useCallback(
    async ({ email, otp }) => {
      try {
        const res = await authApi.verifyAdminRegisterOtp({
          email: String(email || '').trim().toLowerCase(),
          otp: String(otp || '').trim(),
        });
        const { token, user: profile } = res.data;
        setAdminRegistrationCompleted(true);
        localStorage.setItem(STORAGE_KEYS.ADMIN_REG_COMPLETED, 'true');
        persistSession(profile, token, true);
        return profile;
      } catch (err) {
        if (err?.response?.status === 409) {
          await syncAdminStatus();
        }
        throw new Error(extractApiErrorMessage(err, 'Admin OTP verification failed.'));
      }
    },
    [persistSession, syncAdminStatus]
  );

  const loginAdmin = useCallback(
    async ({ identifier, email, password, rememberMe }) => {
      const rawId = String(identifier ?? email ?? '').trim();
      try {
        const res = await authApi.loginAdmin({
          identifier: rawId,
          password,
        });
        const { token, user: profile } = res.data;
        if (rememberMe) {
          localStorage.setItem(STORAGE_KEYS.REMEMBER_ADMIN, rawId);
        } else {
          localStorage.removeItem(STORAGE_KEYS.REMEMBER_ADMIN);
        }
        setAdminRegistrationCompleted(true);
        localStorage.setItem(STORAGE_KEYS.ADMIN_REG_COMPLETED, 'true');
        persistSession(profile, token, rememberMe);
        return profile;
      } catch (err) {
        throw new Error(extractApiErrorMessage(err, 'Invalid admin mobile number/email or password.'));
      }
    },
    [persistSession]
  );

  const loginDeliveryBoy = useCallback(
    async ({ identifier, password, rememberMe }) => {
      const rawId = String(identifier || '').trim();
      try {
        const res = await authApi.loginDeliveryBoy({
          identifier: rawId,
          password,
        });
        const { token, user: profile } = res.data;
        if (rememberMe) {
          localStorage.setItem(STORAGE_KEYS.REMEMBER_DELIVERY, rawId);
        } else {
          localStorage.removeItem(STORAGE_KEYS.REMEMBER_DELIVERY);
        }
        persistSession(profile, token, rememberMe);
        return profile;
      } catch (err) {
        throw new Error(extractApiErrorMessage(err, 'Invalid mobile/email or password.'));
      }
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    // Only clear active session and the current role's token; NEVER reset adminRegistrationCompleted.
    const currentRole = user?.role;
    if (currentRole === 'ADMIN') {
      localStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
    } else if (currentRole === 'DELIVERY_BOY') {
      localStorage.removeItem(STORAGE_KEYS.DELIVERY_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.DELIVERY_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.DELIVERY_SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.DELIVERY_SESSION);
    } else if (currentRole === 'CUSTOMER') {
      localStorage.removeItem(STORAGE_KEYS.CUSTOMER_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.CUSTOMER_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.CUSTOMER_SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.CUSTOMER_SESSION);
    }
    persistSession(null, null, false);
  }, [persistSession, user]);

  const getRememberedCustomerIdentifier = useCallback(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.REMEMBER_CUSTOMER) || '';
    } catch {
      return '';
    }
  }, []);

  const getRememberedAdminEmail = useCallback(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.REMEMBER_ADMIN) || '';
    } catch {
      return '';
    }
  }, []);

  const getRememberedDeliveryIdentifier = useCallback(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.REMEMBER_DELIVERY) || '';
    } catch {
      return '';
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isCustomer: user?.role === 'CUSTOMER',
        isAdmin: user?.role === 'ADMIN',
        isDeliveryBoy: user?.role === 'DELIVERY_BOY',
        adminRegistrationCompleted,
        syncAdminStatus,
        sendCustomerRegisterOtp,
        verifyCustomerRegisterOtp,
        loginCustomer,
        sendForgotPasswordOtp,
        verifyForgotPasswordOtp,
        resetPasswordWithOtp,
        resendOtp,
        sendAdminRegisterOtp,
        verifyAdminRegisterOtp,
        loginAdmin,
        loginDeliveryBoy,
        logout,
        getRememberedCustomerIdentifier,
        getRememberedAdminEmail,
        getRememberedDeliveryIdentifier,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
