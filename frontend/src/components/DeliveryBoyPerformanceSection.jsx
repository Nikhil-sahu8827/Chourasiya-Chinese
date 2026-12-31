import React, { useState, useEffect, useCallback } from 'react';
import { deliveryBoyApi } from '../api/deliveryBoyApi';
import { extractApiErrorMessage } from '../api/axiosClient';
import {
  FiTruck,
  FiCalendar,
  FiRefreshCw,
  FiEye,
  FiPhone,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiShoppingBag,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';

const DATE_RANGES = [
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: 'THIS_WEEK', label: 'This Week' },
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'CUSTOM', label: 'Custom Range' },
];

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (isoString) => {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const getStatusBadgeClass = (record) => {
  if (record.orderStatus === 'COMPLETED' && record.assignmentStatus === 'COMPLETED') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  }
  if (record.orderStatus === 'REJECTED' || record.orderStatus === 'CANCELLED') {
    return 'bg-rose-100 text-rose-700 border-rose-200';
  }
  if (record.orderStatus === 'OUT_FOR_DELIVERY' || record.assignmentStatus === 'ON_DELIVERY') {
    return 'bg-purple-100 text-purple-800 border-purple-200';
  }
  return 'bg-amber-100 text-amber-800 border-amber-200';
};

export const DeliveryBoyPerformanceSection = ({ refreshSignal = 0 }) => {
  const [range, setRange] = useState('TODAY');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [appliedCustom, setAppliedCustom] = useState({ startDate: '', endDate: '' });

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedBoyId, setSelectedBoyId] = useState(null);
  const [boyDetail, setBoyDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [recordFilter, setRecordFilter] = useState('ALL'); // ALL | DELIVERED | PENDING

  const buildQueryParams = useCallback(() => {
    if (range === 'CUSTOM') {
      if (!appliedCustom.startDate || !appliedCustom.endDate) return null;
      return {
        range: 'CUSTOM',
        startDate: appliedCustom.startDate,
        endDate: appliedCustom.endDate,
      };
    }
    return { range };
  }, [range, appliedCustom]);

  const fetchPerformance = useCallback(
    async (silent = false) => {
      const params = buildQueryParams();
      if (!params) return;
      try {
        if (!silent) setLoading(true);
        const res = await deliveryBoyApi.getPerformanceSummary(params);
        setSummary(res.data);
      } catch (err) {
        if (!silent) {
          toast.error(extractApiErrorMessage(err, 'Failed to load delivery boy performance.'));
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildQueryParams]
  );

  const fetchBoyRecords = useCallback(
    async (boyId, silent = false) => {
      if (!boyId) return;
      const params = buildQueryParams();
      if (!params) return;
      try {
        if (!silent) setDetailLoading(true);
        const res = await deliveryBoyApi.getDeliveryRecords(boyId, params);
        setBoyDetail(res.data);
      } catch (err) {
        if (!silent) {
          toast.error(extractApiErrorMessage(err, 'Failed to load delivery history.'));
        }
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [buildQueryParams]
  );

  useEffect(() => {
    fetchPerformance(false);
  }, [fetchPerformance]);

  // Auto-refresh when parent dashboard receives WebSocket order updates (e.g., Delivered)
  useEffect(() => {
    if (refreshSignal > 0) {
      fetchPerformance(true);
      if (selectedBoyId) {
        fetchBoyRecords(selectedBoyId, true);
      }
    }
  }, [refreshSignal, fetchPerformance, selectedBoyId, fetchBoyRecords]);

  const handleSelectRange = (nextRange) => {
    setRange(nextRange);
    if (nextRange === 'CUSTOM' && (!customStart || !customEnd)) {
      const todayIso = new Date().toISOString().slice(0, 10);
      setCustomStart(todayIso);
      setCustomEnd(todayIso);
      setAppliedCustom({ startDate: todayIso, endDate: todayIso });
    }
  };

  const handleApplyCustomRange = (e) => {
    e.preventDefault();
    if (!customStart || !customEnd) {
      toast.error('Please select both start and end dates.');
      return;
    }
    if (customEnd < customStart) {
      toast.error('End date cannot be earlier than start date.');
      return;
    }
    setAppliedCustom({ startDate: customStart, endDate: customEnd });
  };

  const handleOpenBoyHistory = (boyId) => {
    setSelectedBoyId(boyId);
    setRecordFilter('ALL');
    setBoyDetail(null);
    fetchBoyRecords(boyId, false);
  };

  const handleCloseModal = () => {
    setSelectedBoyId(null);
    setBoyDetail(null);
  };

  const rows = summary?.deliveryBoys || [];

  const filteredModalRecords = (boyDetail?.records || []).filter((rec) => {
    if (recordFilter === 'DELIVERED') {
      return rec.orderStatus === 'COMPLETED' && rec.assignmentStatus === 'COMPLETED';
    }
    if (recordFilter === 'PENDING') {
      return (
        rec.orderStatus !== 'COMPLETED' &&
        rec.orderStatus !== 'REJECTED' &&
        rec.orderStatus !== 'CANCELLED' &&
        ['PENDING_ACCEPTANCE', 'ASSIGNED', 'ON_DELIVERY'].includes(rec.assignmentStatus)
      );
    }
    return true;
  });

  return (
    <div className="w-full max-w-full bg-white rounded-2xl sm:rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header & Date Filters */}
      <div className="p-4 sm:p-6 border-b border-gray-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <span className="p-2.5 rounded-xl bg-brand-50 text-brand-600 shrink-0">
              <FiTruck className="text-lg" />
            </span>
            <div className="min-w-0">
              <h3 className="font-extrabold text-gray-900 text-base sm:text-lg break-words">
                Delivery Boy Performance & Delivery Records
              </h3>
              <p className="text-xs text-gray-500">
                Delivered order counts & revenue calculated from successfully delivered orders only
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchPerformance(false)}
            className="self-start sm:self-auto px-3 py-2 bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 transition shadow-sm text-xs font-bold flex items-center space-x-1.5"
          >
            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center space-x-1 text-xs font-bold text-gray-500 mr-1">
            <FiCalendar />
            <span>Period:</span>
          </span>
          {DATE_RANGES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectRange(item.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                range === item.key
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom Date Range Picker */}
        {range === 'CUSTOM' && (
          <form
            onSubmit={handleApplyCustomRange}
            className="flex flex-col sm:flex-row sm:items-end gap-3 p-3 bg-gray-50 rounded-2xl border border-gray-200"
          >
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-bold text-gray-600 mb-1">Start Date</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-800"
                required
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-bold text-gray-600 mb-1">End Date</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-800"
                required
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition shrink-0"
            >
              Apply Range
            </button>
          </form>
        )}

        {/* Overall Totals Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <div className="flex items-center justify-between text-emerald-700 text-[11px] font-bold">
              <span>Overall Delivered Value</span>
              <FiDollarSign className="text-sm" />
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-800 mt-1 break-words">
              {formatCurrency(summary?.overallDeliveredAmount)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-brand-50/70 border border-brand-100">
            <div className="flex items-center justify-between text-brand-700 text-[11px] font-bold">
              <span>Total Delivered Orders</span>
              <FiCheckCircle className="text-sm" />
            </div>
            <div className="text-lg sm:text-xl font-black text-brand-900 mt-1">
              {summary?.overallDeliveredOrders ?? 0}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80">
            <div className="flex items-center justify-between text-gray-600 text-[11px] font-bold">
              <span>Total Orders Assigned</span>
              <FiShoppingBag className="text-sm" />
            </div>
            <div className="text-lg sm:text-xl font-black text-gray-900 mt-1">
              {summary?.overallAssignedOrders ?? 0}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
            <div className="flex items-center justify-between text-amber-700 text-[11px] font-bold">
              <span>Total Pending Orders</span>
              <FiClock className="text-sm" />
            </div>
            <div className="text-lg sm:text-xl font-black text-amber-900 mt-1">
              {summary?.overallPendingOrders ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* Delivery Boy Records List */}
      {loading && !summary ? (
        <div className="p-10 text-center text-xs text-gray-400 font-semibold">
          Loading delivery boy performance records...
        </div>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center text-xs text-gray-400 font-semibold">
          No delivery boys found. Add delivery boys in the Delivery Boys section to track performance.
        </div>
      ) : (
        <>
          {/* Desktop / Tablet Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-extrabold uppercase tracking-wider text-gray-500">
                  <th className="py-3.5 px-5">Delivery Boy</th>
                  <th className="py-3.5 px-4">Mobile Number</th>
                  <th className="py-3.5 px-4 text-right">Assigned</th>
                  <th className="py-3.5 px-4 text-right">Delivered</th>
                  <th className="py-3.5 px-4 text-right">Pending</th>
                  <th className="py-3.5 px-4 text-right">Delivered Value (₹)</th>
                  <th className="py-3.5 px-5 text-right">Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {rows.map((boy) => (
                  <tr
                    key={boy.deliveryBoyId}
                    onClick={() => handleOpenBoyHistory(boy.deliveryBoyId)}
                    className="hover:bg-brand-50/30 transition cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center space-x-2.5">
                        <span className="font-extrabold text-gray-900 text-sm">{boy.name}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            boy.active
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {boy.active ? boy.availabilityStatus?.replace('_', ' ') : 'INACTIVE'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-gray-600">{boy.mobileNumber}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-gray-800">
                      {boy.totalAssignedOrders}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-emerald-700">
                      {boy.deliveredOrders}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-amber-700">
                      {boy.pendingOrders}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-gray-900">
                      {formatCurrency(boy.totalDeliveredAmount)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenBoyHistory(boy.deliveryBoyId);
                        }}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-[11px] transition"
                      >
                        <FiEye />
                        <span>View History</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 border-t-2 border-gray-200 text-xs font-black text-gray-900">
                  <td className="py-3.5 px-5" colSpan={2}>
                    Overall Total ({rows.length} Delivery {rows.length === 1 ? 'Boy' : 'Boys'})
                  </td>
                  <td className="py-3.5 px-4 text-right">{summary?.overallAssignedOrders ?? 0}</td>
                  <td className="py-3.5 px-4 text-right text-emerald-700">
                    {summary?.overallDeliveredOrders ?? 0}
                  </td>
                  <td className="py-3.5 px-4 text-right text-amber-700">
                    {summary?.overallPendingOrders ?? 0}
                  </td>
                  <td className="py-3.5 px-4 text-right text-emerald-700 text-sm">
                    {formatCurrency(summary?.overallDeliveredAmount)}
                  </td>
                  <td className="py-3.5 px-5" />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-gray-100">
            {rows.map((boy) => (
              <div key={boy.deliveryBoyId} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-gray-900 text-sm break-words">{boy.name}</div>
                    <div className="flex items-center space-x-1 text-xs text-gray-500 mt-0.5">
                      <FiPhone className="text-[11px]" />
                      <span>{boy.mobileNumber}</span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      boy.active
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {boy.active ? boy.availabilityStatus?.replace('_', ' ') : 'INACTIVE'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 rounded-xl p-3">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">Assigned</span>
                    <span className="font-extrabold text-gray-900">{boy.totalAssignedOrders}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">Delivered</span>
                    <span className="font-extrabold text-emerald-700">{boy.deliveredOrders}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">Pending</span>
                    <span className="font-extrabold text-amber-700">{boy.pendingOrders}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase block">Delivered Value</span>
                    <span className="font-black text-gray-900">{formatCurrency(boy.totalDeliveredAmount)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenBoyHistory(boy.deliveryBoyId)}
                  className="w-full py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs flex items-center justify-center space-x-1.5 transition"
                >
                  <FiEye />
                  <span>View Delivery History</span>
                </button>
              </div>
            ))}

            {/* Mobile Overall Total Footer */}
            <div className="p-4 bg-emerald-50/70 border-t border-emerald-200 flex items-center justify-between text-xs">
              <div>
                <div className="font-black text-gray-900">Overall Total</div>
                <div className="text-[11px] font-bold text-emerald-700">
                  {summary?.overallDeliveredOrders ?? 0} Delivered Orders
                </div>
              </div>
              <div className="text-right font-black text-emerald-800 text-base">
                {formatCurrency(summary?.overallDeliveredAmount)}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Selected Delivery Boy Complete Delivery History Modal */}
      {selectedBoyId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-gray-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-extrabold text-gray-900 text-base sm:text-lg break-words">
                  {boyDetail?.summary?.name || 'Delivery Boy'} — Delivery History
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {boyDetail?.summary?.mobileNumber || ''}
                  {boyDetail?.startDate && boyDetail?.endDate
                    ? ` • ${boyDetail.startDate} to ${boyDetail.endDate}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition shrink-0"
                aria-label="Close delivery history"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {detailLoading && !boyDetail ? (
                <div className="py-12 text-center text-xs text-gray-400 font-semibold">
                  Loading delivery records...
                </div>
              ) : (
                <>
                  {/* Boy Summary Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100">
                      <span className="text-[10px] font-bold uppercase text-gray-500 block">Assigned</span>
                      <span className="text-lg font-black text-gray-900">
                        {boyDetail?.summary?.totalAssignedOrders ?? 0}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 block">Delivered</span>
                      <span className="text-lg font-black text-emerald-800">
                        {boyDetail?.summary?.deliveredOrders ?? 0}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
                      <span className="text-[10px] font-bold uppercase text-amber-700 block">Pending</span>
                      <span className="text-lg font-black text-amber-800">
                        {boyDetail?.summary?.pendingOrders ?? 0}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-brand-50 border border-brand-100">
                      <span className="text-[10px] font-bold uppercase text-brand-700 block">Delivered Value</span>
                      <span className="text-lg font-black text-brand-800">
                        {formatCurrency(boyDetail?.summary?.totalDeliveredAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Record Status Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { key: 'ALL', label: 'All Records' },
                      { key: 'DELIVERED', label: 'Delivered Only' },
                      { key: 'PENDING', label: 'Pending / Active' },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setRecordFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          recordFilter === tab.key
                            ? 'bg-gray-900 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Individual Delivery Records */}
                  {filteredModalRecords.length === 0 ? (
                    <div className="py-10 text-center text-xs text-gray-400 font-semibold bg-gray-50 rounded-2xl">
                      No delivery records found for the selected filter and date range.
                    </div>
                  ) : (
                    <>
                      {/* Desktop Table */}
                      <div className="hidden sm:block overflow-x-auto border border-gray-100 rounded-2xl">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                              <th className="py-3 px-4">Order ID</th>
                              <th className="py-3 px-4">Customer Name</th>
                              <th className="py-3 px-4">Delivery Date & Time</th>
                              <th className="py-3 px-4 text-right">Order Amount</th>
                              <th className="py-3 px-4 text-right">Delivery Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-xs">
                            {filteredModalRecords.map((rec) => (
                              <tr key={rec.orderId} className="hover:bg-gray-50/70">
                                <td className="py-3 px-4 font-mono font-bold text-gray-900">
                                  #{rec.orderNumber}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="font-bold text-gray-900">{rec.customerName}</div>
                                  <div className="text-[11px] text-gray-500">{rec.customerMobile}</div>
                                </td>
                                <td className="py-3 px-4 text-gray-600">
                                  {formatDateTime(rec.deliveryDateTime)}
                                </td>
                                <td className="py-3 px-4 text-right font-extrabold text-gray-900">
                                  {formatCurrency(rec.orderAmount)}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <span
                                    className={`inline-block text-[10px] font-bold px-2.5 py-1 rounded-full border ${getStatusBadgeClass(
                                      rec
                                    )}`}
                                  >
                                    {rec.deliveryStatusLabel}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Cards */}
                      <div className="sm:hidden space-y-2.5">
                        {filteredModalRecords.map((rec) => (
                          <div
                            key={rec.orderId}
                            className="p-3.5 rounded-2xl border border-gray-100 bg-gray-50/60 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-black text-gray-900">
                                #{rec.orderNumber}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadgeClass(
                                  rec
                                )}`}
                              >
                                {rec.deliveryStatusLabel}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-gray-900">{rec.customerName}</div>
                                <div className="text-[11px] text-gray-500">
                                  {formatDateTime(rec.deliveryDateTime)}
                                </div>
                              </div>
                              <div className="font-black text-gray-900 text-sm">
                                {formatCurrency(rec.orderAmount)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50/50">
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
