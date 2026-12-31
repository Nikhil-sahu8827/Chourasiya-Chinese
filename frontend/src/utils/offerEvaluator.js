export function isOfferValidNow(offer, nowMs = Date.now()) {
  if (!offer || !offer.active) return false;
  if (offer.startDate) {
    const startMs = new Date(offer.startDate).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (offer.expiryDate) {
    const expiryMs = new Date(offer.expiryDate).getTime();
    if (!Number.isNaN(expiryMs) && nowMs > expiryMs) return false;
  }
  return true;
}

export function computeOfferDiscount(offer, itemSubtotal) {
  const type = offer?.discountType || 'NONE';
  const val = Number(offer?.discountValue || 0);
  if (type === 'NONE' || itemSubtotal <= 0) return 0;

  let raw = 0;
  if (type === 'FLAT') {
    raw = val;
  } else if (type === 'PERCENTAGE') {
    raw = Math.round(((itemSubtotal * val) / 100) * 100) / 100;
    const cap = Number(offer?.maxDiscountAmount || 0);
    if (cap > 0) {
      raw = Math.min(raw, cap);
    }
  }
  return Math.max(0, Math.min(itemSubtotal, Math.round(raw * 100) / 100));
}

/**
 * Mirrors backend OfferService.evaluateOffers 1:1 for instant UI updates.
 */
export function evaluateBestOffer(rawSubtotal, rawDeliveryCharge = 30, offers = [], nowMs = Date.now()) {
  const itemSubtotal = Math.max(0, Math.round(Number(rawSubtotal || 0) * 100) / 100);
  const deliveryCharge = Math.max(0, Math.round(Number(rawDeliveryCharge ?? 30) * 100) / 100);

  const validOffers = (Array.isArray(offers) ? offers : []).filter((o) => isOfferValidNow(o, nowMs));

  const nextOfferHint = validOffers
    .filter((o) => Number(o.minOrderAmount || 0) > itemSubtotal)
    .sort((a, b) => Number(a.minOrderAmount || 0) - Number(b.minOrderAmount || 0))[0];

  const formattedNextHint = nextOfferHint
    ? {
        offerId: nextOfferHint.id,
        title: nextOfferHint.title,
        minOrderAmount: Number(nextOfferHint.minOrderAmount || 0),
        amountNeeded: Math.round((Number(nextOfferHint.minOrderAmount || 0) - itemSubtotal) * 100) / 100,
      }
    : null;

  if (itemSubtotal <= 0) {
    return {
      itemSubtotal: 0,
      discountAmount: 0,
      deliveryCharge: 0,
      freeDeliveryDiscount: 0,
      finalPayableAmount: 0,
      appliedOffer: null,
      nextOfferHint: formattedNextHint,
    };
  }

  const eligible = validOffers
    .filter((o) => itemSubtotal >= Number(o.minOrderAmount || 0))
    .map((o) => {
      const discount = computeOfferDiscount(o, itemSubtotal);
      const freeDeliverySaving = o.freeDelivery ? deliveryCharge : 0;
      const totalBenefit = discount + freeDeliverySaving;
      return { offer: o, discount, freeDeliverySaving, totalBenefit };
    });

  eligible.sort((a, b) => {
    const prioDiff = Number(b.offer.priority ?? 0) - Number(a.offer.priority ?? 0);
    if (prioDiff !== 0) return prioDiff;
    const benefitDiff = b.totalBenefit - a.totalBenefit;
    if (benefitDiff !== 0) return benefitDiff;
    const discountDiff = b.discount - a.discount;
    if (discountDiff !== 0) return discountDiff;
    return Number(b.offer.minOrderAmount || 0) - Number(a.offer.minOrderAmount || 0);
  });

  const best = eligible[0] || null;
  const discountAmount = best ? best.discount : 0;
  const freeDeliveryDiscount = best ? best.freeDeliverySaving : 0;
  const finalPayableAmount = Math.max(
    0,
    Math.round((itemSubtotal - discountAmount + deliveryCharge - freeDeliveryDiscount) * 100) / 100
  );

  return {
    itemSubtotal,
    discountAmount,
    deliveryCharge,
    freeDeliveryDiscount,
    finalPayableAmount,
    appliedOffer: best ? best.offer : null,
    nextOfferHint: formattedNextHint,
  };
}
