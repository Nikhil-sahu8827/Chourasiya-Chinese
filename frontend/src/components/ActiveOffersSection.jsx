import React from 'react';
import { useCart } from '../context/CartContext';
import { FiTag, FiTruck, FiClock, FiPercent } from 'react-icons/fi';

const formatValidity = (offer) => {
  if (!offer.startDate && !offer.expiryDate) {
    return 'Active Offer';
  }
  if (offer.expiryDate) {
    return `Valid till ${new Date(offer.expiryDate).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`;
  }
  return `Started ${new Date(offer.startDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })}`;
};

const getDiscountBadgeText = (offer) => {
  if (offer.discountType === 'PERCENTAGE') {
    const cap = offer.maxDiscountAmount ? ` (Up to ₹${Number(offer.maxDiscountAmount)})` : '';
    return `${Number(offer.discountValue)}% OFF${cap}`;
  }
  if (offer.discountType === 'FLAT' && Number(offer.discountValue) > 0) {
    return `₹${Number(offer.discountValue)} OFF`;
  }
  if (offer.freeDelivery) {
    return 'FREE DELIVERY';
  }
  return 'SPECIAL OFFER';
};

export const ActiveOffersSection = ({ compact = false }) => {
  const { activeOffers, offersLoading } = useCart();

  if (offersLoading && activeOffers.length === 0) {
    return null;
  }

  if (!activeOffers || activeOffers.length === 0) {
    return null;
  }

  if (compact) {
    return (
      <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-brand-50 border border-amber-200/80 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-gray-900">
            <FiTag className="text-brand-600 shrink-0" />
            <span>Active Offers & Free Delivery</span>
          </div>
          <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
            Auto-applied at checkout
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {activeOffers.map((offer) => (
            <div
              key={offer.id}
              className="min-w-[230px] sm:min-w-[250px] bg-white rounded-xl p-3 border border-amber-200/70 shadow-sm shrink-0 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-md bg-brand-600 text-white text-[10px] font-extrabold tracking-wide">
                  {getDiscountBadgeText(offer)}
                </span>
                {offer.freeDelivery && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    <FiTruck /> Free Delivery
                  </span>
                )}
              </div>
              <p className="text-xs font-extrabold text-gray-900 leading-snug line-clamp-2">
                {offer.title}
              </p>
              <div className="flex items-center justify-between text-[10px] text-gray-500 font-semibold">
                <span>Min order: ₹{Number(offer.minOrderAmount || 0)}</span>
                <span>{formatValidity(offer)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="page-container !py-0">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5 sm:mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-600 mb-1">
            <FiPercent />
            <span>Special Deals</span>
          </div>
          <h2 className="section-heading">Active Offers & Free Delivery</h2>
          <p className="body-text mt-1">
            Best eligible offer is automatically applied to your cart — no coupon code needed.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeOffers.map((offer) => (
          <div
            key={offer.id}
            className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md hover:border-brand-200 transition flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-lg bg-brand-600 text-white text-xs font-extrabold">
                  {getDiscountBadgeText(offer)}
                </span>
                {offer.freeDelivery && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                    <FiTruck /> Free Delivery
                  </span>
                )}
              </div>

              <h3 className="text-base font-extrabold text-gray-900 leading-snug">
                {offer.title}
              </h3>

              {offer.description && (
                <p className="text-xs text-gray-500 leading-relaxed">{offer.description}</p>
              )}
            </div>

            <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 font-semibold">
              <span className="bg-gray-100 px-2.5 py-1 rounded-lg">
                Min Order: ₹{Number(offer.minOrderAmount || 0)}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                <FiClock className="text-gray-400" />
                {formatValidity(offer)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
