import React, { useEffect, useState } from 'react';
import { FiClock, FiTruck, FiUser } from 'react-icons/fi';

function computeRemainingSeconds(targetIso, fallbackMinutes) {
  if (targetIso) {
    const targetMs = new Date(targetIso).getTime();
    if (!Number.isNaN(targetMs)) {
      return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
    }
  }
  return Math.max(0, Number(fallbackMinutes || 15) * 60);
}

function formatCountdown(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WaitingDeliveryPartnerCard = ({ order }) => {
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    computeRemainingSeconds(order?.nextAvailableAt, order?.nextAvailableInMinutes)
  );

  useEffect(() => {
    setRemainingSeconds(
      computeRemainingSeconds(order?.nextAvailableAt, order?.nextAvailableInMinutes)
    );
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (order?.nextAvailableAt) {
          return computeRemainingSeconds(order.nextAvailableAt, order.nextAvailableInMinutes);
        }
        return prev > 0 ? prev - 1 : 0;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [order?.nextAvailableAt, order?.nextAvailableInMinutes]);

  if (!order?.waitingForDeliveryPartner || order?.assignedDeliveryBoyId) {
    return null;
  }

  const baseMins = Math.max(5, Number(order.nextAvailableInMinutes || 15));
  const upperMins = baseMins + 5;

  return (
    <div className="bg-amber-50 border border-amber-300 rounded-3xl p-4 sm:p-5 space-y-3 text-left shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
          <FiTruck className="text-amber-600 text-lg shrink-0" />
          <span>All delivery partners are currently busy.</span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-900 text-amber-100 font-mono font-black text-xs self-start sm:self-auto">
          <FiClock className="animate-pulse" />
          <span>{formatCountdown(remainingSeconds)}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-white/80 border border-amber-200 rounded-2xl p-3">
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
            Delivery Boy Name
          </span>
          <span className="font-extrabold text-gray-900 inline-flex items-center gap-1 mt-0.5">
            <FiUser className="text-amber-600" />
            {order.nextAvailableDeliveryBoyName || 'Assigning next partner'}
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
            Expected Availability
          </span>
          <span className="font-extrabold text-gray-900 block mt-0.5">
            {baseMins}–{upperMins} Minutes
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
            Order Status
          </span>
          <span className="font-extrabold text-amber-800 block mt-0.5">
            Waiting for Delivery Partner
          </span>
        </div>
      </div>
    </div>
  );
};
