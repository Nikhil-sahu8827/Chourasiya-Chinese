import React, { useState, useEffect, useCallback } from 'react';
import { offerApi } from '../../api/offerApi';
import { extractApiErrorMessage } from '../../api/axiosClient';
import {
  FiTag,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiToggleLeft,
  FiToggleRight,
  FiTruck,
  FiClock,
  FiCheckCircle,
  FiX,
  FiPercent,
  FiRefreshCw,
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const OFFER_CATEGORIES = [
  { value: 'PROMOTIONAL', label: 'Promotional' },
  { value: 'FESTIVAL', label: 'Festival Offer' },
  { value: 'WEEKEND', label: 'Weekend Offer' },
  { value: 'SPECIAL_DAY', label: 'Special Day' },
  { value: 'LIMITED_TIME', label: 'Limited Time' },
  { value: 'AUTOMATIC_THRESHOLD', label: 'Order Threshold (Auto)' },
];

const PERCENTAGE_OPTIONS = [10, 15, 20, 25, 30];

const toLocalDatetimeInput = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIsoOrNull = (localValue) => {
  if (!localValue) return null;
  const d = new Date(localValue);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const EMPTY_FORM = {
  title: '',
  description: '',
  offerCategory: 'PROMOTIONAL',
  discountType: 'PERCENTAGE',
  discountValue: '20',
  minOrderAmount: '0',
  maxDiscountAmount: '',
  freeDelivery: false,
  priority: '50',
  active: true,
  startDate: '',
  expiryDate: '',
};

export const AdminOffers = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [baseDeliveryCharge, setBaseDeliveryCharge] = useState('30');
  const [savingDeliveryCharge, setSavingDeliveryCharge] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [offersRes, activeRes] = await Promise.all([
        offerApi.getAdminOffers(),
        offerApi.getActiveOffers(),
      ]);
      setOffers(Array.isArray(offersRes.data) ? offersRes.data : []);
      if (activeRes.data?.baseDeliveryCharge != null) {
        setBaseDeliveryCharge(String(activeRes.data.baseDeliveryCharge));
      }
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to load offers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveDeliveryCharge = async (e) => {
    e.preventDefault();
    const numeric = Number(baseDeliveryCharge);
    if (Number.isNaN(numeric) || numeric < 0) {
      toast.error('Please enter a valid non-negative delivery charge.');
      return;
    }
    setSavingDeliveryCharge(true);
    try {
      const res = await offerApi.updateDeliveryCharge(numeric);
      setBaseDeliveryCharge(String(res.data?.deliveryCharge ?? numeric));
      toast.success('Standard delivery charge updated!');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not update delivery charge.'));
    } finally {
      setSavingDeliveryCharge(false);
    }
  };

  const openCreateModal = (presetPct = null) => {
    setEditingOffer(null);
    if (presetPct) {
      setForm({
        ...EMPTY_FORM,
        title: `Special Offer – Get ${presetPct}% OFF!`,
        description: `Enjoy ${presetPct}% instant discount on your order.`,
        offerCategory: 'PROMOTIONAL',
        discountType: 'PERCENTAGE',
        discountValue: String(presetPct),
        priority: '60',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setModalOpen(true);
  };

  const openEditModal = (offer) => {
    setEditingOffer(offer);
    setForm({
      title: offer.title || '',
      description: offer.description || '',
      offerCategory: offer.offerCategory || 'PROMOTIONAL',
      discountType: offer.discountType || 'PERCENTAGE',
      discountValue: String(offer.discountValue ?? 0),
      minOrderAmount: String(offer.minOrderAmount ?? 0),
      maxDiscountAmount: offer.maxDiscountAmount != null ? String(offer.maxDiscountAmount) : '',
      freeDelivery: Boolean(offer.freeDelivery),
      priority: String(offer.priority ?? 50),
      active: Boolean(offer.active),
      startDate: toLocalDatetimeInput(offer.startDate),
      expiryDate: toLocalDatetimeInput(offer.expiryDate),
    });
    setModalOpen(true);
  };

  const handleSubmitOffer = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Offer title is required.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      offerCategory: form.offerCategory,
      discountType: form.discountType,
      discountValue: form.discountType === 'NONE' ? 0 : Number(form.discountValue || 0),
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxDiscountAmount:
        form.discountType === 'PERCENTAGE' && form.maxDiscountAmount !== ''
          ? Number(form.maxDiscountAmount)
          : null,
      freeDelivery: Boolean(form.freeDelivery),
      priority: Number(form.priority || 0),
      active: Boolean(form.active),
      startDate: toIsoOrNull(form.startDate),
      expiryDate: toIsoOrNull(form.expiryDate),
    };

    setSaving(true);
    try {
      if (editingOffer) {
        await offerApi.updateOffer(editingOffer.id, payload);
        toast.success('Offer updated successfully!');
      } else {
        await offerApi.createOffer(payload);
        toast.success('Offer created successfully!');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to save offer.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (offer) => {
    try {
      const res = await offerApi.toggleOffer(offer.id, !offer.active);
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.data : o)));
      toast.success(res.data.active ? 'Offer activated!' : 'Offer deactivated!');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not toggle offer status.'));
    }
  };

  const handleDelete = async (offer) => {
    if (!window.confirm(`Delete offer "${offer.title}"?`)) return;
    try {
      await offerApi.deleteOffer(offer.id);
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      toast.success('Offer deleted.');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Could not delete offer.'));
    }
  };

  const getOfferStatusBadge = (offer) => {
    const now = Date.now();
    const startMs = offer.startDate ? new Date(offer.startDate).getTime() : null;
    const expiryMs = offer.expiryDate ? new Date(offer.expiryDate).getTime() : null;

    if (!offer.active) {
      return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-600">Inactive</span>;
    }
    if (expiryMs && now > expiryMs) {
      return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">Expired</span>;
    }
    if (startMs && now < startMs) {
      return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">Scheduled</span>;
    }
    return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">Active Now</span>;
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 flex items-center gap-2.5">
            <FiTag className="text-brand-600" />
            <span>Offers, Discounts & Free Delivery</span>
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Create automatic order-based tiers, percentage promos, festival/weekend offers, and control priority.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="px-3 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => openCreateModal()}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition"
          >
            <FiPlus />
            <span>Create New Offer</span>
          </button>
        </div>
      </div>

      {/* Standard Delivery Charge & Quick Percentage Promos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleSaveDeliveryCharge}
          className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="flex-1 space-y-1">
            <label className="text-xs font-extrabold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
              <FiTruck className="text-brand-600" />
              <span>Standard Delivery Charge (₹)</span>
            </label>
            <p className="text-[11px] text-gray-500">
              Applied when no Free Delivery offer is unlocked. Automatically waived when Free Delivery applies.
            </p>
            <input
              type="number"
              min="0"
              step="1"
              value={baseDeliveryCharge}
              onChange={(e) => setBaseDeliveryCharge(e.target.value)}
              className="w-full sm:w-44 mt-1 px-3 py-2 rounded-xl border border-gray-200 text-sm font-bold focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingDeliveryCharge}
            className="px-4 py-2.5 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shrink-0 transition"
          >
            {savingDeliveryCharge ? 'Saving...' : 'Save Fee'}
          </button>
        </form>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-2.5">
          <span className="text-xs font-extrabold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
            <FiPercent className="text-brand-600" />
            <span>Quick Launch Percentage Offer</span>
          </span>
          <p className="text-[11px] text-gray-500">
            Click a percentage preset to pre-fill a promotional offer and customize validity or caps.
          </p>
          <div className="flex flex-wrap gap-2">
            {PERCENTAGE_OPTIONS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => openCreateModal(pct)}
                className="px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 text-xs font-extrabold transition"
              >
                + {pct}% OFF
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Priority Rule Info */}
      <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
        <FiCheckCircle className="text-amber-600 text-base shrink-0 mt-0.5" />
        <div>
          <strong>Single Best Offer Rule:</strong> Only one eligible offer is applied per order (never combined). Offers are evaluated by <strong>highest Priority first</strong>, and ties are broken by <strong>highest customer savings</strong>.
        </div>
      </div>

      {/* Offers List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white rounded-2xl p-5 border border-gray-100 animate-pulse space-y-3">
              <div className="h-4 bg-gray-200 rounded w-2/3"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              <div className="h-8 bg-gray-100 rounded"></div>
            </div>
          ))}
        </div>
      ) : offers.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-gray-100 space-y-3">
          <span className="text-4xl block">🏷️</span>
          <h3 className="text-base font-bold text-gray-900">No offers configured yet</h3>
          <p className="text-xs text-gray-500">Create your first discount or free delivery offer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {offers.map((offer) => (
            <div
              key={offer.id}
              className={`bg-white rounded-2xl p-5 border shadow-sm flex flex-col justify-between gap-4 transition ${
                offer.currentlyValid ? 'border-emerald-200' : 'border-gray-200 opacity-90'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getOfferStatusBadge(offer)}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                      {offer.offerCategory?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-gray-900 text-white shrink-0">
                    Priority: {offer.priority}
                  </span>
                </div>

                <h3 className="font-extrabold text-gray-900 text-base leading-snug">{offer.title}</h3>
                {offer.description && (
                  <p className="text-xs text-gray-500 leading-relaxed">{offer.description}</p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {offer.discountType === 'PERCENTAGE' && (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-extrabold">
                      {Number(offer.discountValue)}% OFF
                      {offer.maxDiscountAmount ? ` (Max ₹${Number(offer.maxDiscountAmount)})` : ''}
                    </span>
                  )}
                  {offer.discountType === 'FLAT' && (
                    <span className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-extrabold">
                      ₹{Number(offer.discountValue)} OFF
                    </span>
                  )}
                  {offer.freeDelivery && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-extrabold inline-flex items-center gap-1">
                      <FiTruck /> Free Delivery
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold">
                    Min: ₹{Number(offer.minOrderAmount)}
                  </span>
                </div>

                {(offer.startDate || offer.expiryDate) && (
                  <div className="text-[11px] text-gray-500 flex items-start gap-1.5 pt-1">
                    <FiClock className="shrink-0 mt-0.5 text-gray-400" />
                    <div>
                      {offer.startDate && <div>Starts: {new Date(offer.startDate).toLocaleString()}</div>}
                      {offer.expiryDate && <div>Expires: {new Date(offer.expiryDate).toLocaleString()}</div>}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleToggle(offer)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    offer.active
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {offer.active ? <FiToggleRight className="text-base" /> : <FiToggleLeft className="text-base" />}
                  <span>{offer.active ? 'Active' : 'Inactive'}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(offer)}
                    className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 transition"
                    title="Edit offer"
                  >
                    <FiEdit2 className="text-sm" />
                  </button>
                  <button
                    onClick={() => handleDelete(offer)}
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                    title="Delete offer"
                  >
                    <FiTrash2 className="text-sm" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-lg font-black text-gray-900">
                {editingOffer ? 'Edit Offer' : 'Create New Offer'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmitOffer} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 uppercase tracking-wider">Offer Title *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Diwali Special – Get 20% OFF!"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 uppercase tracking-wider">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short details shown to customers"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Offer Category</label>
                  <select
                    value={form.offerCategory}
                    onChange={(e) => setForm({ ...form, offerCategory: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-brand-500"
                  >
                    {OFFER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Discount Type</label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value,
                        discountValue:
                          e.target.value === 'PERCENTAGE' && !PERCENTAGE_OPTIONS.includes(Number(form.discountValue))
                            ? '20'
                            : e.target.value === 'NONE'
                            ? '0'
                            : form.discountValue,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-brand-500"
                  >
                    <option value="PERCENTAGE">Percentage OFF (%)</option>
                    <option value="FLAT">Flat Amount OFF (₹)</option>
                    <option value="NONE">No Discount (Free Delivery Only)</option>
                  </select>
                </div>
              </div>

              {form.discountType === 'PERCENTAGE' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 uppercase tracking-wider">Discount Percentage</label>
                    <select
                      value={form.discountValue}
                      onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-brand-500"
                    >
                      {PERCENTAGE_OPTIONS.map((pct) => (
                        <option key={pct} value={String(pct)}>
                          {pct}% OFF
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 uppercase tracking-wider">Max Discount Cap (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.maxDiscountAmount}
                      onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                      placeholder="Optional (e.g. 100)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                </div>
              )}

              {form.discountType === 'FLAT' && (
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Flat Discount Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Minimum Order Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Priority (Higher Wins)</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Start Date & Time</label>
                  <input
                    type="datetime-local"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-700 uppercase tracking-wider">Expiry Date & Time</label>
                  <input
                    type="datetime-local"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-gray-800">
                  <input
                    type="checkbox"
                    checked={form.freeDelivery}
                    onChange={(e) => setForm({ ...form, freeDelivery: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span>Enable Free Delivery</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-gray-800">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="w-4 h-4 accent-brand-600 rounded"
                  />
                  <span>Active Immediately</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-extrabold"
                >
                  {saving ? 'Saving...' : editingOffer ? 'Update Offer' : 'Create Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
