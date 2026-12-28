import axios from 'axios';

export function resolveApiOrigin() {
  const configured = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
  if (!configured) {
    return '';
  }
  return configured.trim().replace(/\/+$/, '').replace(/\/api$/, '');
}

export function resolveApiBaseUrl() {
  const origin = resolveApiOrigin();
  return origin ? `${origin}/api` : '/api';
}

export function resolveWsUrl() {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL.trim();
  }
  const origin = resolveApiOrigin();
  return origin ? `${origin}/ws` : '/ws';
}

export function resolveMediaUrl(url, fallback) {
  if (!url) return fallback;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const origin = resolveApiOrigin();
  if (origin && url.startsWith('/uploads/')) {
    return `${origin}${url}`;
  }
  return url;
}

const API_BASE_URL = resolveApiBaseUrl();

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getCurrentPortalRole() {
  try {
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    if (path.startsWith('/admin')) return 'ADMIN';
    if (path.startsWith('/delivery')) return 'DELIVERY_BOY';
  } catch {
    // Ignore non-browser environments
  }
  return 'CUSTOMER';
}

export function getStoredToken(role = null) {
  const effectiveRole = role || getCurrentPortalRole();
  try {
    if (effectiveRole === 'ADMIN') {
      return (
        localStorage.getItem('chourasiya_admin_token') ||
        sessionStorage.getItem('chourasiya_admin_token') ||
        null
      );
    }
    if (effectiveRole === 'CUSTOMER') {
      return (
        localStorage.getItem('chourasiya_customer_token') ||
        sessionStorage.getItem('chourasiya_customer_token') ||
        null
      );
    }
    if (effectiveRole === 'DELIVERY_BOY') {
      return (
        localStorage.getItem('chourasiya_delivery_token') ||
        sessionStorage.getItem('chourasiya_delivery_token') ||
        null
      );
    }
    return (
      localStorage.getItem('chourasiya_auth_token') ||
      sessionStorage.getItem('chourasiya_auth_token') ||
      null
    );
  } catch {
    return null;
  }
}

axiosClient.interceptors.request.use(
  (config) => {
    const url = String(config.url || '');
    const isAdminRoute = url.startsWith('/admin/') || url === '/admin';
    const isDeliveryBoyRoute = url.startsWith('/delivery-boy/') || url === '/delivery-boy';
    const isCustomerRoute = url.startsWith('/customer/') || url === '/customer';
    const tokenRole = isAdminRoute
      ? 'ADMIN'
      : isDeliveryBoyRoute
      ? 'DELIVERY_BOY'
      : isCustomerRoute
      ? 'CUSTOMER'
      : getCurrentPortalRole();
    const token = getStoredToken(tokenRole);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => {
    if (typeof response.data === 'string' && response.data.trimStart().startsWith('<')) {
      return Promise.reject(new Error('API returned HTML instead of JSON. Check VITE_API_URL configuration.'));
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('chourasiya:auth-expired', {
          detail: { role: getCurrentPortalRole() },
        })
      );
    }
    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err, fallback) {
  if (err?.code === 'ECONNABORTED') {
    return 'Server is waking up or timed out. Please wait a few seconds and try again.';
  }
  if (!err?.response) {
    return 'Cannot reach the Backend API (network or CORS error). Ensure the backend server is running and VITE_API_URL is configured.';
  }
  const { status, data } = err.response;
  if (status === 404) {
    return 'Backend API endpoint not found (404). Ensure your backend server is running and VITE_API_URL is set properly.';
  }
  const validationErrors = data?.validationErrors;
  if (validationErrors && typeof validationErrors === 'object') {
    const firstMsg = Object.values(validationErrors)[0];
    if (firstMsg) return firstMsg;
  }
  if (status >= 500) {
    return data?.message || 'Server error occurred. Please check backend logs and Neon database connection.';
  }
  return data?.message || fallback;
}

export default axiosClient;
