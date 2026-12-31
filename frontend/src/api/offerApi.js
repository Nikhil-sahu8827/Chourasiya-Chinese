import axiosClient from './axiosClient';

export const offerApi = {
  // Customer / Public
  getActiveOffers: () => axiosClient.get('/offers/active'),
  evaluateOffers: (subtotal) => axiosClient.get('/offers/evaluate', { params: { subtotal } }),

  // Admin
  getAdminOffers: () => axiosClient.get('/admin/offers'),
  createOffer: (data) => axiosClient.post('/admin/offers', data),
  updateOffer: (id, data) => axiosClient.put(`/admin/offers/${id}`, data),
  toggleOffer: (id, active) =>
    axiosClient.patch(`/admin/offers/${id}/toggle`, null, {
      params: active !== undefined ? { active } : undefined,
    }),
  deleteOffer: (id) => axiosClient.delete(`/admin/offers/${id}`),
  updateDeliveryCharge: (deliveryCharge) =>
    axiosClient.put('/admin/offers/delivery-charge', { deliveryCharge }),
};
