import React, { useState, useEffect } from 'react';
import { FiX, FiAlertTriangle } from 'react-icons/fi';

export const RESTAURANT_CANCEL_REASONS = [
  {
    id: 'out_of_stock',
    label: 'Item Out of Stock / Unavailable',
    reason: 'Ordered item(s) are currently out of stock',
  },
  {
    id: 'kitchen_busy',
    label: 'Kitchen Too Busy / High Rush',
    reason: 'Restaurant kitchen is currently too busy to fulfill this order',
  },
  {
    id: 'delivery_unavailable',
    label: 'Delivery Boy Unavailable / Area Issue',
    reason: 'No delivery partner available for this location right now',
  },
  {
    id: 'closing_soon',
    label: 'Restaurant Closing Soon / Closed',
    reason: 'Restaurant is closing soon and unable to accept this order',
  },
];

export const CancelOrderReasonModal = ({
  isOpen,
  orderNumber,
  actionType = 'REJECTED', // 'REJECTED' | 'CANCELLED'
  loading = false,
  onClose,
  onConfirm,
}) => {
  const [selectedId, setSelectedId] = useState(RESTAURANT_CANCEL_REASONS[0].id);

  useEffect(() => {
    if (isOpen) {
      setSelectedId(RESTAURANT_CANCEL_REASONS[0].id);
    }
  }, [isOpen, orderNumber]);

  if (!isOpen) return null;

  const isReject = actionType === 'REJECTED';
  const selectedOption =
    RESTAURANT_CANCEL_REASONS.find((r) => r.id === selectedId) || RESTAURANT_CANCEL_REASONS[0];

  return (
    <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-5 animate-fade-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <FiAlertTriangle className="text-xl" />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900">
                {isReject ? 'Reject Order' : 'Cancel Order'} {orderNumber ? `#${orderNumber}` : ''}
              </h3>
              <p className="text-xs text-gray-500">
                Select one of the 4 reasons below to notify the customer.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
          >
            <FiX />
          </button>
        </div>

        <div className="space-y-2.5">
          {RESTAURANT_CANCEL_REASONS.map((option, idx) => {
            const active = selectedId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelectedId(option.id)}
                disabled={loading}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition flex items-start gap-3 ${
                  active
                    ? 'border-rose-600 bg-rose-50/70'
                    : 'border-gray-200 hover:border-rose-300 bg-white'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 mt-0.5 ${
                    active ? 'bg-rose-600 text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <div>
                  <div className="text-sm font-bold text-gray-900">{option.label}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{option.reason}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(selectedOption.reason)}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-lg transition disabled:opacity-60"
          >
            {loading
              ? isReject
                ? 'Rejecting...'
                : 'Cancelling...'
              : isReject
              ? 'Confirm Reject'
              : 'Confirm Cancel'}
          </button>
        </div>
      </div>
    </div>
  );
};
