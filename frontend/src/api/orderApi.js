import axiosClient from './axiosClient';

export const orderApi = {
  placeOrder: (orderData) => axiosClient.post('/orders', orderData),
  getMyOrders: (orderNumbers) =>
    axiosClient.get('/orders/my-orders', {
      params:
        Array.isArray(orderNumbers) && orderNumbers.length > 0
          ? { orderNumbers: orderNumbers.join(',') }
          : undefined,
    }),
  getOrderById: (id) => axiosClient.get(`/orders/${id}`),
  cancelOrder: (id, reason) => axiosClient.post(`/orders/${id}/cancel`, { reason }),
};
