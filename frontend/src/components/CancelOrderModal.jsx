import React, { useState, useEffect } from 'react';
import { FiX, FiAlertTriangle } from 'react-icons/fi';

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Want to change food items or quantity',
  'Delivery is taking too long',
  'Entered wrong delivery address or phone number',
  'Found another option / Changed my mind',
];

export const CancelOrderModal = ({ order, onClose, onConfirm, loading = false }) => {
  const [selectedReason, setSelectedReason] = useState('');

  useEffect(() => {
    setSelectedReason('');
  }, [order?.id]);

  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-5">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <FiAlertTriangle className="text-xl" />
            </div>
            <div>
              <h3 className="font-extrabold text-gray-900 text-base">Cancel Order</h3>
              <p className="text-xs text-gray-500 font-mono">#{order.orderNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:bg-gray-100"
            aria-label="Close"
          >
            <FiX />
          </button>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-bold text-gray-700">
            Please select 1 reason to cancel your order:
          </p>
          <div className="space-y-2">
            {CANCEL_REASONS.map((reason) => {
              const isSelected = selectedReason === reason;
              return (
                <label
                  key={reason}
                  className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition text-xs font-semibold ${
                    isSelected
                      ? 'border-rose-500 bg-rose-50 text-rose-900'
                      : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancelReason"
                    value={reason}
                    checked={isSelected}
                    onChange={() => setSelectedReason(reason)}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                  <span>{reason}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition"
          >
            Keep Order
          </button>
          <button
            type="button"
            disabled={!selectedReason || loading}
            onClick={() => onConfirm(selectedReason)}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white font-bold text-xs shadow transition"
          >
            {loading ? 'Cancelling...' : 'Confirm Cancel Order'}
          </button>
        </div>
      </div>
    </div>
  );
};
