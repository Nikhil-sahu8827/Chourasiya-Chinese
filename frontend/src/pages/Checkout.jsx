import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { useAuth } from '../context/AuthContext';
import { useDelivery, formatDeliveryUnavailableMessage } from '../context/DeliveryContext';
import { orderApi } from '../api/orderApi';
import { extractApiErrorMessage } from '../api/axiosClient';
import { DeliveryZoneBanner } from '../components/DeliveryZoneBanner';
import {
  FiCheckCircle,
  FiShield,
  FiAlertTriangle,
  FiArrowLeft,
  FiShoppingBag,
  FiMapPin,
  FiTag,
} from 'react-icons/fi';
import toast from 'react-hot-toast';

export const Checkout = () => {
  const { items, subtotal, clearCart, offerEvaluation, refreshOffers } = useCart();
  const { status } = useRestaurantStatus();
  const { user } = useAuth();
  const {
    coords,
    customerAddress,
    eligibility,
    maxRadiusKm,
    homeDeliveryEnabled,
    isVerified,
    isEligible,
    isOutOfRange,
    checking,
    checkCoordinates,
  } = useDelivery();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(
    () => user?.fullName || localStorage.getItem('guest_customer_name') || ''
  );
  const [customerMobile, setCustomerMobile] = useState(
    () => user?.mobileNumber || localStorage.getItem('guest_customer_mobile') || ''
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const radiusLabel = Number.isInteger(maxRadiusKm) ? maxRadiusKm.toFixed(1) : maxRadiusKm;
  const minOrder = Number(status?.minimumOrderAmount || 0);
  const isBelowMin = subtotal < minOrder;
  const isClosed = !status?.open;

  useEffect(() => {
    if (items.length === 0) {
      navigate('/menu');
    } else {
      refreshOffers();
    }
  }, [items, navigate, refreshOffers]);

  // Populate customer delivery address from their GPS reverse-geocode when empty
  useEffect(() => {
    if (customerAddress && !deliveryAddress.trim()) {
      setDeliveryAddress(customerAddress);
    }
  }, [customerAddress, deliveryAddress]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim() || !customerMobile.trim()) {
      setErrorMsg('Please enter your name and mobile number.');
      return;
    }

    if (!deliveryAddress.trim()) {
      setErrorMsg('Please enter your full delivery address.');
      return;
    }

    if (isClosed) {
      setErrorMsg('Restaurant is currently closed. Orders cannot be accepted.');
      return;
    }

    if (isBelowMin) {
      setErrorMsg(`Cart total must be at least ₹${minOrder.toFixed(2)}.`);
      return;
    }

    if (!homeDeliveryEnabled) {
      setErrorMsg('Home delivery is currently disabled.');
      return;
    }

    if (!isVerified || !coords) {
      setErrorMsg('Please click "My Location" to verify your delivery location before placing an order.');
      return;
    }

    // Re-verify against backend before submission
    const latestCheck = await checkCoordinates(coords.latitude, coords.longitude, { showToast: false });
    if (!latestCheck || !latestCheck.deliveryAvailable) {
      const msg = formatDeliveryUnavailableMessage(latestCheck);
      setErrorMsg(msg);
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        customerName: customerName.trim(),
        customerMobile: customerMobile.trim(),
        deliveryAddress: deliveryAddress.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        items: items.map((i) => ({
          foodItemId: i.foodItem.id,
          quantity: i.quantity,
        })),
      };

      const res = await orderApi.placeOrder(orderPayload);
      const placedOrder = res.data;

      localStorage.setItem('guest_customer_name', customerName.trim());
      localStorage.setItem('guest_customer_mobile', customerMobile.trim());
      try {
        const existingNumbers = JSON.parse(localStorage.getItem('my_order_numbers') || '[]');
        const updated = [placedOrder.orderNumber, ...existingNumbers.filter((n) => n !== placedOrder.orderNumber)].slice(0, 50);
        localStorage.setItem('my_order_numbers', JSON.stringify(updated));
      } catch {
        localStorage.setItem('my_order_numbers', JSON.stringify([placedOrder.orderNumber]));
      }

      clearCart();
      toast.success('Order placed successfully! Cash on Delivery.');
      navigate(`/order-success/${placedOrder.orderNumber}`, { state: { order: placedOrder } });
    } catch (err) {
      console.error('Failed to place order:', err);
      const msg = extractApiErrorMessage(err, 'Could not place order. Please try again.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmitOrder =
    !submitting &&
    !checking &&
    !isClosed &&
    !isBelowMin &&
    homeDeliveryEnabled &&
    isEligible;

  return (
    <div className="page-container !max-w-5xl space-y-6 sm:space-y-8">
      {/* Back button */}
      <Link
        to="/menu"
        className="inline-flex items-center space-x-2 label-text text-gray-500 hover:text-brand-600 transition"
      >
        <FiArrowLeft />
        <span>Back to Food Menu</span>
      </Link>

      {/* Delivery Location Verification Banner */}
      <DeliveryZoneBanner />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-start">
        {/* Left Checkout Form */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-5 sm:p-8 border border-gray-100 shadow-sm space-y-6">
          <div>
            <h1 className="main-heading">Checkout</h1>
            <p className="body-text !text-sm mt-1">Cash on Delivery (COD) exclusively</p>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium p-3.5 rounded-xl flex items-start space-x-2">
              <FiAlertTriangle className="text-base shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handlePlaceOrder} className="space-y-5">
            {/* Customer Details Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Your Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 text-sm outline-none transition"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerMobile}
                  onChange={(e) => setCustomerMobile(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 text-sm outline-none transition"
                />
              </div>
            </div>

            {/* Delivery Address */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                Full Delivery Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House/Flat number, Building name, Street, Landmark, Area, City, Pincode"
                className="w-full p-3.5 rounded-xl border border-gray-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 text-sm outline-none transition"
              />
              <span className="text-[11px] text-gray-400 block">
                Your GPS location is verified against our {radiusLabel} KM delivery radius before order confirmation.
              </span>
            </div>

            {/* Payment Mode Selector (COD Only) */}
            <div className="space-y-2 pt-2">
              <span className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                Select Payment Method
              </span>

              <div className="p-4 rounded-2xl border-2 border-brand-500 bg-brand-50/40 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-5 h-5 rounded-full border-4 border-brand-600 bg-white"></div>
                  <div>
                    <h4 className="text-sm font-extrabold text-gray-900">Cash on Delivery (COD)</h4>
                    <p className="text-xs text-gray-500">Pay cash upon delivery at your doorstep.</p>
                  </div>
                </div>
                <span className="text-2xl">💵</span>
              </div>

              <div className="bg-amber-50/70 border border-amber-200/80 p-3 rounded-xl text-[11px] text-amber-800 flex items-center space-x-2">
                <FiShield className="text-base text-amber-600 shrink-0" />
                <span>Online payment gateways (Cards/UPI) are disabled as per restaurant operational policy. COD only.</span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!canSubmitOrder}
              className="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed text-white font-extrabold py-4 px-6 rounded-2xl shadow-lg transition flex items-center justify-center space-x-2 text-base active:scale-[0.99]"
            >
              {submitting ? (
                <span className="inline-flex items-center space-x-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Verifying & Placing Order...</span>
                </span>
              ) : !homeDeliveryEnabled ? (
                <>
                  <FiAlertTriangle className="text-xl" />
                  <span>Home Delivery Currently Disabled</span>
                </>
              ) : isOutOfRange ? (
                <>
                  <FiAlertTriangle className="text-xl" />
                  <span>
                    Delivery Unavailable ({Number(eligibility.distanceKm).toFixed(2)} KM - Max {radiusLabel} KM)
                  </span>
                </>
              ) : !isVerified ? (
                <>
                  <FiMapPin className="text-xl" />
                  <span>Click "My Location" to Order</span>
                </>
              ) : (
                <>
                  <FiCheckCircle className="text-xl" />
                  <span>Place Order (₹{Number(offerEvaluation?.finalPayableAmount ?? subtotal).toFixed(2)} COD)</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Order Summary */}
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
            <FiShoppingBag className="text-brand-600 text-lg" />
            <h3 className="text-base font-extrabold text-gray-900">Order Summary ({items.length})</h3>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map(({ foodItem, quantity }) => (
              <div key={foodItem.id} className="flex justify-between items-start text-xs">
                <div>
                  <span className="font-bold text-gray-800">{foodItem.name}</span>
                  <span className="text-gray-400 block">
                    x{quantity} @ ₹{Number(foodItem.price).toFixed(2)}
                  </span>
                </div>
                <span className="font-extrabold text-gray-900">
                  ₹{(Number(foodItem.price) * quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          {offerEvaluation?.appliedOffer && (
            <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex items-start space-x-2 text-xs font-semibold text-emerald-800">
              <FiTag className="text-emerald-600 text-sm shrink-0 mt-0.5" />
              <div>
                <span className="block font-extrabold">Offer Applied</span>
                <span>{offerEvaluation.appliedOffer.title}</span>
              </div>
            </div>
          )}

          {offerEvaluation?.nextOfferHint && (
            <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[11px] font-semibold text-amber-800">
              Add ₹{Number(offerEvaluation.nextOfferHint.amountNeeded).toFixed(2)} more to unlock{' '}
              <strong>{offerEvaluation.nextOfferHint.title}</strong>!
            </div>
          )}

          <div className="pt-3 border-t border-gray-100 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Item Subtotal</span>
              <span className="font-semibold text-gray-900">
                ₹{Number(offerEvaluation?.itemSubtotal ?? subtotal).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Discount</span>
              <span className={`font-semibold ${offerEvaluation?.discountAmount > 0 ? 'text-emerald-600' : 'text-gray-500'}`}>
                {offerEvaluation?.discountAmount > 0
                  ? `-₹${Number(offerEvaluation.discountAmount).toFixed(2)}`
                  : '₹0.00'}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Delivery Charges</span>
              <span className="font-semibold text-gray-900">
                ₹{Number(offerEvaluation?.deliveryCharge ?? 0).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Free Delivery Discount</span>
              <span className={`font-semibold ${offerEvaluation?.freeDeliveryDiscount > 0 ? 'text-emerald-600' : 'text-gray-500'}`}>
                {offerEvaluation?.freeDeliveryDiscount > 0
                  ? `-₹${Number(offerEvaluation.freeDeliveryDiscount).toFixed(2)}`
                  : '₹0.00'}
              </span>
            </div>
            {isVerified && eligibility?.distanceKm != null && (
              <div className="flex justify-between text-gray-600">
                <span>Distance from Restaurant</span>
                <span className={`font-bold ${isEligible ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {Number(eligibility.distanceKm).toFixed(2)} KM
                </span>
              </div>
            )}
            <div className="flex justify-between text-sm font-black text-gray-900 pt-2 border-t border-gray-200">
              <span>Final Payable Amount</span>
              <span className="text-brand-600">
                ₹{Number(offerEvaluation?.finalPayableAmount ?? subtotal).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="p-3 bg-gray-50 rounded-xl text-[11px] text-gray-500 text-center">
            Delivery eligibility ({radiusLabel} KM radius) is strictly verified on the server.
          </div>
        </div>
      </div>
    </div>
  );
};
