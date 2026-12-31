import React from 'react';
import {
  FiClock,
  FiUser,
  FiPhone,
  FiEye,
  FiCheck,
  FiX,
  FiShoppingBag,
  FiTruck,
} from 'react-icons/fi';
import { FaMapMarkerAlt } from 'react-icons/fa';
import { LuChefHat } from 'react-icons/lu';
import { OrderStatusBadge } from './OrderStatusBadge';

/**
 * Unified admin order card matching the compact mobile-first design:
 * header (order ID, time, status pill), customer/phone/address, and footer (total + stacked action buttons).
 */
export const AdminOrderCard = ({
  order,
  onViewDetails,
  onUpdateStatus,
  onAssignDeliveryBoy,
  onRejectOrder,
}) => {
  const ord = order;
  const formattedTime = ord.createdAt
    ? new Date(ord.createdAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : 'Recent';

  const canAssignRider = [
    'ACCEPTED',
    'WAITING_FOR_DELIVERY_BOY',
    'DELIVERY_BOY_ASSIGNED',
    'PREPARING',
    'READY',
  ].includes(ord.orderStatus);

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-sm flex flex-col justify-between gap-3.5 min-w-0 overflow-hidden">
      {/* Top Row: Order Number + Time + Status Badge */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100 min-w-0">
        <div className="min-w-0 flex-1">
          <span className="font-extrabold text-gray-900 text-[15px] tracking-tight block break-words [overflow-wrap:anywhere]">
            {ord.orderNumber}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 mt-1">
            <FiClock className="shrink-0 text-gray-500" />
            <span>{formattedTime}</span>
          </span>
        </div>
        <div className="shrink-0 max-w-[145px] text-center">
          <OrderStatusBadge status={ord.orderStatus} />
        </div>
      </div>

      {/* Middle Section: Customer Name + Phone Pill + Address */}
      <div className="space-y-2.5 text-xs min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="inline-flex items-center gap-2 min-w-0 flex-1">
            <FiUser className="text-gray-800 text-sm shrink-0" />
            <span className="font-bold text-gray-900 text-sm truncate">
              {ord.customerName}
            </span>
          </div>
          <a
            href={`tel:${ord.customerMobile}`}
            className="inline-flex items-center gap-1.5 font-bold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-1 rounded-full shrink-0 whitespace-nowrap text-xs transition"
          >
            <FiPhone className="text-gray-700 text-xs shrink-0" />
            <span>{ord.customerMobile}</span>
          </a>
        </div>

        {ord.deliveryAddress && (
          <div className="flex items-start gap-2 text-gray-600 text-xs leading-relaxed min-w-0">
            <FaMapMarkerAlt className="text-rose-500 text-sm shrink-0 mt-0.5" />
            <span className="break-words [overflow-wrap:anywhere]">
              {ord.deliveryAddress}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Row: Total Amount + Action Buttons */}
      <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="min-w-0">
          <span className="text-[10px] text-gray-500 font-bold block uppercase tracking-wider">
            Total Amount
          </span>
          <span className="text-lg font-black text-brand-600 tabular-nums leading-tight block">
            ₹{Number(ord.totalAmount || 0).toFixed(2)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          <button
            onClick={() => onViewDetails(ord)}
            className="px-3 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-800 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[52px] transition"
            title="View details"
          >
            <FiEye className="text-sm shrink-0" />
            <span>View</span>
          </button>

          {ord.orderStatus === 'PENDING' && (
            <>
              <button
                onClick={() => onUpdateStatus(ord.id, 'ACCEPTED')}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[64px] transition"
              >
                <FiCheck className="text-sm shrink-0" />
                <span>Accept</span>
              </button>
              <button
                onClick={() =>
                  onRejectOrder
                    ? onRejectOrder(ord)
                    : onUpdateStatus(ord.id, 'REJECTED')
                }
                className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[56px] transition"
              >
                <FiX className="text-sm shrink-0" />
                <span>Reject</span>
              </button>
            </>
          )}

          {canAssignRider && onAssignDeliveryBoy && (
            <button
              onClick={() => onAssignDeliveryBoy(ord)}
              className="px-3 py-2 bg-[#0f172a] hover:bg-gray-800 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 leading-tight text-center transition"
            >
              <span className="inline-flex items-center gap-1">
                <span>{ord.assignedDeliveryBoyId ? '👷' : '🛵'}</span>
                <span>{ord.assignedDeliveryBoyId ? 'Change' : 'Assign'}</span>
              </span>
              <span>Delivery Boy</span>
            </button>
          )}

          {(ord.orderStatus === 'ACCEPTED' ||
            ord.orderStatus === 'DELIVERY_BOY_ASSIGNED') && (
            <button
              onClick={() => onUpdateStatus(ord.id, 'PREPARING')}
              className="px-3 py-2 bg-[#4f46e5] hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[70px] transition"
            >
              <LuChefHat className="text-sm shrink-0" />
              <span>Preparing</span>
            </button>
          )}

          {ord.orderStatus === 'PREPARING' && (
            <button
              onClick={() => onUpdateStatus(ord.id, 'READY')}
              className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[64px] transition"
            >
              <FiShoppingBag className="text-sm shrink-0" />
              <span>Ready</span>
            </button>
          )}

          {(ord.orderStatus === 'READY' || ord.orderStatus === 'PICKED_UP') && (
            <button
              onClick={() => onUpdateStatus(ord.id, 'OUT_FOR_DELIVERY')}
              className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[64px] transition"
            >
              <FiTruck className="text-sm shrink-0" />
              <span>Out</span>
            </button>
          )}

          {ord.orderStatus === 'OUT_FOR_DELIVERY' && (
            <button
              onClick={() => onUpdateStatus(ord.id, 'COMPLETED')}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 min-w-[68px] transition"
            >
              <FiCheck className="text-sm shrink-0" />
              <span>Complete</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
