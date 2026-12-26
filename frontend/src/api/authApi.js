import axiosClient from './axiosClient';

export const authApi = {
  registerCustomer: (data) => axiosClient.post('/auth/register', data),
  loginCustomer: (data) => axiosClient.post('/auth/login', data),
  forgotPassword: (data) => axiosClient.post('/auth/forgot-password', data),
  getAdminStatus: () => axiosClient.get('/auth/admin/status'),
  registerAdmin: (data) => axiosClient.post('/auth/admin/register', data),
  loginAdmin: (data) => axiosClient.post('/auth/admin/login', data),
  loginDeliveryBoy: (data) => axiosClient.post('/auth/delivery-boy/login', data),
  getCurrentUser: () => axiosClient.get('/auth/me'),
};
