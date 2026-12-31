import axiosClient from './axiosClient';

export const deliveryBoyApi = {
  // Admin: Delivery Boy CRUD
  create: (data) => axiosClient.post('/admin/delivery-boys', data),
  getAll: (availableOnly = false) =>
    axiosClient.get('/admin/delivery-boys', { params: { availableOnly } }),
  getById: (id) => axiosClient.get(`/admin/delivery-boys/${id}`),
  getPerformanceSummary: (params = {}) =>
    axiosClient.get('/admin/delivery-boys/performance', { params }),
  getDeliveryRecords: (id, params = {}) =>
    axiosClient.get(`/admin/delivery-boys/${id}/delivery-records`, { params }),
  update: (id, data) => axiosClient.put(`/admin/delivery-boys/${id}`, data),
  updateStatus: (id, data) => axiosClient.patch(`/admin/delivery-boys/${id}/status`, data),
  remove: (id) => axiosClient.delete(`/admin/delivery-boys/${id}`),

  // Admin: Order Assignment
  assignToOrder: (orderId, data = {}) =>
    axiosClient.post(`/admin/orders/${orderId}/assign-delivery-boy`, data),
  reassignOrder: (orderId, data) =>
    axiosClient.post(`/admin/orders/${orderId}/reassign-delivery-boy`, data),
  getAdminOrderDeliveryDetails: (orderId) =>
    axiosClient.get(`/admin/orders/${orderId}/delivery-details`),

  // Customer: Delivery Details
  getCustomerOrderDeliveryDetails: (orderId) =>
    axiosClient.get(`/customer/orders/${orderId}/delivery-details`),

  // Delivery Boy Portal
  getProfile: () => axiosClient.get('/delivery-boy/profile'),
  updateAvailability: (availabilityStatus) =>
    axiosClient.patch('/delivery-boy/availability', { availabilityStatus }),
  getMyAssignedOrders: (includeCompleted = true) =>
    axiosClient.get('/delivery-boy/orders', { params: { includeCompleted } }),
  getMyAssignedOrderById: (orderId) =>
    axiosClient.get(`/delivery-boy/orders/${orderId}`),
  updateOrderStatus: (orderId, data) =>
    axiosClient.patch(`/delivery-boy/orders/${orderId}/status`, data),
  acceptOrder: (orderId) => axiosClient.post(`/delivery-boy/orders/${orderId}/accept`),
  rejectOrder: (orderId, reason) =>
    axiosClient.post(`/delivery-boy/orders/${orderId}/reject`, { reason }),

  // Notifications
  getNotifications: () => axiosClient.get('/notifications'),
  markNotificationRead: (id) => axiosClient.patch(`/notifications/${id}/read`),
};
