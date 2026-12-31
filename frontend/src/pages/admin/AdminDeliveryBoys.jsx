import React, { useState, useEffect, useCallback } from 'react';
import { deliveryBoyApi } from '../../api/deliveryBoyApi';
import { extractApiErrorMessage } from '../../api/axiosClient';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiRefreshCw,
  FiCheckCircle,
  FiXCircle,
  FiPhone,
  FiUser,
  FiTruck,
  FiEye,
  FiX,
  FiToggleLeft,
  FiToggleRight,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';

const AVAILABILITY_OPTIONS = ['AVAILABLE', 'ASSIGNED', 'ON_DELIVERY', 'OFFLINE'];

const AVAILABILITY_BADGES = {
  AVAILABLE: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  ASSIGNED: 'bg-blue-100 text-blue-800 border-blue-300',
  ON_DELIVERY: 'bg-purple-100 text-purple-800 border-purple-300',
  OFFLINE: 'bg-gray-100 text-gray-600 border-gray-300',
};

const EMPTY_FORM = {
  name: '',
  mobileNumber: '',
  whatsappNumber: '',
  email: '',
  password: '',
  address: '',
  profileImageUrl: '',
  active: true,
  availabilityStatus: 'AVAILABLE',
};

export const AdminDeliveryBoys = () => {
  const [riders, setRiders] = useState([]);
  const [filterMode, setFilterMode] = useState('ALL'); // ALL | AVAILABLE
  const [loading, setLoading] = useState(true);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRider, setEditingRider] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [detailModal, setDetailModal] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchRiders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await deliveryBoyApi.getAll(filterMode === 'AVAILABLE');
      setRiders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load delivery boys.'));
    } finally {
      setLoading(false);
    }
  }, [filterMode]);

  useEffect(() => {
    fetchRiders();
  }, [fetchRiders]);

  const openAddModal = () => {
    setEditingRider(null);
    setFormData(EMPTY_FORM);
    setShowFormModal(true);
  };

  const openEditModal = (rider) => {
    setEditingRider(rider);
    setFormData({
      name: rider.name || '',
      mobileNumber: rider.mobileNumber || '',
      whatsappNumber: rider.whatsappNumber || '',
      email: rider.email || '',
      password: '',
      address: rider.address || '',
      profileImageUrl: rider.profileImageUrl || '',
      active: rider.active,
      availabilityStatus: rider.availabilityStatus || 'AVAILABLE',
    });
    setShowFormModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.mobileNumber.trim()) {
      toast.error('Full name and mobile number are required.');
      return;
    }
    if (!editingRider && (!formData.password || formData.password.length < 6)) {
      toast.error('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        mobileNumber: formData.mobileNumber.trim(),
        whatsappNumber: (formData.whatsappNumber || formData.mobileNumber).trim(),
        email: formData.email.trim() || null,
        address: formData.address.trim() || null,
        profileImageUrl: formData.profileImageUrl.trim() || null,
        active: Boolean(formData.active),
        availabilityStatus: formData.availabilityStatus,
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }

      if (editingRider) {
        await deliveryBoyApi.update(editingRider.id, payload);
        toast.success('Delivery boy updated successfully.');
      } else {
        await deliveryBoyApi.create(payload);
        toast.success('Delivery boy added successfully.');
      }
      setShowFormModal(false);
      fetchRiders();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save delivery boy.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (rider) => {
    try {
      await deliveryBoyApi.updateStatus(rider.id, { active: !rider.active });
      toast.success(
        !rider.active ? `${rider.name} activated.` : `${rider.name} deactivated.`
      );
      fetchRiders();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update status.'));
    }
  };

  const handleAvailabilityChange = async (rider, newStatus) => {
    try {
      await deliveryBoyApi.updateStatus(rider.id, { availabilityStatus: newStatus });
      toast.success(`${rider.name} marked as ${newStatus.replace('_', ' ')}.`);
      fetchRiders();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update availability.'));
    }
  };

  const handleDelete = async (rider) => {
    if (!window.confirm(`Delete delivery boy account for "${rider.name}"? This is only allowed when no active or historical deliveries exist.`)) {
      return;
    }
    try {
      await deliveryBoyApi.remove(rider.id);
      toast.success(`${rider.name} deleted.`);
      fetchRiders();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Cannot delete this delivery boy.'));
    }
  };

  const handleViewDetail = async (riderId) => {
    setDetailLoading(true);
    try {
      const res = await deliveryBoyApi.getById(riderId);
      setDetailModal(res.data);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load delivery boy details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const totalRiders = riders.length;
  const availableCount = riders.filter((r) => r.active && r.availabilityStatus === 'AVAILABLE').length;
  const busyCount = riders.filter((r) => r.active && ['ASSIGNED', 'ON_DELIVERY'].includes(r.availabilityStatus)).length;
  const totalCompleted = riders.reduce((sum, r) => sum + (r.completedDeliveriesCount || 0), 0);

  return (
    <div className="admin-container space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <FiTruck className="text-2xl text-brand-600 shrink-0" />
            <h1 className="main-heading">Delivery Boy Management</h1>
          </div>
          <p className="body-text !text-sm mt-1">
            Register riders, control availability, track assigned orders & completed deliveries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={openAddModal}
            className="flex items-center space-x-1.5 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md transition"
          >
            <FiPlus className="text-sm" />
            <span>Add Delivery Boy</span>
          </button>
          <button
            onClick={fetchRiders}
            className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition shadow-sm"
            title="Refresh delivery boys"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 bg-white rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-gray-500 block">Shown Riders</span>
          <div className="text-xl sm:text-2xl font-black text-gray-900 mt-1">{totalRiders}</div>
        </div>
        <div className="p-4 sm:p-5 bg-emerald-50 rounded-2xl sm:rounded-3xl border border-emerald-200 shadow-sm min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-emerald-700 block">Available Now</span>
          <div className="text-xl sm:text-2xl font-black text-emerald-800 mt-1">{availableCount}</div>
        </div>
        <div className="p-4 sm:p-5 bg-blue-50 rounded-2xl sm:rounded-3xl border border-blue-200 shadow-sm min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-blue-700 block">Assigned / On Delivery</span>
          <div className="text-xl sm:text-2xl font-black text-blue-800 mt-1">{busyCount}</div>
        </div>
        <div className="p-4 sm:p-5 bg-gray-900 text-white rounded-2xl sm:rounded-3xl shadow-sm min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-gray-300 block">Completed Deliveries</span>
          <div className="text-xl sm:text-2xl font-black text-white mt-1">{totalCompleted}</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilterMode('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            filterMode === 'ALL'
              ? 'bg-gray-900 text-white shadow'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          All Delivery Boys
        </button>
        <button
          onClick={() => setFilterMode('AVAILABLE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            filterMode === 'AVAILABLE'
              ? 'bg-emerald-600 text-white shadow'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          Currently Available
        </button>
      </div>

      {/* Riders Grid */}
      {loading && riders.length === 0 ? (
        <div className="p-12 bg-white rounded-3xl border border-gray-100 text-center text-gray-400">
          Loading delivery boys...
        </div>
      ) : riders.length === 0 ? (
        <div className="p-12 bg-white rounded-3xl border border-gray-100 text-center space-y-3">
          <FiTruck className="text-4xl text-gray-300 mx-auto" />
          <h3 className="font-bold text-gray-800">No delivery boys found</h3>
          <p className="text-xs text-gray-500">
            {filterMode === 'AVAILABLE'
              ? 'No delivery boys are currently marked available.'
              : 'Add your first delivery partner to enable automatic order assignment.'}
          </p>
          <button
            onClick={openAddModal}
            className="inline-flex items-center space-x-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl"
          >
            <FiPlus />
            <span>Add Delivery Boy</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {riders.map((rider) => (
            <div
              key={rider.id}
              className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 space-y-4 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center space-x-3 min-w-0">
                  {rider.profileImageUrl ? (
                    <img
                      src={rider.profileImageUrl}
                      alt={rider.name}
                      className="w-12 h-12 rounded-2xl object-cover border border-gray-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center text-xl font-black shrink-0 border border-brand-100">
                      {rider.name?.charAt(0)?.toUpperCase() || <FiUser />}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-gray-900 text-sm truncate">{rider.name}</h3>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border mt-1 ${
                        AVAILABILITY_BADGES[rider.availabilityStatus] || AVAILABILITY_BADGES.OFFLINE
                      }`}
                    >
                      {rider.availabilityStatus?.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleActive(rider)}
                  className={`flex items-center space-x-1 text-xs font-bold px-2 py-1 rounded-lg transition ${
                    rider.active
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                  title={rider.active ? 'Click to deactivate' : 'Click to activate'}
                >
                  {rider.active ? <FiToggleRight className="text-lg" /> : <FiToggleLeft className="text-lg" />}
                  <span>{rider.active ? 'Active' : 'Inactive'}</span>
                </button>
              </div>

              <div className="space-y-1.5 text-xs text-gray-600 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <FiPhone className="text-gray-400 shrink-0" /> {rider.mobileNumber}
                  </span>
                  <a
                    href={`https://wa.me/${rider.formattedWhatsappNumber || rider.whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline"
                  >
                    <FaWhatsapp className="shrink-0" /> {rider.whatsappNumber}
                  </a>
                </div>
                {rider.email && <p className="text-[11px] text-gray-500 truncate">{rider.email}</p>}
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 bg-blue-50/70 rounded-xl">
                  <span className="block text-[10px] font-bold text-blue-700 uppercase">Active Orders</span>
                  <span className="text-lg font-black text-blue-900">{rider.activeDeliveryCount}</span>
                </div>
                <div className="p-2.5 bg-emerald-50/70 rounded-xl">
                  <span className="block text-[10px] font-bold text-emerald-700 uppercase">Completed</span>
                  <span className="text-lg font-black text-emerald-900">{rider.completedDeliveriesCount}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <select
                  value={rider.availabilityStatus}
                  disabled={!rider.active}
                  onChange={(e) => handleAvailabilityChange(rider, e.target.value)}
                  className="min-w-0 flex-1 sm:flex-initial text-[11px] font-bold bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-gray-700 disabled:opacity-50"
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt.replace('_', ' ')}
                    </option>
                  ))}
                </select>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handleViewDetail(rider.id)}
                    className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs"
                    title="View assigned & completed orders"
                  >
                    <FiEye />
                  </button>
                  <button
                    onClick={() => openEditModal(rider)}
                    className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs"
                    title="Edit delivery boy"
                  >
                    <FiEdit2 />
                  </button>
                  <button
                    onClick={() => handleDelete(rider)}
                    className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs"
                    title="Delete delivery boy"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-extrabold text-gray-900 text-lg">
                {editingRider ? 'Update Delivery Boy' : 'Register New Delivery Boy'}
              </h3>
              <button
                onClick={() => setShowFormModal(false)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter delivery boy full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={formData.mobileNumber}
                    onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                    placeholder="10-digit mobile"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">WhatsApp Number (optional)</label>
                  <input
                    type="tel"
                    value={formData.whatsappNumber}
                    onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                    placeholder="Defaults to mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Delivery boy residential / area address"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="rider@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Password {editingRider ? '(leave blank to keep unchanged)' : '*'}
                </label>
                <input
                  type="password"
                  required={!editingRider}
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Profile Image URL (optional)</label>
                <input
                  type="url"
                  value={formData.profileImageUrl}
                  onChange={(e) => setFormData({ ...formData, profileImageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Availability Status</label>
                  <select
                    value={formData.availabilityStatus}
                    onChange={(e) => setFormData({ ...formData, availabilityStatus: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:outline-none"
                  >
                    {AVAILABILITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="flex items-center space-x-2 p-2.5 rounded-xl bg-gray-50 border border-gray-200 w-full cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.active}
                      onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                      className="rounded text-brand-600"
                    />
                    <span className="font-bold text-gray-800">Account Active</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingRider ? 'Save Changes' : 'Register Rider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal: Assigned & Completed Orders */}
      {(detailModal || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="font-extrabold text-gray-900 text-lg">
                {detailLoading ? 'Loading...' : `${detailModal.profile.name} — Delivery History`}
              </h3>
              <button
                onClick={() => setDetailModal(null)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            {!detailLoading && detailModal && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="font-extrabold text-blue-700 uppercase tracking-wider text-[11px] mb-2">
                    Active Assigned Orders ({detailModal.assignedOrders?.length || 0})
                  </h4>
                  {detailModal.assignedOrders?.length === 0 ? (
                    <p className="text-gray-400 italic">No active orders assigned.</p>
                  ) : (
                    <div className="space-y-2">
                      {detailModal.assignedOrders.map((ord) => (
                        <div key={ord.orderId} className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5">
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-gray-900">#{ord.orderNumber}</span>
                            <p className="text-gray-600 break-words">{ord.customerName} — {ord.deliveryAddress}</p>
                          </div>
                          <span className="font-bold text-blue-800 shrink-0">{ord.orderStatus.replace('_', ' ')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="font-extrabold text-emerald-700 uppercase tracking-wider text-[11px] mb-2">
                    Completed Deliveries ({detailModal.completedOrders?.length || 0})
                  </h4>
                  {detailModal.completedOrders?.length === 0 ? (
                    <p className="text-gray-400 italic">No completed deliveries yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {detailModal.completedOrders.map((ord) => (
                        <div key={ord.orderId} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5">
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-gray-900">#{ord.orderNumber}</span>
                            <p className="text-gray-600">{ord.customerName} • ₹{Number(ord.totalAmount).toFixed(2)}</p>
                          </div>
                          <span className="text-emerald-700 font-bold shrink-0">
                            {ord.completedAt ? new Date(ord.completedAt).toLocaleString() : 'Completed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
