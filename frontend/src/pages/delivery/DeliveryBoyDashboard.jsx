import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { deliveryBoyApi } from '../../api/deliveryBoyApi';
import { deliveryApi } from '../../api/deliveryApi';
import { extractApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useWebSocket } from '../../hooks/useWebSocket';
import { OrderStatusBadge } from '../../components/OrderStatusBadge';
import { RouteMap } from '../../components/RouteMap';
import {
  FiTruck,
  FiLogOut,
  FiRefreshCw,
  FiPhone,
  FiMapPin,
  FiCheckCircle,
  FiPackage,
  FiNavigation,
  FiClock,
  FiXCircle,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';

export const DeliveryBoyDashboard = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('ACTIVE'); // ACTIVE | COMPLETED
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [routeCache, setRouteCache] = useState({});
  const [latestLocationAlert, setLatestLocationAlert] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const [profileRes, ordersRes] = await Promise.all([
        deliveryBoyApi.getProfile(),
        deliveryBoyApi.getMyAssignedOrders(true),
      ]);
      setProfile(profileRes.data);
      setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load assigned orders.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 15000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

  useWebSocket({
    topic: profile?.id ? `/topic/delivery-boy/${profile.id}/orders` : null,
    onMessage: (payload) => {
      if (payload?.deliveryAddress) {
        const label = payload.type === 'ORDER_CONFIRMED' ? 'Order Confirmed' : 'New Delivery Assigned';
        setLatestLocationAlert(payload);
        toast.success(`${label} #${payload.orderNumber}\n📍 ${payload.deliveryAddress}`, {
          duration: 6000,
        });
      } else {
        toast.success('New delivery update received!');
      }
      loadDashboard();
    },
  });

  useEffect(() => {
    let cancelled = false;
    const activeWithCoords = orders.filter(
      (o) =>
        ['ASSIGNED', 'ON_DELIVERY'].includes(o.assignmentStatus) &&
        Number.isFinite(o.latitude) &&
        Number.isFinite(o.longitude) &&
        Number.isFinite(o.restaurantLatitude) &&
        Number.isFinite(o.restaurantLongitude)
    );

    activeWithCoords.forEach(async (ord) => {
      const key = `${ord.restaurantLatitude},${ord.restaurantLongitude}->${ord.latitude},${ord.longitude}`;
      if (routeCache[ord.orderId]?.key === key) return;
      const details = await deliveryApi.fetchRouteDetails(
        ord.restaurantLatitude,
        ord.restaurantLongitude,
        ord.latitude,
        ord.longitude
      );
      if (!cancelled) {
        setRouteCache((prev) => ({
          ...prev,
          [ord.orderId]: { key, ...details },
        }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [orders, routeCache]);

  const handleAcceptAssignment = async (orderId) => {
    setUpdatingId(orderId);
    try {
      await deliveryBoyApi.acceptOrder(orderId);
      toast.success('Order accepted! Ready for pickup.');
      loadDashboard();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not accept order.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRejectAssignment = async (orderId) => {
    setUpdatingId(orderId);
    try {
      await deliveryBoyApi.rejectOrder(orderId, 'Declined by delivery partner');
      toast('Order declined and reassigned to another rider.', { icon: '🔄' });
      loadDashboard();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not reject order.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusUpdate = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    try {
      await deliveryBoyApi.updateOrderStatus(orderId, { status: newStatus });
      toast.success(`Order marked as ${newStatus.replace('_', ' ')}`);
      loadDashboard();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update order status.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleAvailability = async () => {
    if (!profile) return;
    const next = profile.availabilityStatus === 'OFFLINE' ? 'AVAILABLE' : 'OFFLINE';
    try {
      const res = await deliveryBoyApi.updateAvailability(next);
      setProfile(res.data);
      toast.success(`Availability updated to ${next}`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update availability.'));
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/delivery/login', { replace: true });
  };

  const activeOrders = orders.filter((o) =>
    ['PENDING_ACCEPTANCE', 'ASSIGNED', 'ON_DELIVERY'].includes(o.assignmentStatus)
  );
  const completedOrders = orders.filter(
    (o) => o.assignmentStatus === 'COMPLETED' && o.orderStatus === 'COMPLETED'
  );
  const cancelledOrders = orders.filter(
    (o) =>
      ['CANCELLED', 'REJECTED'].includes(o.assignmentStatus) ||
      ['CANCELLED', 'REJECTED'].includes(o.orderStatus)
  );
  const totalDeliveredCount = Math.max(
    profile?.completedDeliveriesCount ?? 0,
    completedOrders.length
  );
  const newOrdersCount = activeOrders.filter(
    (o) => !['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.orderStatus)
  ).length;
  const inTransitCount = activeOrders.filter((o) =>
    ['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(o.orderStatus)
  ).length;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todaysDeliveriesCount = completedOrders.filter(
    (o) => o.completedAt && new Date(o.completedAt) >= todayStart
  ).length;
  const shownOrders = tab === 'ACTIVE' ? activeOrders : completedOrders;

  return (
    <div className="min-h-screen bg-gray-950 text-white pb-10">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-gray-900/95 backdrop-blur border-b border-gray-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-xl shrink-0">
              <FiTruck />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base truncate">
                {profile?.name || 'Delivery Partner'}
              </h1>
              <p className="text-[11px] text-gray-400">Chourasiya Chinese • Delivery Dashboard</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={loadDashboard}
              className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300"
              title="Refresh"
            >
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold transition"
            >
              <FiLogOut />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {/* Status Summary Bar */}
        {profile && (
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <span className="text-gray-400 uppercase tracking-wider font-bold text-[10px] block">
                Your Status
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full font-extrabold text-xs ${
                    profile.availabilityStatus === 'AVAILABLE'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : profile.availabilityStatus === 'OFFLINE'
                      ? 'bg-gray-700 text-gray-300'
                      : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                  }`}
                >
                  {profile.availabilityStatus.replace('_', ' ')}
                </span>
                <span className="text-gray-400">
                  • WhatsApp: <strong className="text-white">{profile.whatsappNumber}</strong>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-center px-3">
                <span className="block text-[10px] text-gray-400 font-bold uppercase">Active</span>
                <span className="text-xl font-black text-blue-400">{activeOrders.length}</span>
              </div>
              <div className="text-center px-3 border-l border-gray-800">
                <span className="block text-[10px] text-gray-400 font-bold uppercase">Delivered</span>
                <span className="text-xl font-black text-emerald-400">{totalDeliveredCount}</span>
              </div>
              {['AVAILABLE', 'OFFLINE'].includes(profile.availabilityStatus) && (
                <button
                  onClick={handleToggleAvailability}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    profile.availabilityStatus === 'OFFLINE'
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700'
                  }`}
                >
                  {profile.availabilityStatus === 'OFFLINE' ? 'Go Online' : 'Go Offline'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Delivery Statistics Summary Cards */}
        {profile && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="col-span-2 sm:col-span-1 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-emerald-300 font-bold uppercase tracking-wider">
                  Total Delivered Orders
                </span>
                <FiCheckCircle className="text-emerald-400 text-base shrink-0" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-emerald-400">{totalDeliveredCount}</span>
                <span className="block text-[11px] text-emerald-200/70 mt-0.5">
                  Completed parcels
                </span>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Total Assigned
                </span>
                <FiPackage className="text-gray-400 text-base shrink-0" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-white">{orders.length}</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  All assigned orders
                </span>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Pending Deliveries
                </span>
                <FiClock className="text-blue-400 text-base shrink-0" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-blue-400">{activeOrders.length}</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  {newOrdersCount} new • {inTransitCount} in transit
                </span>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Today&apos;s Deliveries
                </span>
                <FiTruck className="text-purple-400 text-base shrink-0" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-purple-400">{todaysDeliveriesCount}</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  Delivered today
                </span>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  Cancelled / Failed
                </span>
                <FiXCircle className="text-rose-400 text-base shrink-0" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-rose-400">{cancelledOrders.length}</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  Cancelled or declined
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Live Location & Address Alert Banner */}
        {latestLocationAlert && (
          <div className="bg-emerald-950/70 border border-emerald-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-extrabold uppercase text-[10px]">
                  {latestLocationAlert.type === 'ORDER_CONFIRMED' ? 'Order Confirmed' : 'New Assignment'}
                </span>
                <span className="font-mono font-bold text-white">#{latestLocationAlert.orderNumber}</span>
              </div>
              <p className="text-emerald-100 font-semibold">
                📍 {latestLocationAlert.deliveryAddress}
              </p>
              {latestLocationAlert.deliveryInstructions && (
                <p className="text-amber-300 text-[11px]">
                  Note: {latestLocationAlert.deliveryInstructions}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {latestLocationAlert.googleMapsUrl && (
                <a
                  href={latestLocationAlert.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold"
                >
                  <FiNavigation /> Navigate
                </a>
              )}
              <button
                type="button"
                onClick={() => setLatestLocationAlert(null)}
                className="px-2.5 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setTab('ACTIVE')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'ACTIVE'
                ? 'bg-brand-600 text-white'
                : 'bg-gray-900 text-gray-400 border border-gray-800 hover:text-white'
            }`}
          >
            Assigned Orders ({activeOrders.length})
          </button>
          <button
            onClick={() => setTab('COMPLETED')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'COMPLETED'
                ? 'bg-emerald-600 text-white'
                : 'bg-gray-900 text-gray-400 border border-gray-800 hover:text-white'
            }`}
          >
            Completed ({completedOrders.length})
          </button>
        </div>

        {/* Orders List */}
        {loading && orders.length === 0 ? (
          <div className="p-12 bg-gray-900 border border-gray-800 rounded-3xl text-center text-gray-400 text-sm">
            Loading assigned orders...
          </div>
        ) : shownOrders.length === 0 ? (
          <div className="p-12 bg-gray-900 border border-gray-800 rounded-3xl text-center space-y-2">
            <FiPackage className="text-4xl text-gray-600 mx-auto" />
            <p className="font-bold text-gray-300">
              {tab === 'ACTIVE' ? 'No active orders assigned right now' : 'No completed deliveries yet'}
            </p>
            <p className="text-xs text-gray-500">
              New orders assigned by Chourasiya Chinese will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {shownOrders.map((ord) => {
              const customerWa = String(ord.customerMobile || '').replace(/\D/g, '');
              const customerWaFormatted = customerWa.length === 10 ? `91${customerWa}` : customerWa;
              const isPendingAcceptance = ord.assignmentStatus === 'PENDING_ACCEPTANCE';
              const isActive = ['PENDING_ACCEPTANCE', 'ASSIGNED', 'ON_DELIVERY'].includes(ord.assignmentStatus);

              return (
                <div
                  key={ord.orderId}
                  className="bg-gray-900 border border-gray-800 rounded-3xl p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-800">
                    <div>
                      <span className="font-mono font-black text-brand-400 text-sm block">
                        Order #{ord.orderNumber}
                      </span>
                      <span className="text-[11px] text-gray-400 block">
                        Ordered: {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : 'Recent'} • Assigned:{' '}
                        {ord.assignedAt ? new Date(ord.assignedAt).toLocaleString() : 'Recent'}
                      </span>
                    </div>
                    <OrderStatusBadge status={ord.orderStatus} />
                  </div>

                  {/* Customer Info */}
                  <div className="bg-gray-800/70 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block">
                          Customer
                        </span>
                        <span className="font-extrabold text-white text-sm">{ord.customerName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:${ord.customerMobile}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold"
                        >
                          <FiPhone /> {ord.customerMobile}
                        </a>
                        {customerWaFormatted && (
                          <a
                            href={`https://wa.me/${customerWaFormatted}?text=${encodeURIComponent(
                              `Hello ${ord.customerName}, I am your delivery partner from Chourasiya Chinese for Order #${ord.orderNumber}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                          >
                            <FaWhatsapp /> WhatsApp
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      {ord.restaurantAddress && (
                        <p className="text-gray-400 text-[11px] flex items-start gap-1.5">
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold shrink-0 mt-0.5">
                            A
                          </span>
                          <span>
                            <strong className="text-gray-300">Pickup:</strong> {ord.restaurantAddress}
                          </span>
                        </p>
                      )}
                      <p className="text-white font-semibold leading-relaxed flex items-start gap-1.5">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold shrink-0 mt-0.5">
                          B
                        </span>
                        <span>
                          <strong className="text-emerald-300">Deliver to:</strong> {ord.deliveryAddress}
                        </span>
                      </p>
                      {(ord.houseFlatNumber || ord.areaLandmark || ord.city || ord.pinCode) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-5 pt-1 text-[11px] text-gray-300">
                          {ord.houseFlatNumber && (
                            <span>
                              <strong className="text-gray-400">House / Flat:</strong> {ord.houseFlatNumber}
                            </span>
                          )}
                          {ord.areaLandmark && (
                            <span>
                              <strong className="text-gray-400">Landmark:</strong> {ord.areaLandmark}
                            </span>
                          )}
                          {(ord.city || ord.pinCode) && (
                            <span>
                              <strong className="text-gray-400">City &amp; PIN:</strong>{' '}
                              {[ord.city, ord.pinCode].filter(Boolean).join(' - ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {ord.latitude != null && ord.longitude != null && (
                      <div className="space-y-2.5 pt-1">
                        {ord.restaurantLatitude != null && ord.restaurantLongitude != null && (
                          <RouteMap
                            originLat={ord.restaurantLatitude}
                            originLng={ord.restaurantLongitude}
                            originAddress={ord.restaurantAddress || 'Chourasiya Chinese'}
                            originLabel="Pickup (Restaurant)"
                            destinationLat={ord.latitude}
                            destinationLng={ord.longitude}
                            destinationAddress={ord.deliveryAddress}
                            destinationLabel="Customer Delivery Location"
                            distanceKm={ord.distanceKm}
                            durationText={routeCache[ord.orderId]?.durationText}
                            routeCoordinates={routeCache[ord.orderId]?.routeCoordinates}
                          />
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-gray-400 font-mono">
                            Coords: {Number(ord.latitude).toFixed(5)}, {Number(ord.longitude).toFixed(5)}
                            {ord.distanceKm != null ? ` • ${Number(ord.distanceKm).toFixed(2)} km` : ''}
                          </span>
                          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${ord.latitude},${ord.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs"
                            >
                              <FiNavigation /> Navigate to Customer
                            </a>
                            <a
                              href={`https://www.google.com/maps?q=${ord.latitude},${ord.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 font-bold text-xs"
                            >
                              <FiMapPin /> Open Pin
                            </a>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="pt-1 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                      <span className="font-bold uppercase tracking-wider text-[10px] block text-amber-400">
                        Delivery Instructions
                      </span>
                      <span>{ord.deliveryInstructions || 'No special delivery instructions'}</span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="space-y-1 text-xs">
                    {ord.items?.map((item) => (
                      <div key={item.id} className="flex justify-between text-gray-300">
                        <span>{item.foodName} × {item.quantity}</span>
                        <span className="font-bold text-white">₹{Number(item.subtotal).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-2 border-t border-gray-800 font-black text-sm">
                      <span>Collect Cash ({ord.paymentMode})</span>
                      <span className="text-brand-400">₹{Number(ord.totalAmount).toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Delivery Status Actions */}
                  {isPendingAcceptance ? (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-800">
                      <button
                        disabled={updatingId === ord.orderId}
                        onClick={() => handleAcceptAssignment(ord.orderId)}
                        className="flex-1 min-w-[140px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition disabled:opacity-50"
                      >
                        ✓ Accept Delivery
                      </button>
                      <button
                        disabled={updatingId === ord.orderId}
                        onClick={() => handleRejectAssignment(ord.orderId)}
                        className="flex-1 min-w-[140px] py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs transition disabled:opacity-50"
                      >
                        ✕ Reject
                      </button>
                    </div>
                  ) : isActive && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-800">
                      {!['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(ord.orderStatus) && (
                        <button
                          disabled={updatingId === ord.orderId}
                          onClick={() => handleStatusUpdate(ord.orderId, 'PICKED_UP')}
                          className="flex-1 min-w-[140px] py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs transition disabled:opacity-50"
                        >
                          📦 Mark Picked Up
                        </button>
                      )}
                      {ord.orderStatus !== 'OUT_FOR_DELIVERY' && (
                        <button
                          disabled={updatingId === ord.orderId}
                          onClick={() => handleStatusUpdate(ord.orderId, 'OUT_FOR_DELIVERY')}
                          className="flex-1 min-w-[150px] py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs transition disabled:opacity-50"
                        >
                          🛵 Mark Out for Delivery
                        </button>
                      )}
                      <button
                        disabled={updatingId === ord.orderId}
                        onClick={() => handleStatusUpdate(ord.orderId, 'COMPLETED')}
                        className="flex-1 min-w-[150px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <FiCheckCircle />
                        <span>Mark Delivered</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
