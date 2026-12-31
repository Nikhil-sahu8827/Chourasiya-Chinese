import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { orderApi } from '../api/orderApi';
import { useWebSocket } from '../hooks/useWebSocket';
import { useAudioAlert } from '../hooks/useAudioAlert';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { CancelOrderModal } from '../components/CancelOrderModal';
import { WaitingDeliveryPartnerCard } from '../components/WaitingDeliveryPartnerCard';
import { extractApiErrorMessage } from '../api/axiosClient';
import { FiCheckCircle, FiPhone, FiTruck, FiUser } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';

const TRACKING_STEPS = [
  { key: 'ACCEPTED', label: 'Order Accepted' },
  { key: 'DELIVERY_BOY_ASSIGNED', label: 'Delivery Boy Assigned' },
  { key: 'PREPARING', label: 'Preparing Your Order' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'COMPLETED', label: 'Delivered' },
];

function getTrackingStepIndex(status) {
  if (status === 'ACCEPTED' || status === 'WAITING_FOR_DELIVERY_BOY') return 0;
  if (status === 'DELIVERY_BOY_ASSIGNED') return 1;
  if (status === 'PREPARING' || status === 'READY') return 2;
  if (status === 'PICKED_UP') return 3;
  if (status === 'OUT_FOR_DELIVERY') return 4;
  if (status === 'COMPLETED') return 5;
  return -1;
}

export const OrderSuccess = () => {
  const { orderNumber } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!order);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { playNotificationSound } = useAudioAlert();

  const handleConfirmCancel = async (reason) => {
    if (!order) return;
    setCancelling(true);
    try {
      const res = await orderApi.cancelOrder(order.id, reason);
      setOrder(res.data);
      toast.success(`Order #${res.data.orderNumber} cancelled.`);
      setShowCancelModal(false);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not cancel order.'));
    } finally {
      setCancelling(false);
    }
  };

  const fetchOrder = useCallback(async () => {
    try {
      const res = await orderApi.getMyOrders(orderNumber ? [orderNumber] : undefined);
      const found = Array.isArray(res.data) ? res.data.find((o) => o.orderNumber === orderNumber) : null;
      if (found) {
        setOrder(found);
      }
    } catch (err) {
      console.error('Failed to fetch order status:', err);
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (!order) {
      fetchOrder();
    }
  }, [order, fetchOrder]);

  // Subscribe to real-time status & delivery boy assignment updates via WebSocket
  useWebSocket({
    topic: `/topic/orders/${orderNumber}`,
    onMessage: (updatedOrder) => {
      setOrder((prev) => {
        if (!prev) return updatedOrder;
        const merged = { ...prev, ...updatedOrder };

        if (prev.orderStatus !== updatedOrder.orderStatus || (!prev.assignedDeliveryBoyId && updatedOrder.assignedDeliveryBoyId)) {
          if (updatedOrder.orderStatus === 'DELIVERY_BOY_ASSIGNED' && updatedOrder.assignedDeliveryBoyName) {
            playNotificationSound();
            toast.success(
              `Your Order Has Been Confirmed! 🎉 Delivery Boy: ${updatedOrder.assignedDeliveryBoyName} (${updatedOrder.assignedDeliveryBoyMobile || ''})`,
              { duration: 8000, icon: '🛵' }
            );
          } else if (!prev.assignedDeliveryBoyId && updatedOrder.assignedDeliveryBoyId && updatedOrder.assignedDeliveryBoyName) {
            playNotificationSound();
            toast.success(
              `Delivery Partner Assigned: ${updatedOrder.assignedDeliveryBoyName} (${updatedOrder.assignedDeliveryBoyMobile || ''})`,
              { duration: 7000, icon: '🛵' }
            );
          } else if (updatedOrder.orderStatus === 'PREPARING') {
            toast.success('Preparing your order in the kitchen!', { duration: 5000, icon: '🍳' });
          } else if (updatedOrder.orderStatus === 'PICKED_UP') {
            playNotificationSound();
            toast.success('Your order has been picked up by the delivery partner!', { duration: 6000, icon: '📦' });
          } else if (updatedOrder.orderStatus === 'OUT_FOR_DELIVERY') {
            playNotificationSound();
            toast.success('Your order is Out for Delivery!', { duration: 6000, icon: '🚀' });
          } else if (updatedOrder.orderStatus === 'COMPLETED') {
            toast.success('Order delivered! Enjoy your meal.', { duration: 6000, icon: '✅' });
          }
        }
        return merged;
      });
    },
    pollingFallbackFn: fetchOrder,
    pollingIntervalMs: 10000,
  });

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-md mx-auto my-16 text-center space-y-4 p-8 bg-white rounded-3xl border border-gray-100 shadow-sm">
        <span className="text-4xl block">🔍</span>
        <h2 className="text-lg font-bold text-gray-800">Order Not Found</h2>
        <p className="text-xs text-gray-500">We could not locate order details for {orderNumber}.</p>
        <Link to="/my-orders" className="inline-block text-xs font-bold text-brand-600 hover:text-brand-700">
          View All My Orders →
        </Link>
      </div>
    );
  }

  const hasAssignedRider = Boolean(order.assignedDeliveryBoyId && order.assignedDeliveryBoyName);
  const isConfirmed = hasAssignedRider && [
    'DELIVERY_BOY_ASSIGNED',
    'PREPARING',
    'READY',
    'PICKED_UP',
    'OUT_FOR_DELIVERY',
    'COMPLETED',
  ].includes(order.orderStatus);
  const isWaitingForRider = ['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY'].includes(order.orderStatus) && !hasAssignedRider;
  const isTerminalNegative = ['REJECTED', 'CANCELLED'].includes(order.orderStatus);
  const currentStepIdx = getTrackingStepIndex(order.orderStatus);

  return (
    <div className="page-container !max-w-3xl space-y-6 sm:space-y-8">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-8 border border-gray-100 shadow-sm text-center space-y-3">
        <div
          className={`w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-full flex items-center justify-center text-2xl sm:text-3xl transition-all duration-500 ${isConfirmed
            ? 'bg-emerald-100 text-emerald-600 ring-4 ring-emerald-300 scale-110'
            : isTerminalNegative
              ? 'bg-rose-100 text-rose-600'
              : 'bg-amber-100 text-amber-600 animate-pulse'
            }`}
        >
          {isConfirmed ? '✓' : isTerminalNegative ? '✕' : '⏳'}
        </div>
        <h1 className="main-heading">
          {isConfirmed
            ? 'Your Order Has Been Confirmed! 🎉'
            : isTerminalNegative
              ? 'Order Not Accepted'
              : isWaitingForRider
                ? 'Order Accepted — Assigning Delivery Boy...'
                : 'Order Placed — Waiting for Acceptance...'}
        </h1>
        {isConfirmed && hasAssignedRider ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-left max-w-lg mx-auto space-y-1.5 text-xs sm:text-sm text-emerald-950">
            <p className="font-bold">
              Good news! Your order has been accepted by Chourasiya-Chinese Restaurant.
            </p>
            <p>A delivery partner has been assigned to your order.</p>
            <p className="font-extrabold">
              Delivery Boy: {order.assignedDeliveryBoyName}
            </p>
            <p className="text-emerald-800 font-semibold">
              Your order is now being prepared.
            </p>
          </div>
        ) : (
          <p className="body-text mx-auto">
            {isTerminalNegative
              ? order.rejectionReason || 'Sorry, your order could not be fulfilled.'
              : isWaitingForRider
                ? 'Your order has been accepted by the restaurant. We are assigning a delivery boy — you will receive confirmation once assigned.'
                : 'Your order was sent to the kitchen. As soon as the restaurant accepts and assigns a delivery boy, you will receive confirmation here.'}
          </p>
        )}
        <p className="label-text text-gray-400">
          Order Number: <strong className="text-gray-900 font-mono text-sm sm:text-base break-all">{order.orderNumber}</strong>
        </p>

        <div className="pt-2 flex justify-center">
          <OrderStatusBadge status={order.orderStatus} />
        </div>
      </div>

      {/* Live Order Tracking Progress */}
      {!isTerminalNegative && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-sm space-y-4">
          <h3 className="font-extrabold text-gray-900 text-sm">Live Order Tracking</h3>
          <div className="overflow-x-auto pb-1">
            <div className="flex items-center justify-between min-w-[480px] gap-2">
              {TRACKING_STEPS.map((step, idx) => {
                const isDone = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                return (
                  <div key={step.key} className="flex-1 flex flex-col items-center text-center">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black border-2 transition ${isCurrent
                        ? 'bg-brand-600 border-brand-600 text-white ring-4 ring-brand-100'
                        : isDone
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-gray-200 text-gray-400'
                        }`}
                    >
                      {isDone && !isCurrent ? '✓' : idx + 1}
                    </div>
                    <span
                      className={`text-[11px] mt-1.5 font-bold whitespace-nowrap ${isCurrent ? 'text-brand-600' : isDone ? 'text-emerald-700' : 'text-gray-400'
                        }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Delivery Boy Details Card */}
      {!hasAssignedRider && !isTerminalNegative && order.waitingForDeliveryPartner && (
        <WaitingDeliveryPartnerCard order={order} />
      )}

      {isConfirmed && hasAssignedRider && (
        <div className="bg-gray-900 text-white rounded-3xl p-5 sm:p-6 border border-gray-800 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
            <FiCheckCircle className="text-base shrink-0" />
            <span>Your order is confirmed! A delivery boy has been assigned to your order.</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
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

            {order.assignedDeliveryBoyMobile && (
              <a
                href={`tel:${order.assignedDeliveryBoyMobile}`}
                className="inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shrink-0"
              >
                <FiPhone />
                <span>Call Delivery Boy</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Order Details Breakdown */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <h3 className="font-extrabold text-gray-900 text-base">Ordered Dishes</h3>
          <span className="text-xs font-bold bg-amber-100 text-amber-800 px-3 py-1 rounded-full">
            Payment: Cash on Delivery (COD)
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {order.items?.map((item) => (
            <div key={item.id} className="py-3 flex justify-between items-center text-sm">
              <div>
                <span className="font-bold text-gray-900">{item.foodName}</span>
                <span className="block text-xs text-gray-400">Qty: {item.quantity} × ₹{Number(item.unitPrice).toFixed(2)}</span>
              </div>
              <span className="font-extrabold text-gray-900">₹{Number(item.subtotal).toFixed(2)}</span>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-gray-100 space-y-2 text-xs">
          <div className="flex justify-between text-gray-600">
            <span>Payment Mode</span>
            <span className="font-bold text-gray-900">Cash on Delivery</span>
          </div>
          <div className="flex justify-between gap-3 text-gray-600">
            <span className="shrink-0">Delivery Destination</span>
            <span className="font-semibold text-gray-900 max-w-xs text-right break-words">{order.deliveryAddress}</span>
          </div>
          <div className="pt-2 border-t border-gray-100 space-y-1.5">
            <div className="flex justify-between text-gray-600">
              <span>Item Subtotal</span>
              <span className="font-semibold text-gray-900">₹{Number(order.itemSubtotal ?? order.totalAmount).toFixed(2)}</span>
            </div>
            {Number(order.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount {order.appliedOfferTitle ? `(${order.appliedOfferTitle})` : ''}</span>
                <span className="font-bold">-₹{Number(order.discountAmount).toFixed(2)}</span>
              </div>
            )}
            {Number(order.deliveryCharge || 0) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Delivery Charges</span>
                <span className="font-semibold text-gray-900">₹{Number(order.deliveryCharge).toFixed(2)}</span>
              </div>
            )}
            {Number(order.freeDeliveryDiscount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Free Delivery Discount</span>
                <span className="font-bold">-₹{Number(order.freeDeliveryDiscount).toFixed(2)}</span>
              </div>
            )}
          </div>
          <div className="flex justify-between text-base font-black text-gray-900 pt-3 border-t border-gray-200">
            <span>Final Payable Amount</span>
            <span className="text-brand-600">₹{Number(order.totalAmount).toFixed(2)}</span>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row gap-3">
          <Link
            to="/my-orders"
            className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold py-3 text-center rounded-xl text-xs transition"
          >
            Track in My Orders
          </Link>
          <Link
            to="/menu"
            className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 text-center rounded-xl text-xs transition"
          >
            Order More Dishes
          </Link>
          {['PENDING', 'ACCEPTED', 'WAITING_FOR_DELIVERY_BOY', 'DELIVERY_BOY_ASSIGNED', 'PREPARING', 'READY'].includes(order.orderStatus) && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="flex-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold py-3 text-center rounded-xl text-xs transition"
            >
              Cancel Order
            </button>
          )}
        </div>
      </div>

      <CancelOrderModal
        order={showCancelModal ? order : null}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
      />
    </div>
  );
};
