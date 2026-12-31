import axiosClient from './axiosClient';

export const authApi = {
  // Customer Registration OTP
  sendCustomerRegisterOtp: (data) => axiosClient.post('/auth/register/send-otp', data),
  verifyCustomerRegisterOtp: (data) => axiosClient.post('/auth/register/verify-otp', data),

  // Admin Registration OTP
  getAdminStatus: () => axiosClient.get('/auth/admin/status'),
  sendAdminRegisterOtp: (data) => axiosClient.post('/auth/admin/register/send-otp', data),
  verifyAdminRegisterOtp: (data) => axiosClient.post('/auth/admin/register/verify-otp', data),

  // Forgot Password OTP (Customer & Admin)
  sendForgotPasswordOtp: (data) => axiosClient.post('/auth/forgot-password/send-otp', data),
  verifyForgotPasswordOtp: (data) => axiosClient.post('/auth/forgot-password/verify-otp', data),
  resetPasswordWithOtp: (data) => axiosClient.post('/auth/forgot-password/reset', data),

  // Resend OTP
  resendOtp: (data) => axiosClient.post('/auth/otp/resend', data),

  // Logins & Session
  loginCustomer: (data) => axiosClient.post('/auth/login', data),
  loginAdmin: (data) => axiosClient.post('/auth/admin/login', data),
  loginDeliveryBoy: (data) => axiosClient.post('/auth/delivery-boy/login', data),
  getCurrentUser: () => axiosClient.get('/auth/me'),
};
