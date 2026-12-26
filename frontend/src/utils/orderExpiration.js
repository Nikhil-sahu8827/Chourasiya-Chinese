export const ORDER_EXPIRATION_MS = 48 * 60 * 60 * 1000;
const EXPIRING_STATUSES = new Set(['PENDING', 'REJECTED']);

export function isOrderExpired(order) {
  if (!order || !EXPIRING_STATUSES.has(order.orderStatus) || !order.createdAt) {
    return false;
  }
  const createdMs = new Date(order.createdAt).getTime();
  if (Number.isNaN(createdMs)) {
    return false;
  }
  return Date.now() - createdMs >= ORDER_EXPIRATION_MS;
}

export function filterActiveNonExpiredOrders(orders) {
  if (!Array.isArray(orders)) {
    return [];
  }
  return orders.filter((order) => !isOrderExpired(order));
}
