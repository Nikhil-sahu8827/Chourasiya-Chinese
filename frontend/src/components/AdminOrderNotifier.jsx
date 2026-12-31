import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWebSocket } from '../hooks/useWebSocket';
import { useAudioAlert } from '../hooks/useAudioAlert';
import { adminApi } from '../api/adminApi';
import { extractApiErrorMessage } from '../api/axiosClient';
import { FiBell, FiBellOff, FiArrowRight, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { CancelOrderReasonModal } from './CancelOrderReasonModal';
import toast from 'react-hot-toast';

const formatOrderAlert = (order) => ({
  orderId: order.id,
  orderNumber: order.orderNumber,
  customerName: order.customerName || 'Customer',
  totalAmount: order.totalAmount,
  itemCount: order.items?.length || 1,
  createdAt: order.createdAt || new Date().toISOString(),
  time: order.createdAt
    ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
});

export const AdminOrderNotifier = () => {
  const navigate = useNavigate();
  const { isRinging, startContinuousRing, stopContinuousRing, playBellStrike } = useAudioAlert();
  const [pendingQueue, setPendingQueue] = useState([]);
  const [processingAction, setProcessingAction] = useState(null); // 'ACCEPT' | 'REJECT' | null
  const [rejectModalOrder, setRejectModalOrder] = useState(null);
  const mutedRef = useRef(false);
  const lastToastAtRef = useRef(0);

  const activeAlert = pendingQueue[0] || null;

  // Load any existing PENDING orders on mount in chronological (FIFO) order
  const syncPendingOrders = useCallback(async () => {
    try {
      const res = await adminApi.getOrders({ status: 'PENDING', page: 0, size: 200 });
      const content = res?.data?.content || [];
      const pending = content
        .filter((o) => o.orderStatus === 'PENDING' && !o.assignedDeliveryBoyId)
        .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0) || (a.id - b.id))
        .map(formatOrderAlert);

      setPendingQueue(pending);
      if (pending.length > 0 && !mutedRef.current) {
        startContinuousRing();
      } else if (pending.length === 0) {
        stopContinuousRing();
      }
    } catch {
      // Ignore transient errors on initial load; WebSocket & polling will recover
    }
  }, [startContinuousRing, stopContinuousRing]);

  useEffect(() => {
    syncPendingOrders();
  }, [syncPendingOrders]);

  // WebSocket listener on /topic/admin/orders across all admin pages
  useWebSocket({
    topic: '/topic/admin/orders',
    onMessage: (order) => {
      // If a customer just placed a new unassigned order (status PENDING)
      if (order.orderStatus === 'PENDING' && !order.assignedDeliveryBoyId) {
        mutedRef.current = false;
        startContinuousRing();

        setPendingQueue((prev) => {
          if (prev.some((item) => item.orderId === order.id)) {
            return prev;
          }
          return [...prev, formatOrderAlert(order)];
        });

        const now = Date.now();
        if (now - lastToastAtRef.current > 1500) {
          lastToastAtRef.current = now;
          toast.custom(
            () => (
              <div className="bg-rose-600 text-white p-4 rounded-2xl shadow-2xl flex items-center space-x-3 border-2 border-white animate-bounce">
                <span className="text-3xl">🔔</span>
                <div>
                  <div className="font-black text-sm uppercase tracking-wider">New Order Alert!</div>
                  <div className="text-xs font-semibold">
                    #{order.orderNumber} • ₹{Number(order.totalAmount || 0).toFixed(2)}
                  </div>
                </div>
              </div>
            ),
            { id: 'admin-new-order-toast', duration: 6000 }
          );
        }
      } else if (
        order.orderStatus === 'ACCEPTED' ||
        order.orderStatus === 'WAITING_FOR_DELIVERY_BOY' ||
        order.orderStatus === 'DELIVERY_BOY_ASSIGNED' ||
        order.orderStatus === 'REJECTED' ||
        order.orderStatus === 'CANCELLED'
      ) {
        // Remove resolved order from queue; keep ringing if more PENDING orders are waiting
        setPendingQueue((prev) => {
          const next = prev.filter((item) => item.orderId !== order.id);
          if (next.length === 0) {
            stopContinuousRing();
          } else if (!mutedRef.current) {
            startContinuousRing();
          }
          return next;
        });

        playBellStrike();
        const label = order.orderStatus === 'WAITING_FOR_DELIVERY_BOY' || order.orderStatus === 'DELIVERY_BOY_ASSIGNED'
          ? 'accepted'
          : order.orderStatus.toLowerCase();
        toast.success(`Order #${order.orderNumber} ${label}!`, {
          icon: order.orderStatus === 'REJECTED' || order.orderStatus === 'CANCELLED' ? '❌' : '✅',
          duration: 4000,
        });
      } else {
        // Other transitions (PREPARING, READY, COMPLETED)
        setPendingQueue((prev) => {
          const next = prev.filter((item) => item.orderId !== order.id);
          if (next.length === 0) {
            stopContinuousRing();
          }
          return next;
        });
        playBellStrike();
        toast.success(`Order #${order.orderNumber} is now ${order.orderStatus}`, {
          icon: '📦',
          duration: 4000,
        });
      }
    },
  });

  useWebSocket({
    topic: '/topic/admin/orders/cleanup',
    onMessage: (cleanupEvent) => {
      const deletedIds = cleanupEvent?.deletedOrderIds || [];
      if (deletedIds.length === 0) return;
      setPendingQueue((prev) => {
        const next = prev.filter((item) => !deletedIds.includes(item.orderId));
        if (next.length === 0) {
          stopContinuousRing();
        }
        return next;
      });
    },
  });

  const advanceQueueAfterAction = (orderId) => {
    setPendingQueue((prev) => {
      const next = prev.filter((item) => item.orderId !== orderId);
      if (next.length === 0) {
        stopContinuousRing();
      } else if (!mutedRef.current) {
        startContinuousRing();
      }
      return next;
    });
  };

  const handleQuickAccept = async () => {
    if (!activeAlert?.orderId || processingAction) return;
    const orderId = activeAlert.orderId;
    const remainingAfterThis = pendingQueue.length - 1;
    setProcessingAction('ACCEPT');
    try {
      const res = await adminApi.updateOrderStatus(orderId, { status: 'ACCEPTED' });
      const updated = res.data;
      advanceQueueAfterAction(orderId);

      if (updated?.orderStatus === 'WAITING_FOR_DELIVERY_BOY') {
        toast('Order accepted! Waiting for an available delivery boy.', { icon: '⏳', duration: 5000 });
        if (remainingAfterThis === 0) {
          navigate('/admin/orders');
        }
      } else if (updated?.assignedDeliveryBoyName) {
        toast.success(
          remainingAfterThis > 0
            ? `Order #${activeAlert.orderNumber} assigned to ${updated.assignedDeliveryBoyName}! (${remainingAfterThis} left)`
            : `Order #${activeAlert.orderNumber} accepted & assigned to ${updated.assignedDeliveryBoyName}!`
        );
        if (remainingAfterThis === 0) {
          navigate('/admin/orders');
        }
      } else {
        toast.success(
          remainingAfterThis > 0
            ? `Order #${activeAlert.orderNumber} accepted! Showing next order (${remainingAfterThis} left).`
            : 'Order accepted! Please assign a delivery boy.'
        );
        if (remainingAfterThis === 0) {
          navigate(`/admin/orders?assignOrderId=${orderId}`);
        }
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not accept order.'));
    } finally {
      setProcessingAction(null);
    }
  };

  const handleQuickReject = () => {
    if (!activeAlert?.orderId || processingAction) return;
    setRejectModalOrder({
      orderId: activeAlert.orderId,
      orderNumber: activeAlert.orderNumber,
    });
  };

  const handleConfirmQuickReject = async (reason) => {
    if (!rejectModalOrder?.orderId || processingAction) return;
    const { orderId, orderNumber } = rejectModalOrder;
    const remainingAfterThis = pendingQueue.filter((item) => item.orderId !== orderId).length;
    setProcessingAction('REJECT');
    try {
      await adminApi.updateOrderStatus(orderId, {
        status: 'REJECTED',
        rejectionReason: reason,
      });
      advanceQueueAfterAction(orderId);
      setRejectModalOrder(null);
      toast.success(
        remainingAfterThis > 0
          ? `Order #${orderNumber} rejected. Showing next order (${remainingAfterThis} left).`
          : `Order #${orderNumber} rejected.`
      );
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not reject order.'));
    } finally {
      setProcessingAction(null);
    }
  };

  const handleToggleMute = () => {
    if (isRinging) {
      mutedRef.current = true;
      stopContinuousRing();
    } else {
      mutedRef.current = false;
      startContinuousRing();
    }
  };

  const handleViewOrder = () => {
    navigate('/admin/orders');
  };

  return (
    <>
      {/* Persistent Floating Ringing Banner on top of Admin Screen (FIFO Queue) */}
      {activeAlert && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-3xl max-h-[90vh] overflow-y-auto bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 bg-[length:200%_auto] animate-gradient text-white p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl shadow-2xl border-2 sm:border-4 border-white flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center space-x-3 text-center sm:text-left">
            <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shrink-0 animate-pulse">
              <FiBell className="text-2xl text-yellow-300 animate-wiggle" />
            </div>
            <div>
              <div className="flex items-center space-x-2 justify-center sm:justify-start flex-wrap gap-y-1">
                <span className="bg-white text-rose-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-full animate-pulse">
                  🔔 Incoming Customer Order
                </span>
                {pendingQueue.length > 1 && (
                  <span className="bg-yellow-300 text-gray-900 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow">
                    Queue: 1 of {pendingQueue.length} ({pendingQueue.length - 1} more waiting)
                  </span>
                )}
                <span className="text-xs text-yellow-200 font-bold">{activeAlert.time}</span>
              </div>
              <h4 className="text-lg font-black tracking-tight mt-0.5">
                Order #{activeAlert.orderNumber} • ₹{Number(activeAlert.totalAmount || 0).toFixed(2)}
              </h4>
              <p className="text-xs text-white/90">
                Customer: <strong>{activeAlert.customerName}</strong> ({activeAlert.itemCount} items)
              </p>
            </div>
          </div>

          <div className="flex items-center shrink-0 flex-wrap justify-center gap-2">
            <button
              onClick={handleQuickAccept}
              disabled={Boolean(processingAction)}
              className="bg-emerald-500 hover:bg-emerald-400 text-white active:scale-95 px-4 py-2.5 rounded-2xl font-black text-xs shadow-lg transition flex items-center space-x-1.5 border border-emerald-300 disabled:opacity-60"
            >
              <FiCheckCircle className="text-sm" />
              <span>{processingAction === 'ACCEPT' ? 'Accepting...' : 'Accept Order'}</span>
            </button>

            <button
              onClick={handleQuickReject}
              disabled={Boolean(processingAction)}
              className="bg-rose-800 hover:bg-rose-900 text-white active:scale-95 px-3.5 py-2.5 rounded-2xl font-black text-xs shadow-lg transition flex items-center space-x-1.5 border border-rose-400/50 disabled:opacity-60"
            >
              <FiXCircle className="text-sm" />
              <span>{processingAction === 'REJECT' ? 'Rejecting...' : 'Reject'}</span>
            </button>

            <button
              onClick={handleViewOrder}
              className="bg-white hover:bg-yellow-100 text-gray-900 active:scale-95 px-3.5 py-2.5 rounded-2xl font-black text-xs shadow-lg transition flex items-center space-x-1"
            >
              <span>View</span>
              <FiArrowRight />
            </button>

            <button
              onClick={handleToggleMute}
              className="bg-black/30 hover:bg-black/50 text-white active:scale-95 px-3 py-2.5 rounded-2xl font-bold text-xs transition flex items-center space-x-1"
              title={isRinging ? 'Mute ringing audio' : 'Unmute ringing audio'}
            >
              {isRinging ? <FiBellOff className="text-base" /> : <FiBell className="text-base" />}
              <span>{isRinging ? 'Mute' : 'Unmute'}</span>
            </button>
          </div>
        </div>
      )}
      <CancelOrderReasonModal
        isOpen={Boolean(rejectModalOrder)}
        orderNumber={rejectModalOrder?.orderNumber}
        actionType="REJECTED"
        loading={processingAction === 'REJECT'}
        onClose={() => setRejectModalOrder(null)}
        onConfirm={handleConfirmQuickReject}
      />
    </>
  );
};
