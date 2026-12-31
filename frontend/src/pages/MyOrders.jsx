import React, { useState, useEffect, useCallback } from 'react';
import { orderApi } from '../api/orderApi';
import { useWebSocket } from '../hooks/useWebSocket';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { CancelOrderModal } from '../components/CancelOrderModal';
import { WaitingDeliveryPartnerCard } from '../components/WaitingDeliveryPartnerCard';
import { extractApiErrorMessage } from '../api/axiosClient';
import { filterActiveNonExpiredOrders } from '../utils/orderExpiration';
import {
  FiRefreshCw,
  FiPhone,
  FiCheckCircle,
  FiTruck,
  FiUser,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

const TRACKING_STEPS = [
  { key: 'PENDING', label: 'Placed' },
  { key: 'ACCEPTED', label: 'Order Accepted' },
  { key: 'DELIVERY_BOY_ASSIGNED', label: 'Delivery Boy Assigned' },
  { key: 'PREPARING', label: 'Preparing Your Order' },
  { key: 'READY', label: 'Ready' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'COMPLETED', label: 'Delivered' },
];

const CONFIRMED_STATUSES = [
  'DELIVERY_BOY_ASSIGNED',
  'PREPARING',
  'READY',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
];

export const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTargetOrder, setCancelTargetOrder] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const handleConfirmCancel = async (reason) => {
    if (!cancelTargetOrder) return;
    setCancelling(true);
    try {
      const res = await orderApi.cancelOrder(cancelTargetOrder.id, reason);
      const updated = res.data;
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(`Order #${updated.orderNumber} cancelled.`);
      setCancelTargetOrder(null);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not cancel order.'));
    } finally {
      setCancelling(false);
    }
  };

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      let savedOrderNumbers = [];
      try {
        savedOrderNumbers = JSON.parse(localStorage.getItem('my_order_numbers') || '[]');
      } catch {
        savedOrderNumbers = [];
      }
      const res = await orderApi.getMyOrders(savedOrderNumbers);
      setOrders(filterActiveNonExpiredOrders(Array.isArray(res.data) ? res.data : []));
    } catch (err) {
      console.error('Failed to load my orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Real-time status & delivery boy assignment updates
  useWebSocket({
    topic: '/topic/orders/updates',
    onMessage: (updatedOrder) => {
      if (updatedOrder?.orderNumber) {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderNumber === updatedOrder.orderNumber ? { ...o, ...updatedOrder } : o
          )
        );
        if (updatedOrder.orderStatus === 'DELIVERY_BOY_ASSIGNED' && updatedOrder.assignedDeliveryBoyName) {
          toast.success(
            `Your Order Has Been Confirmed! 🎉 Order #${updatedOrder.orderNumber} — Delivery Boy: ${updatedOrder.assignedDeliveryBoyName}. Your order is now being prepared.`,
            { duration: 8000, icon: '🛵' }
          );
        } else if (updatedOrder.orderStatus === 'PICKED_UP') {
          toast.success(`📦 Order #${updatedOrder.orderNumber} has been picked up!`, {
            duration: 6000,
          });
        } else if (updatedOrder.orderStatus === 'OUT_FOR_DELIVERY') {
          toast.success(`🚀 Order #${updatedOrder.orderNumber} is Out for Delivery!`, {
            duration: 6000,
          });
        } else if (updatedOrder.orderStatus === 'COMPLETED') {
          toast.success(`✅ Order #${updatedOrder.orderNumber} delivered! Enjoy your meal.`, {
            duration: 6000,
          });
        }
      }
      fetchOrders();
    },
    pollingFallbackFn: fetchOrders,
    pollingIntervalMs: 15000,
  });

  useWebSocket({
    topic: '/topic/orders/cleanup',
    onMessage: (cleanupEvent) => {
      const deletedIds = cleanupEvent?.deletedOrderIds || [];
      if (deletedIds.length > 0) {
        setOrders((prev) => prev.filter((o) => !deletedIds.includes(o.id)));
      }
      fetchOrders();
    },
  });

  return (
    <div className="page-container !max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-gray-200">
        <div className="min-w-0">
          <h1 className="main-heading">My Orders & Live Tracking</h1>
          <p className="body-text !text-sm mt-1">
            Track your order status and assigned delivery boy details
          </p>
        </div>
        <button
          onClick={fetchOrders}
          className="btn-touch !min-h-[40px] px-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 label-text space-x-1.5 transition shrink-0"
        >
          <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {loading && orders.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm animate-pulse space-y-3">
              <div className="h-4 bg-gray-200 rounded w-1/3"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 p-8 space-y-4 shadow-sm">
          <span className="text-5xl block">📦</span>
          <h3 className="text-lg font-bold text-gray-800">No orders placed yet</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Browse our menu and place your first Chourasiya Chinese meal with Cash on Delivery.
          </p>
          <Link
            to="/menu"
            className="inline-block bg-brand-600 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md hover:bg-brand-700 transition"
          >
            Explore Menu Now
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const hasAssignedRider = Boolean(
              order.orderStatus !== 'PENDING' &&
              order.orderStatus !== 'ACCEPTED' &&
              order.orderStatus !== 'WAITING_FOR_DELIVERY_BOY' &&
              order.assignedDeliveryBoyId &&
              order.assignedDeliveryBoyName
            );
            const isTerminalNegative = ['REJECTED', 'CANCELLED'].includes(order.orderStatus);
            const effectiveStepKey = order.orderStatus === 'WAITING_FOR_DELIVERY_BOY' ? 'ACCEPTED' : order.orderStatus;
            const currentStepIdx = TRACKING_STEPS.findIndex((s) => s.key === effectiveStepKey);

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm hover:shadow-md transition space-y-4"
              >
                {/* Order Top Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
                  <div className="min-w-0">
                    <span className="label-text font-mono font-bold text-brand-600 block break-all">
                      Order #{order.orderNumber}
                    </span>
                    <span className="text-xs text-gray-400">
                      {order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Recent'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                      COD
                    </span>
                    <OrderStatusBadge status={order.orderStatus} />
                  </div>
                </div>

                {/* Progress Timeline */}
                {!isTerminalNegative ? (
                  <div className="py-2 overflow-x-auto">
                    <div className="flex items-center justify-between min-w-[520px] gap-1">
                      {TRACKING_STEPS.map((step, idx) => {
                        const isDone = currentStepIdx >= idx;
                        const isCurrent = currentStepIdx === idx;
                        return (
                          <div key={step.key} className="flex-1 flex flex-col items-center text-center relative">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black border-2 transition ${
                                isCurrent
                                  ? 'bg-brand-600 border-brand-600 text-white ring-4 ring-brand-100'
                                  : isDone
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white border-gray-200 text-gray-400'
                              }`}
                            >
                              {isDone && !isCurrent ? '✓' : idx + 1}
                            </div>
                            <span
                              className={`text-[10px] mt-1.5 font-bold whitespace-nowrap ${
                                isCurrent ? 'text-brand-600' : isDone ? 'text-emerald-700' : 'text-gray-400'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800">
                    <strong>{order.orderStatus === 'REJECTED' ? 'Order Rejected:' : 'Order Cancelled:'}</strong>{' '}
                    {order.rejectionReason || 'No reason provided.'}
                  </div>
                )}

                {/* Success Banner when Order Confirmed (only after Delivery Boy Assigned) */}
                {hasAssignedRider && (CONFIRMED_STATUSES.includes(order.orderStatus) || order.orderStatus === 'COMPLETED') && (
                  <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-2xl space-y-1">
                    <div className="flex items-center space-x-2 font-extrabold text-emerald-800">
                      <FiCheckCircle className="text-emerald-600 text-base shrink-0" />
                      <span>Your Order Has Been Confirmed! 🎉</span>
                    </div>
                    <p>Good news! Your order has been accepted by Chourasiya-Chinese Restaurant.</p>
                    {hasAssignedRider && (
                      <>
                        <p>A delivery partner has been assigned to your order.</p>
                        <p className="font-bold">Delivery Boy: {order.assignedDeliveryBoyName}</p>
                      </>
                    )}
                    <p className="font-semibold text-emerald-800">Your order is now being prepared.</p>
                  </div>
                )}

                {/* Assigned Delivery Boy Card or Waiting ETA Card */}
                {!hasAssignedRider && !isTerminalNegative && order.waitingForDeliveryPartner && (
                  <WaitingDeliveryPartnerCard order={order} />
                )}

                {hasAssignedRider && (
                  <div className="bg-gray-900 text-white rounded-2xl p-4 sm:p-5 space-y-4 border border-gray-800">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-3.5 min-w-0">
                        {order.assignedDeliveryBoyProfileImage ? (
                          <img
                            src={order.assignedDeliveryBoyProfileImage}
                            alt={order.assignedDeliveryBoyName}
                            className="w-12 h-12 rounded-2xl object-cover border-2 border-emerald-500 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center text-xl font-black shrink-0">
                            {order.assignedDeliveryBoyName?.charAt(0)?.toUpperCase() || <FiUser />}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            <FiTruck /> Assigned Delivery Boy
                          </span>
                          <h4 className="font-extrabold text-base text-white truncate">
                            {order.assignedDeliveryBoyName}
                          </h4>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-300 mt-0.5">
                            <span className="inline-flex items-center gap-1">
                              <FiPhone className="text-gray-400" /> {order.assignedDeliveryBoyMobile}
                            </span>
                            {order.assignedDeliveryBoyWhatsapp && (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <FaWhatsapp /> {order.assignedDeliveryBoyWhatsapp}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`tel:${order.assignedDeliveryBoyMobile}`}
                          className="inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl transition"
                        >
                          <FiPhone />
                          <span>Call Rider</span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {/* Items summary */}
                <div className="space-y-2 pt-2">
                  {order.items?.map((item) => (
                    <div key={item.id} className="flex justify-between items-center text-xs">
                      <span className="text-gray-800 font-medium">
                        {item.foodName} <span className="text-gray-400">× {item.quantity}</span>
                      </span>
                      <span className="font-bold text-gray-900">₹{Number(item.subtotal).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                {/* Address & Total */}
                <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-xs">
                  <div className="text-gray-500 max-w-sm space-y-1">
                    <div>
                      <span className="font-semibold text-gray-700">Delivery To:</span> {order.deliveryAddress}
                    </div>
                    {order.appliedOfferTitle && (
                      <div className="inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-[11px] font-bold">
                        Offer: {order.appliedOfferTitle}
                      </div>
                    )}
                  </div>
                  <div className="text-right space-y-0.5">
                    {(Number(order.discountAmount || 0) > 0 || Number(order.freeDeliveryDiscount || 0) > 0) && (
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        Saved ₹{(Number(order.discountAmount || 0) + Number(order.freeDeliveryDiscount || 0)).toFixed(2)}
                      </div>
                    )}
                    <span className="text-gray-500 text-[11px] block">Final Payable Amount:</span>
                    <span className="text-lg font-black text-brand-600">₹{Number(order.totalAmount).toFixed(2)}</span>
                  </div>
                </div>

                {['PENDING', 'ACCEPTED', 'WAITING_FOR_DELIVERY_BOY', 'DELIVERY_BOY_ASSIGNED', 'PREPARING', 'READY'].includes(order.orderStatus) && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCancelTargetOrder(order)}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs transition"
                    >
                      Cancel Order
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CancelOrderModal
        order={cancelTargetOrder}
        onClose={() => setCancelTargetOrder(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
      />
    </div>
  );
};
