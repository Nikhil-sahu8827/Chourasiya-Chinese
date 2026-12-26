import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminApi } from '../../api/adminApi';
import { deliveryBoyApi } from '../../api/deliveryBoyApi';
import { extractApiErrorMessage } from '../../api/axiosClient';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { OrderStatusBadge } from '../../components/OrderStatusBadge';
import { CancelOrderReasonModal } from '../../components/CancelOrderReasonModal';
import { filterActiveNonExpiredOrders } from '../../utils/orderExpiration';
import {
  FiRefreshCw,
  FiMapPin,
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiPlus,
  FiTruck,
  FiX,
  FiCheckCircle,
  FiAlertTriangle,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';

export const AdminOrders = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [assignmentBanner, setAssignmentBanner] = useState(null);
  const [assignModalOrder, setAssignModalOrder] = useState(null); // { order, mode: 'ASSIGN'|'REASSIGN' }
  const [availableRiders, setAvailableRiders] = useState([]);
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [cancelReasonTarget, setCancelReasonTarget] = useState(null); // { orderId, orderNumber, newStatus }
  const [cancelReasonLoading, setCancelReasonLoading] = useState(false);
  const { stopContinuousRing } = useAudioAlert();
  const wsRefreshTimerRef = useRef(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const params = { page, size: 15 };
      if (statusFilter) params.status = statusFilter;
      const res = await adminApi.getOrders(params);
      setOrders(filterActiveNonExpiredOrders(res.data.content || []));
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error('Failed to load admin orders:', err);
      toast.error('Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const assignOrderId = searchParams.get('assignOrderId');
    if (!assignOrderId || orders.length === 0) return;
    const target = orders.find((o) => String(o.id) === String(assignOrderId));
    if (target) {
      if (['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY', 'DELIVERY_BOY_ASSIGNED', 'PREPARING', 'READY'].includes(target.orderStatus) && !target.assignedDeliveryBoyId) {
        openAssignModal(target, 'ASSIGN');
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, orders, setSearchParams]);

  const debouncedFetchOrders = useCallback(() => {
    if (wsRefreshTimerRef.current) {
      clearTimeout(wsRefreshTimerRef.current);
    }
    wsRefreshTimerRef.current = setTimeout(() => {
      fetchOrders();
    }, 400);
  }, [fetchOrders]);

  useEffect(() => {
    return () => {
      if (wsRefreshTimerRef.current) {
        clearTimeout(wsRefreshTimerRef.current);
      }
    };
  }, []);

  // Real-time WebSocket updates on /topic/admin/orders
  useWebSocket({
    topic: '/topic/admin/orders',
    onMessage: () => {
      debouncedFetchOrders();
    },
    pollingFallbackFn: fetchOrders,
    pollingIntervalMs: 12000,
  });

  // Automatically refresh order list when backend 12-hour cleanup removes expired orders
  useWebSocket({
    topic: '/topic/admin/orders/cleanup',
    onMessage: (cleanupEvent) => {
      const deletedIds = cleanupEvent?.deletedOrderIds || [];
      if (deletedIds.length > 0) {
        setOrders((prev) => prev.filter((o) => !deletedIds.includes(o.id)));
        setSelectedOrder((prev) => (prev && deletedIds.includes(prev.id) ? null : prev));
      }
      fetchOrders();
    },
  });

  const executeStatusUpdate = async (orderId, newStatus, reason = null) => {
    try {
      const res = await adminApi.updateOrderStatus(orderId, { status: newStatus, rejectionReason: reason });
      const updated = res.data;

      // Stop continuous ringing when admin takes action
      if (newStatus === 'ACCEPTED' || newStatus === 'REJECTED') {
        stopContinuousRing();
      }

      if (newStatus === 'ACCEPTED') {
        if (updated?.orderStatus === 'WAITING_FOR_DELIVERY_BOY') {
          setAssignmentBanner({
            type: 'warning',
            title: 'Order accepted! No delivery boy available right now — kept in Waiting for Delivery Boy status.',
            orderNumber: updated.orderNumber,
            deliveryBoyName: null,
          });
          toast('Order accepted — waiting for an available delivery boy.', { icon: '⏳', duration: 6000 });
        } else if (updated?.assignedDeliveryBoyName) {
          setAssignmentBanner({
            type: 'success',
            title: `Order accepted & assigned to ${updated.assignedDeliveryBoyName}.`,
            orderNumber: updated.orderNumber,
            deliveryBoyName: updated.assignedDeliveryBoyName,
          });
          toast.success(`Order accepted & assigned to ${updated.assignedDeliveryBoyName}!`);
        } else {
          setAssignmentBanner({
            type: 'warning',
            title: 'Order accepted! Please assign an available delivery boy.',
            orderNumber: updated.orderNumber,
            deliveryBoyName: null,
          });
          toast('Order accepted — select an available delivery boy.', { icon: '🛵', duration: 6000 });
          if (updated) {
            openAssignModal(updated, 'ASSIGN');
          }
        }
      } else {
        toast.success(`Order status updated to ${newStatus.replace('_', ' ')}`);
      }

      fetchOrders();
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order status');
    }
  };

  const handleUpdateStatus = (orderId, newStatus) => {
    if (newStatus === 'REJECTED' || newStatus === 'CANCELLED') {
      const targetOrder = orders.find((o) => o.id === orderId) || selectedOrder;
      setCancelReasonTarget({
        orderId,
        orderNumber: targetOrder?.orderNumber || '',
        newStatus,
      });
      return;
    }
    executeStatusUpdate(orderId, newStatus, null);
  };

  const handleConfirmCancelReason = async (reason) => {
    if (!cancelReasonTarget) return;
    setCancelReasonLoading(true);
    try {
      await executeStatusUpdate(cancelReasonTarget.orderId, cancelReasonTarget.newStatus, reason);
      setCancelReasonTarget(null);
    } finally {
      setCancelReasonLoading(false);
    }
  };

  const openAssignModal = async (order, mode = 'ASSIGN') => {
    setAssignModalOrder({ order, mode });
    setSelectedRiderId('');
    try {
      const res = await deliveryBoyApi.getAll(true);
      setAvailableRiders(Array.isArray(res.data) ? res.data : []);
    } catch {
      setAvailableRiders([]);
      toast.error('Could not load available delivery boys.');
    }
  };

  const handleConfirmAssign = async () => {
    if (!assignModalOrder) return;
    if (!selectedRiderId) {
      toast.error('Please select a delivery boy.');
      return;
    }
    setAssignLoading(true);
    try {
      const { order, mode } = assignModalOrder;
      const payload = { deliveryBoyId: Number(selectedRiderId) };
      const res = mode === 'REASSIGN'
        ? await deliveryBoyApi.reassignOrder(order.id, payload)
        : await deliveryBoyApi.assignToOrder(order.id, payload);

      const d = res.data;
      setAssignmentBanner({
        type: 'success',
        title: mode === 'REASSIGN'
          ? 'Delivery boy reassigned successfully.'
          : 'Delivery boy assigned & customer confirmed!',
        orderNumber: d.orderNumber,
        deliveryBoyName: d.deliveryBoy?.name,
        mobileNumber: d.deliveryBoy?.mobileNumber,
        whatsappNumber: d.deliveryBoy?.whatsappNumber,
        assignedAt: d.assignedAt,
      });
      toast.success(
        `Assigned to ${d.deliveryBoy?.name || 'delivery boy'}! Customer & rider notified.`
      );
      setAssignModalOrder(null);
      fetchOrders();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not assign delivery boy.'));
    } finally {
      setAssignLoading(false);
    }
  };

  const statuses = [
    { label: 'All Orders', val: '' },
    { label: 'Pending', val: 'PENDING' },
    { label: 'Accepted', val: 'ACCEPTED' },
    { label: 'Waiting for Rider', val: 'WAITING_FOR_DELIVERY_BOY' },
    { label: 'Rider Assigned', val: 'DELIVERY_BOY_ASSIGNED' },
    { label: 'Preparing', val: 'PREPARING' },
    { label: 'Ready', val: 'READY' },
    { label: 'Picked Up', val: 'PICKED_UP' },
    { label: 'Out for Delivery', val: 'OUT_FOR_DELIVERY' },
    { label: 'Completed', val: 'COMPLETED' },
    { label: 'Rejected', val: 'REJECTED' },
  ];

  return (
    <div className="admin-container space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-2xl shrink-0">📅</span>
            <h1 className="main-heading">Today's Orders</h1>
          </div>
          <p className="body-text !text-sm mt-1">Live restaurant kitchen orders, instant continuous sound alerts & lifecycle actions</p>
        </div>

        <div className="flex items-center space-x-3 self-start sm:self-auto">
          {/* Add Menu Quick Action Button */}
          <Link
            to="/admin/menu"
            className="flex items-center space-x-1.5 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
          >
            <FiPlus className="text-sm" />
            <span>Add Menu Item</span>
          </Link>

          <button
            onClick={fetchOrders}
            className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition shadow-sm text-sm"
            title="Refresh orders"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Admin Assignment Notification Banner */}
      {assignmentBanner && (
        <div
          className={`rounded-3xl p-4 sm:p-5 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            assignmentBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          <div className="flex items-start space-x-3 text-xs">
            {assignmentBanner.type === 'success' ? (
              <FiCheckCircle className="text-xl text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <FiAlertTriangle className="text-xl text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-extrabold text-sm">{assignmentBanner.title}</p>
              <p>
                Order ID: <span className="font-mono font-bold">#{assignmentBanner.orderNumber}</span>
                {assignmentBanner.deliveryBoyName && (
                  <>
                    {' '}• Rider: <span className="font-bold">{assignmentBanner.deliveryBoyName}</span>
                    {' '}• Mobile: <span className="font-bold">{assignmentBanner.mobileNumber}</span>
                    {' '}• WhatsApp: <span className="font-bold">{assignmentBanner.whatsappNumber}</span>
                    {assignmentBanner.assignedAt && (
                      <> • Assigned: {new Date(assignmentBanner.assignedAt).toLocaleTimeString()}</>
                    )}
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => setAssignmentBanner(null)}
            className="self-end sm:self-center p-1.5 rounded-lg hover:bg-black/5"
            title="Dismiss"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        {statuses.map((s) => (
          <button
            key={s.val}
            onClick={() => {
              setStatusFilter(s.val);
              setPage(0);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              statusFilter === s.val
                ? 'bg-brand-600 text-white shadow-md'
                : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Mobile Orders Card View (visible on mobile screens) */}
      <div className="block lg:hidden space-y-4">
        {loading && orders.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-gray-100 text-center text-gray-400">
            <FiRefreshCw className="animate-spin text-2xl mx-auto mb-2 text-brand-500" />
            <span>Loading orders...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8 bg-white rounded-3xl border border-gray-100 text-center text-gray-400">
            <span>No orders matching selected criteria.</span>
          </div>
        ) : (
          orders.map((ord) => (
            <div
              key={ord.id}
              className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100">
                <div>
                  <span className="font-mono font-black text-gray-900 text-sm block">
                    {ord.orderNumber}
                  </span>
                  <span className="text-[11px] text-gray-400">
                    {ord.createdAt ? new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) : 'Recent'}
                  </span>
                </div>
                <OrderStatusBadge status={ord.orderStatus} />
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900 text-sm">{ord.customerName}</span>
                  <a
                    href={`tel:${ord.customerMobile}`}
                    className="font-bold text-brand-600 hover:text-brand-700 bg-brand-50 px-2 py-0.5 rounded-lg"
                  >
                    📞 {ord.customerMobile}
                  </a>
                </div>
                <p className="text-gray-500 text-[11px] leading-relaxed line-clamp-2">
                  📍 {ord.deliveryAddress}
                </p>
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold block uppercase">Total Amount</span>
                  <span className="text-base font-black text-brand-600">₹{Number(ord.totalAmount).toFixed(2)}</span>
                </div>

                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => setSelectedOrder(ord)}
                    className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                    title="View details"
                  >
                    <FiEye />
                  </button>

                  {ord.orderStatus === 'PENDING' && (
                    <>
                      <button
                        onClick={() => handleUpdateStatus(ord.id, 'ACCEPTED')}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs shadow-sm transition"
                      >
                        ✓ Accept Order
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(ord.id, 'REJECTED')}
                        className="px-2.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {ord.assignedDeliveryBoyName && (
                    <div className="flex items-center justify-between text-[11px] bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl text-emerald-900">
                      <span className="font-bold inline-flex items-center gap-1">
                        <FiTruck /> {ord.assignedDeliveryBoyName}
                      </span>
                      <a
                        href={`https://wa.me/${String(ord.assignedDeliveryBoyWhatsapp || '').replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold inline-flex items-center gap-1 text-emerald-700"
                      >
                        <FaWhatsapp /> {ord.assignedDeliveryBoyWhatsapp}
                      </a>
                    </div>
                  )}

                  {['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY', 'DELIVERY_BOY_ASSIGNED', 'PREPARING', 'READY'].includes(ord.orderStatus) && (
                    <button
                      onClick={() => openAssignModal(ord, ord.assignedDeliveryBoyId ? 'REASSIGN' : 'ASSIGN')}
                      className="w-full py-1.5 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl text-[11px] transition"
                    >
                      {ord.assignedDeliveryBoyId ? 'Change Delivery Boy' : 'Assign Delivery Boy'}
                    </button>
                  )}

                  {ord.orderStatus === 'ACCEPTED' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'PREPARING')}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      🍳 Preparing
                    </button>
                  )}

                  {ord.orderStatus === 'DELIVERY_BOY_ASSIGNED' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'PREPARING')}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      🍳 Preparing
                    </button>
                  )}

                  {ord.orderStatus === 'PREPARING' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'READY')}
                      className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      🛍️ Ready
                    </button>
                  )}

                  {(ord.orderStatus === 'READY' || ord.orderStatus === 'PICKED_UP') && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'OUT_FOR_DELIVERY')}
                      className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      🛵 Out
                    </button>
                  )}

                  {ord.orderStatus === 'OUT_FOR_DELIVERY' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'COMPLETED')}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      ✓ Complete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Orders Table (hidden on mobile, visible on desktop) */}
      <div className="hidden lg:block bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/75 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-100">
              <tr>
                <th className="py-4 px-6">Order Number</th>
                <th className="py-4 px-4">Date / Time</th>
                <th className="py-4 px-4">Customer & Contact</th>
                <th className="py-4 px-4">Delivery Address</th>
                <th className="py-4 px-4">Amount</th>
                <th className="py-4 px-4">Delivery Boy</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    No orders matching selected criteria.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/50 transition">
                    <td className="py-4 px-6 font-mono font-bold text-gray-900 whitespace-nowrap">
                      {ord.orderNumber}
                    </td>
                    <td className="py-4 px-4 text-gray-500 whitespace-nowrap text-[11px]">
                      {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : 'N/A'}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="font-bold text-gray-900">{ord.customerName}</div>
                      <div className="text-gray-400 text-[11px]">{ord.customerMobile}</div>
                    </td>
                    <td className="py-4 px-4 max-w-xs truncate text-gray-600">
                      {ord.deliveryAddress}
                    </td>
                    <td className="py-4 px-4 font-black text-brand-600 whitespace-nowrap">
                      ₹{Number(ord.totalAmount).toFixed(2)}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {ord.assignedDeliveryBoyName ? (
                        <div className="text-[11px]">
                          <div className="font-bold text-gray-900">{ord.assignedDeliveryBoyName}</div>
                          <div className="text-emerald-700 inline-flex items-center gap-1">
                            <FaWhatsapp /> {ord.assignedDeliveryBoyWhatsapp}
                          </div>
                          {ord.assignedAt && (
                            <div className="text-[10px] text-gray-400">
                              {new Date(ord.assignedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-[11px] italic">Unassigned</span>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <OrderStatusBadge status={ord.orderStatus} />
                    </td>
                    <td className="py-4 px-6 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setSelectedOrder(ord)}
                        className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg"
                        title="View Full Details"
                      >
                        <FiEye />
                      </button>

                      {ord.orderStatus === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'ACCEPTED')}
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px]"
                          >
                            Accept Order
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'REJECTED')}
                            className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-[11px]"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      {['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY', 'DELIVERY_BOY_ASSIGNED', 'PREPARING', 'READY'].includes(ord.orderStatus) && (
                        <button
                          onClick={() => openAssignModal(ord, ord.assignedDeliveryBoyId ? 'REASSIGN' : 'ASSIGN')}
                          className="px-2 py-1 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-lg text-[11px]"
                        >
                          {ord.assignedDeliveryBoyId ? 'Change Rider' : 'Assign Delivery Boy'}
                        </button>
                      )}

                      {['ACCEPTED', 'DELIVERY_BOY_ASSIGNED'].includes(ord.orderStatus) && (
                        <button
                          onClick={() => handleUpdateStatus(ord.id, 'PREPARING')}
                          className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px]"
                        >
                          Preparing
                        </button>
                      )}

                      {ord.orderStatus === 'PREPARING' && (
                        <button
                          onClick={() => handleUpdateStatus(ord.id, 'READY')}
                          className="px-2 py-1 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg text-[11px]"
                        >
                          Ready
                        </button>
                      )}

                      {(ord.orderStatus === 'READY' || ord.orderStatus === 'PICKED_UP') && (
                        <button
                          onClick={() => handleUpdateStatus(ord.id, 'OUT_FOR_DELIVERY')}
                          className="px-2 py-1 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg text-[11px]"
                        >
                          Out for Delivery
                        </button>
                      )}

                      {ord.orderStatus === 'OUT_FOR_DELIVERY' && (
                        <button
                          onClick={() => handleUpdateStatus(ord.id, 'COMPLETED')}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px]"
                        >
                          Complete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>Page {page + 1} of {totalPages}</span>
          <div className="flex items-center space-x-2">
            <button
              disabled={page <= 0}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40"
            >
              <FiChevronLeft />
            </button>
            <button
              disabled={page + 1 >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40"
            >
              <FiChevronRight />
            </button>
          </div>
        </div>
      </div>

      {/* Selected Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-gray-900 text-lg">Order #{selectedOrder.orderNumber}</h3>
                <span className="text-xs text-gray-500">{new Date(selectedOrder.createdAt).toLocaleString()}</span>
              </div>
              <OrderStatusBadge status={selectedOrder.orderStatus} />
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                <span className="font-bold text-gray-700 uppercase tracking-wider text-[10px]">Customer:</span>
                <p className="font-bold text-gray-900">{selectedOrder.customerName} ({selectedOrder.customerMobile})</p>
                <p className="text-gray-600">{selectedOrder.deliveryAddress}</p>
                {selectedOrder.deliveryInstructions && (
                  <p className="text-amber-700 font-semibold pt-1">
                    Note: {selectedOrder.deliveryInstructions}
                  </p>
                )}
              </div>

              {selectedOrder.assignedDeliveryBoyName && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1 text-emerald-900">
                  <span className="font-bold uppercase tracking-wider text-[10px] text-emerald-700">Assigned Delivery Boy:</span>
                  <p className="font-bold">{selectedOrder.assignedDeliveryBoyName}</p>
                  <p>Mobile: {selectedOrder.assignedDeliveryBoyMobile} • WhatsApp: {selectedOrder.assignedDeliveryBoyWhatsapp}</p>
                  {selectedOrder.assignedAt && (
                    <p className="text-[11px] text-emerald-700">Assigned at: {new Date(selectedOrder.assignedAt).toLocaleString()}</p>
                  )}
                </div>
              )}

              <div className="divide-y divide-gray-100 pt-1">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="py-2 flex justify-between">
                    <span>{item.foodName} × {item.quantity}</span>
                    <span className="font-bold text-gray-900">₹{Number(item.subtotal).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between text-sm font-black pt-2 border-t border-gray-200">
                <span>Total Amount (COD):</span>
                <span className="text-brand-600">₹{Number(selectedOrder.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            <button
              onClick={() => setSelectedOrder(null)}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Manual Assign / Reassign Delivery Boy Modal */}
      {assignModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-gray-900 text-base">
                  {assignModalOrder.mode === 'REASSIGN'
                    ? 'Change Delivery Boy'
                    : 'Assign Delivery Boy'}
                </h3>
                <span className="text-xs text-gray-500 font-mono">Order #{assignModalOrder.order.orderNumber}</span>
              </div>
              <button
                onClick={() => setAssignModalOrder(null)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            {availableRiders.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 font-semibold">
                No delivery boy available. Please try again later.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {availableRiders.map((rider) => (
                  <label
                    key={rider.id}
                    className={`flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition text-xs ${
                      String(selectedRiderId) === String(rider.id)
                        ? 'border-brand-500 bg-brand-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <input
                        type="radio"
                        name="selectedRider"
                        value={rider.id}
                        checked={String(selectedRiderId) === String(rider.id)}
                        onChange={(e) => setSelectedRiderId(e.target.value)}
                      />
                      <div>
                        <span className="font-bold text-gray-900 block">{rider.name}</span>
                        <span className="text-[11px] text-gray-500">
                          {rider.mobileNumber} • Completed: {rider.completedDeliveriesCount}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      AVAILABLE
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="flex items-center space-x-2 pt-2">
              <button
                onClick={() => setAssignModalOrder(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                disabled={assignLoading || !selectedRiderId || availableRiders.length === 0}
                onClick={handleConfirmAssign}
                className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow disabled:opacity-50"
              >
                {assignLoading ? 'Assigning...' : 'Assign Delivery Boy'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CancelOrderReasonModal
        isOpen={Boolean(cancelReasonTarget)}
        orderNumber={cancelReasonTarget?.orderNumber}
        actionType={cancelReasonTarget?.newStatus || 'REJECTED'}
        loading={cancelReasonLoading}
        onClose={() => setCancelReasonTarget(null)}
        onConfirm={handleConfirmCancelReason}
      />
    </div>
  );
};
