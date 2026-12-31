import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/adminApi';
import { restaurantApi } from '../../api/restaurantApi';
import { deliveryBoyApi } from '../../api/deliveryBoyApi';
import { extractApiErrorMessage } from '../../api/axiosClient';
import { useRestaurantStatus } from '../../context/RestaurantStatusContext';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useAudioAlert } from '../../hooks/useAudioAlert';
import { OrderStatusBadge } from '../../components/OrderStatusBadge';
import { CancelOrderReasonModal } from '../../components/CancelOrderReasonModal';
import { filterActiveNonExpiredOrders } from '../../utils/orderExpiration';
import {
  FiShoppingBag,
  FiClock,
  FiCheckCircle,
  FiDollarSign,
  FiAlertCircle,
  FiRefreshCw,
  FiEye,
  FiXCircle,
  FiX,
  FiCheck,
  FiMapPin,
  FiPlus,
  FiBookOpen
} from 'react-icons/fi';
import toast from 'react-hot-toast';

export const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeOrderModal, setActiveOrderModal] = useState(null);
  const [assignModalOrder, setAssignModalOrder] = useState(null);
  const [availableRiders, setAvailableRiders] = useState([]);
  const [selectedRiderId, setSelectedRiderId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [rejectModalTarget, setRejectModalTarget] = useState(null); // { orderId, orderNumber }
  const [rejectModalLoading, setRejectModalLoading] = useState(false);
  const [togglingRestaurant, setTogglingRestaurant] = useState(false);
  const { status, applySettingsSnapshot, refreshStatus } = useRestaurantStatus();
  const { playNotificationSound, stopContinuousRing } = useAudioAlert();
  const wsRefreshTimerRef = useRef(null);
  const lastDashToastAtRef = useRef(0);

  const handleToggleRestaurant = async () => {
    if (togglingRestaurant) return;
    setTogglingRestaurant(true);
    try {
      const settingsRes = await restaurantApi.getSettings();
      const current = settingsRes.data || {};
      const nextOverride = status?.open ? 'FORCE_CLOSED' : 'FORCE_OPEN';
      const payload = {
        restaurantName: current.restaurantName || status?.restaurantName || 'Chourasiya Chinese 🍜',
        restaurantAddress: current.restaurantAddress || status?.restaurantAddress || '',
        whatsappNumber: current.whatsappNumber || status?.whatsappNumber || '919876543210',
        timezone: current.timezone || 'Asia/Kolkata',
        minimumOrderAmount: Number(current.minimumOrderAmount ?? status?.minimumOrderAmount ?? 150),
        restaurantLatitude: Number(current.restaurantLatitude ?? status?.restaurantLatitude ?? 22.7676454),
        restaurantLongitude: Number(current.restaurantLongitude ?? status?.restaurantLongitude ?? 75.8577363),
        maxDeliveryRadiusKm: Number(current.maxDeliveryRadiusKm ?? status?.maxDeliveryRadiusKm ?? 2.5),
        homeDeliveryEnabled: current.homeDeliveryEnabled ?? true,
        manualOverride: nextOverride,
        overrideExpiryMinutes: 0,
      };
      const res = await adminApi.updateSettings(payload);
      applySettingsSnapshot(res.data);
      await refreshStatus();
      toast.success(nextOverride === 'FORCE_OPEN' ? 'Restaurant is now OPEN!' : 'Restaurant is now CLOSED!');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not toggle restaurant status.'));
    } finally {
      setTogglingRestaurant(false);
    }
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [statsRes, ordersRes] = await Promise.all([
        adminApi.getDashboardStats(),
        adminApi.getOrders({ page: 0, size: 8 }),
      ]);
      setStats(statsRes.data);
      setRecentOrders(filterActiveNonExpiredOrders(ordersRes.data.content || []));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const debouncedLoadData = useCallback(() => {
    if (wsRefreshTimerRef.current) {
      clearTimeout(wsRefreshTimerRef.current);
    }
    wsRefreshTimerRef.current = setTimeout(() => {
      loadData();
    }, 500);
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (wsRefreshTimerRef.current) {
        clearTimeout(wsRefreshTimerRef.current);
      }
    };
  }, []);

  // Real-time WebSocket listener on /topic/admin/orders
  useWebSocket({
    topic: '/topic/admin/orders',
    onMessage: (newOrUpdatedOrder) => {
      const now = Date.now();
      if (now - lastDashToastAtRef.current > 1500) {
        lastDashToastAtRef.current = now;
        playNotificationSound();
        toast.success(
          `Order Update: ${newOrUpdatedOrder.orderNumber} is now ${newOrUpdatedOrder.orderStatus}`,
          { id: 'admin-dash-order-toast', icon: '🔔', duration: 4000 }
        );
      }
      // Debounced reload so 100 simultaneous orders trigger one refresh
      debouncedLoadData();
    },
    pollingFallbackFn: loadData,
    pollingIntervalMs: 15000,
  });

  // Automatically refresh dashboard when backend 12-hour cleanup removes expired orders
  useWebSocket({
    topic: '/topic/admin/orders/cleanup',
    onMessage: (cleanupEvent) => {
      const deletedIds = cleanupEvent?.deletedOrderIds || [];
      if (deletedIds.length > 0) {
        setRecentOrders((prev) => prev.filter((o) => !deletedIds.includes(o.id)));
        setActiveOrderModal((prev) => (prev && deletedIds.includes(prev.id) ? null : prev));
      }
      loadData();
    },
  });

  const handleUpdateStatus = async (orderId, newStatus, reason = null) => {
    try {
      const res = await adminApi.updateOrderStatus(orderId, { status: newStatus, rejectionReason: reason });
      const updated = res.data;
      if (newStatus === 'ACCEPTED' || newStatus === 'REJECTED') {
        stopContinuousRing();
      }
      if (newStatus === 'ACCEPTED') {
        if (updated?.orderStatus === 'WAITING_FOR_DELIVERY_BOY') {
          toast('Order accepted! No delivery boy available — kept in Waiting for Delivery Boy status.', { icon: '⏳', duration: 6000 });
        } else {
          toast('Order accepted! Please assign an available delivery boy.', { icon: '🛵', duration: 6000 });
          if (updated) {
            openAssignToAcceptModal(updated);
          }
        }
      } else {
        toast.success(`Order status updated to ${newStatus.replace('_', ' ')}`);
      }
      loadData();
      if (activeOrderModal && activeOrderModal.id === orderId) {
        setActiveOrderModal(null);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not update status';
      toast.error(msg);
    }
  };

  const openAssignToAcceptModal = async (order) => {
    setAssignModalOrder(order);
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
    if (!assignModalOrder || !selectedRiderId) return;
    setAssignLoading(true);
    try {
      const payload = { deliveryBoyId: Number(selectedRiderId) };
      const res = assignModalOrder.assignedDeliveryBoyId
        ? await deliveryBoyApi.reassignOrder(assignModalOrder.id, payload)
        : await deliveryBoyApi.assignToOrder(assignModalOrder.id, payload);
      toast.success(
        `Assigned ${res.data?.deliveryBoy?.name || 'delivery boy'}! Customer & rider notified.`
      );
      setAssignModalOrder(null);
      loadData();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not assign delivery boy.'));
    } finally {
      setAssignLoading(false);
    }
  };

  const pendingOrders = recentOrders.filter((o) => o.orderStatus === 'PENDING');

  const statCards = [
    { label: "Today's Orders", val: stats?.totalOrdersToday || 0, icon: <FiShoppingBag />, color: 'bg-brand-50 text-brand-600' },
    { label: "Today's Sales", val: `₹${Number(stats?.todaySales || 0).toFixed(2)}`, icon: <FiDollarSign />, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Pending Action', val: stats?.pendingOrders || 0, icon: <FiClock />, color: 'bg-amber-50 text-amber-600', highlight: stats?.pendingOrders > 0 },
    { label: 'Accepted / Kitchen', val: stats?.acceptedOrders || 0, icon: <FiCheckCircle />, color: 'bg-blue-50 text-blue-600' },
    { label: 'Preparing', val: stats?.preparingOrders || 0, icon: <FiRefreshCw />, color: 'bg-indigo-50 text-indigo-600' },
    { label: 'Ready for Dispatch', val: stats?.readyOrders || 0, icon: <FiShoppingBag />, color: 'bg-teal-50 text-teal-600' },
    { label: 'Delivered Today', val: stats?.completedOrders || 0, icon: <FiCheckCircle />, color: 'bg-emerald-50 text-emerald-700' },
    { label: 'Rejected / Cancelled', val: (stats?.rejectedOrders || 0) + (stats?.cancelledOrders || 0), icon: <FiAlertCircle />, color: 'bg-rose-50 text-rose-600' },
  ];

  return (
    <div className="admin-container space-y-6 sm:space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="main-heading">Kitchen Operations Dashboard</h1>
          <p className="body-text !text-sm mt-1">Real-time incoming orders, operational stats and quick actions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            disabled={togglingRestaurant}
            onClick={handleToggleRestaurant}
            className={`w-full sm:w-auto flex items-center justify-center space-x-2 font-extrabold text-xs px-3.5 py-2.5 sm:py-2 rounded-xl shadow-md transition active:scale-95 disabled:opacity-60 ${
              status?.open
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-rose-600 hover:bg-rose-700 text-white'
            }`}
            title={status?.open ? 'Click to Close Restaurant' : 'Click to Open Restaurant'}
          >
            <span className={`w-2 h-2 rounded-full bg-white shrink-0 ${status?.open ? 'animate-pulse' : ''}`}></span>
            <span>
              {togglingRestaurant
                ? 'Updating...'
                : status?.open
                ? 'Restaurant: OPEN (Click to Close)'
                : 'Restaurant: CLOSED (Click to Open)'}
            </span>
          </button>

          <Link
            to="/admin/menu"
            className="flex items-center space-x-1.5 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-md transition"
          >
            <FiPlus className="text-sm" />
            <span>Add Menu Item</span>
          </Link>

          <Link
            to="/admin/orders"
            className="flex items-center space-x-1.5 bg-gray-900 hover:bg-gray-800 active:scale-95 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-md transition"
          >
            <FiShoppingBag className="text-sm" />
            <span>Today's Orders</span>
          </Link>

          <button
            onClick={playNotificationSound}
            title="Test audio chime"
            className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition flex items-center space-x-1.5"
          >
            <span>🔔 Test Audio</span>
          </button>
          <button
            onClick={loadData}
            className="p-2 bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition shadow-sm text-sm"
            aria-label="Refresh dashboard"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card, i) => (
          <div
            key={i}
            className={`p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white border shadow-sm transition space-y-2 min-w-0 ${
              card.highlight ? 'border-amber-400 ring-2 ring-amber-100' : 'border-gray-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-bold text-gray-500 leading-tight">{card.label}</span>
              <span className={`p-2 sm:p-2.5 rounded-xl text-base sm:text-lg shrink-0 ${card.color}`}>{card.icon}</span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-gray-900 break-words">{card.val}</div>
          </div>
        ))}
      </div>

      {/* Pending Orders (Accept or Reject First) */}
      <div className="w-full max-w-full bg-white rounded-2xl sm:rounded-3xl border border-amber-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-amber-100 bg-amber-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <FiClock className="text-amber-600 text-lg shrink-0" />
            <h3 className="font-extrabold text-gray-900 text-base break-words">
              Pending Orders ({pendingOrders.length})
            </h3>
          </div>
          <span className="text-xs text-amber-800 font-semibold break-words">
            Accept or Reject first; assign a delivery boy after acceptance
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No pending orders awaiting acceptance.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {pendingOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-amber-50/20 transition w-full min-w-0"
              >
                <div className="flex-1 min-w-0 space-y-3 text-xs">
                  {/* Top Row: Order ID, Status, Total Amount */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="font-mono font-black text-gray-900 text-sm break-all">
                        #{ord.orderNumber}
                      </span>
                      <OrderStatusBadge status={ord.orderStatus} />
                    </div>
                    <span className="font-black text-brand-600 text-sm sm:text-base whitespace-nowrap">
                      ₹{Number(ord.totalAmount || 0).toFixed(2)}
                    </span>
                  </div>

                  {/* Customer & Delivery Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-gray-50/80 rounded-xl p-3 border border-gray-100">
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Customer
                      </span>
                      <div className="text-gray-900 font-bold break-words">
                        {ord.customerName}
                      </div>
                      <div className="text-gray-600 font-medium break-all">
                        {ord.customerMobile}
                      </div>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Delivery Address
                      </span>
                      <div className="flex items-start gap-1.5 text-gray-600 min-w-0">
                        <FiMapPin className="text-amber-600 shrink-0 mt-0.5" />
                        <span className="break-words leading-relaxed">
                          {ord.deliveryAddress || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ordered Items & Quantities */}
                  <div className="bg-amber-50/40 rounded-xl p-3 border border-amber-100/80 space-y-1.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Ordered Items ({ord.items?.length || 0})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ord.items && ord.items.length > 0 ? (
                        ord.items.map((item, idx) => (
                          <span
                            key={item.id || idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-200/70 text-gray-800 font-semibold text-xs break-words max-w-full"
                          >
                            <span className="break-words">{item.foodName}</span>
                            <span className="font-black text-brand-600 shrink-0">
                              × {item.quantity}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="text-gray-400">No items listed</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-row sm:flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end justify-end gap-2 shrink-0 w-full lg:w-auto pt-1 lg:pt-0">
                  <button
                    onClick={() => handleUpdateStatus(ord.id, 'ACCEPTED')}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs transition text-center whitespace-nowrap"
                  >
                    Accept Order
                  </button>
                  <button
                    onClick={() => setRejectModalTarget({ orderId: ord.id, orderNumber: ord.orderNumber })}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition text-center whitespace-nowrap"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Recent Orders Table */}
      <div className="w-full max-w-full bg-white rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0"></span>
            <h3 className="font-extrabold text-gray-900 text-base break-words">Live Order Stream (COD)</h3>
          </div>
          <span className="text-xs text-gray-400 font-medium">Real-time WebSocket active</span>
        </div>

        {/* Mobile & Tablet Card View */}
        <div className="block lg:hidden divide-y divide-gray-100">
          {recentOrders.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-gray-400">
              No active orders found in the database.
            </div>
          ) : (
            recentOrders.map((ord) => (
              <div key={ord.id} className="p-4 sm:p-5 space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="font-mono font-bold text-gray-900 text-sm block break-all">
                      #{ord.orderNumber}
                    </span>
                    <div className="font-bold text-gray-800 text-xs break-words">{ord.customerName}</div>
                    <div className="text-gray-500 text-[11px] break-all">{ord.customerMobile}</div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <OrderStatusBadge status={ord.orderStatus} />
                    <span className="font-black text-brand-600 text-sm whitespace-nowrap">
                      ₹{Number(ord.totalAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {ord.deliveryAddress && (
                  <div className="flex items-start gap-1.5 text-xs text-gray-600 min-w-0">
                    <FiMapPin className="text-gray-400 shrink-0 mt-0.5" />
                    <span className="break-words leading-relaxed">{ord.deliveryAddress}</span>
                  </div>
                )}

                <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100 flex flex-wrap gap-1.5">
                  {ord.items?.map((i, idx) => (
                    <span
                      key={i.id || idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 text-xs text-gray-700 font-medium break-words max-w-full"
                    >
                      <span className="break-words">{i.foodName}</span>
                      <span className="font-bold text-gray-900 shrink-0">× {i.quantity}</span>
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    onClick={() => setActiveOrderModal(ord)}
                    className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs shrink-0"
                    title="View Full Order Details"
                  >
                    <FiEye />
                  </button>

                  {ord.orderStatus === 'PENDING' && (
                    <>
                      <button
                        onClick={() => handleUpdateStatus(ord.id, 'ACCEPTED')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                      >
                        Accept Order
                      </button>
                      <button
                        onClick={() => setRejectModalTarget({ orderId: ord.id, orderNumber: ord.orderNumber })}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY'].includes(ord.orderStatus) && (
                    <button
                      onClick={() => openAssignToAcceptModal(ord)}
                      className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                    >
                      Assign Delivery Boy
                    </button>
                  )}

                  {ord.orderStatus === 'DELIVERY_BOY_ASSIGNED' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'PREPARING')}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                    >
                      Mark Preparing
                    </button>
                  )}

                  {ord.orderStatus === 'PREPARING' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'READY')}
                      className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                    >
                      Mark Ready
                    </button>
                  )}

                  {ord.orderStatus === 'READY' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'OUT_FOR_DELIVERY')}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                    >
                      Out for Delivery
                    </button>
                  )}

                  {ord.orderStatus === 'OUT_FOR_DELIVERY' && (
                    <button
                      onClick={() => handleUpdateStatus(ord.id, 'COMPLETED')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition whitespace-nowrap"
                    >
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden lg:block w-full">
          <table className="w-full table-fixed text-left text-xs">
            <thead className="bg-gray-50/75 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-100">
              <tr>
                <th className="py-3.5 px-4 w-[14%]">Order ID</th>
                <th className="py-3.5 px-4 w-[25%]">Customer &amp; Address</th>
                <th className="py-3.5 px-4 w-[25%]">Dishes &amp; Qty</th>
                <th className="py-3.5 px-4 w-[10%]">Amount</th>
                <th className="py-3.5 px-4 w-[12%]">Status</th>
                <th className="py-3.5 px-4 w-[14%] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No active orders found in the database.
                  </td>
                </tr>
              ) : (
                recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/50 transition align-top">
                    <td className="py-4 px-4 font-mono font-bold text-gray-900 break-words">
                      #{ord.orderNumber}
                    </td>
                    <td className="py-4 px-4 min-w-0">
                      <div className="font-bold text-gray-800 break-words">{ord.customerName}</div>
                      <div className="text-gray-500 text-[11px] break-all">{ord.customerMobile}</div>
                      {ord.deliveryAddress && (
                        <div className="text-gray-500 text-[11px] mt-1 break-words leading-snug">
                          {ord.deliveryAddress}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-4 min-w-0">
                      <div className="flex flex-wrap gap-1">
                        {ord.items?.map((i, idx) => (
                          <span
                            key={i.id || idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[11px] font-medium break-words max-w-full"
                          >
                            <span className="break-words">{i.foodName}</span>
                            <span className="font-bold text-gray-900 shrink-0">× {i.quantity}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-4 px-4 font-black text-brand-600 whitespace-nowrap">
                      ₹{Number(ord.totalAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-4 px-4">
                      <OrderStatusBadge status={ord.orderStatus} />
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          onClick={() => setActiveOrderModal(ord)}
                          className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 shrink-0"
                          title="View Full Order Details"
                        >
                          <FiEye />
                        </button>

                        {/* Quick Status Action Buttons */}
                        {ord.orderStatus === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(ord.id, 'ACCEPTED')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                            >
                              Accept Order
                            </button>
                            <button
                              onClick={() => setRejectModalTarget({ orderId: ord.id, orderNumber: ord.orderNumber })}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {['ACCEPTED', 'WAITING_FOR_DELIVERY_BOY'].includes(ord.orderStatus) && (
                          <button
                            onClick={() => openAssignToAcceptModal(ord)}
                            className="px-2.5 py-1 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                          >
                            Assign Delivery Boy
                          </button>
                        )}

                        {ord.orderStatus === 'DELIVERY_BOY_ASSIGNED' && (
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'PREPARING')}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                          >
                            Mark Preparing
                          </button>
                        )}

                        {ord.orderStatus === 'PREPARING' && (
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'READY')}
                            className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                          >
                            Mark Ready
                          </button>
                        )}

                        {ord.orderStatus === 'READY' && (
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'OUT_FOR_DELIVERY')}
                            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                          >
                            Out for Delivery
                          </button>
                        )}

                        {ord.orderStatus === 'OUT_FOR_DELIVERY' && (
                          <button
                            onClick={() => handleUpdateStatus(ord.id, 'COMPLETED')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] transition whitespace-nowrap"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {activeOrderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-gray-900 text-lg">Order #{activeOrderModal.orderNumber}</h3>
                <span className="text-xs text-gray-500">
                  {new Date(activeOrderModal.createdAt).toLocaleString()}
                </span>
              </div>
              <OrderStatusBadge status={activeOrderModal.orderStatus} />
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl space-y-1">
                <span className="font-bold text-gray-700 uppercase tracking-wider text-[10px]">Customer:</span>
                <p className="font-bold text-gray-900">{activeOrderModal.customerName} ({activeOrderModal.customerMobile})</p>
                <p className="text-gray-600">{activeOrderModal.deliveryAddress}</p>
              </div>

              <div className="divide-y divide-gray-100 pt-2">
                {activeOrderModal.items?.map((item) => (
                  <div key={item.id} className="py-2 flex justify-between">
                    <span>{item.foodName} × {item.quantity}</span>
                    <span className="font-bold text-gray-900">₹{Number(item.subtotal).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-between text-sm font-black pt-3 border-t border-gray-200">
                <span>Total Amount (COD):</span>
                <span className="text-brand-600">₹{Number(activeOrderModal.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            <button
              onClick={() => setActiveOrderModal(null)}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Assign Delivery Boy to Accept Order Modal */}
      {assignModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-gray-900 text-base">
                  Assign Delivery Boy
                </h3>
                <span className="text-xs text-gray-500 font-mono">Order #{assignModalOrder.orderNumber}</span>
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
                        name="dashboardRider"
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
        isOpen={Boolean(rejectModalTarget)}
        orderNumber={rejectModalTarget?.orderNumber}
        actionType="REJECTED"
        loading={rejectModalLoading}
        onClose={() => setRejectModalTarget(null)}
        onConfirm={async (reason) => {
          if (!rejectModalTarget) return;
          setRejectModalLoading(true);
          try {
            await handleUpdateStatus(rejectModalTarget.orderId, 'REJECTED', reason);
            setRejectModalTarget(null);
          } finally {
            setRejectModalLoading(false);
          }
        }}
      />
    </div>
  );
};
