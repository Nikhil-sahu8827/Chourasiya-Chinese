import React from 'react';
import { useDelivery } from '../context/DeliveryContext';
import { useRestaurantStatus } from '../context/RestaurantStatusContext';
import { RouteMap } from './RouteMap';
import {
  FiMapPin,
  FiCrosshair,
  FiCheckCircle,
  FiAlertTriangle,
  FiRefreshCw,
} from 'react-icons/fi';

export const DeliveryZoneBanner = ({ compact = false }) => {
  const { status } = useRestaurantStatus();
  const {
    coords,
    customerAddress,
    eligibility,
    routeInfo,
    checking,
    locating,
    fetchingAddress,
    addressFetchFailed,
    error,
    maxRadiusKm,
    homeDeliveryEnabled,
    isVerified,
    isEligible,
    isOutOfRange,
    detectCurrentLocation,
    retryReverseGeocode,
  } = useDelivery();

  const busy = locating || fetchingAddress || checking;
  const distanceDisplay =
    eligibility?.distanceKm != null ? Number(eligibility.distanceKm).toFixed(2) : null;
  const radiusLabel = Number.isInteger(maxRadiusKm) ? maxRadiusKm.toFixed(1) : maxRadiusKm;
  const restaurantAddress = status?.restaurantAddress || '';

  if (!homeDeliveryEnabled) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
        <FiAlertTriangle className="text-rose-600 text-xl shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs sm:text-sm">
          <p className="font-bold text-rose-900">Home delivery is currently paused</p>
          <p className="text-rose-700">
            {status?.restaurantName || 'Our restaurant'} is not accepting delivery orders right now. You can still browse the menu.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        isEligible
          ? 'bg-emerald-50/70 border-emerald-200'
          : isOutOfRange
          ? 'bg-rose-50/80 border-rose-200'
          : 'bg-white border-gray-200'
      } ${compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'} space-y-3.5 shadow-sm`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isEligible
                ? 'bg-emerald-100 text-emerald-700'
                : isOutOfRange
                ? 'bg-rose-100 text-rose-700'
                : 'bg-brand-50 text-brand-600'
            }`}
          >
            {isEligible ? (
              <FiCheckCircle className="text-xl" />
            ) : isOutOfRange ? (
              <FiAlertTriangle className="text-xl" />
            ) : (
              <FiMapPin className="text-xl" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-gray-900 leading-snug">
              Delivery Location Verification ({radiusLabel} KM Radius)
            </h3>
            <p className="text-xs text-gray-600 mt-0.5">
              Click <strong>My Current Location</strong> to verify delivery availability before ordering.
            </p>
          </div>
        </div>
      </div>

      {/* Two Location Fields: 1. Restaurant Address (Dynamic), 2. Customer Current Location */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Field 1: Restaurant Registered Address */}
        <div className="rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2.5 space-y-1">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
            Restaurant Address
          </span>
          <div className="flex items-start gap-2 text-xs text-gray-800 font-medium">
            <FiMapPin className="text-brand-600 shrink-0 mt-0.5" />
            <span className="break-words">
              {restaurantAddress || 'Loading restaurant address...'}
            </span>
          </div>
        </div>

        {/* Field 2: Customer Current Location ("My Current Location") */}
        <div className="rounded-xl bg-gray-50 border border-gray-200 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Customer Location
            </span>
            <p className="text-xs font-medium text-gray-800 truncate">
              {locating || fetchingAddress ? (
                <span className="inline-flex items-center gap-1.5 text-brand-700">
                  <FiRefreshCw className="animate-spin text-xs shrink-0" />
                  <span>Detecting your location...</span>
                </span>
              ) : customerAddress ? (
                customerAddress
              ) : coords ? (
                `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
              ) : (
                'My Current Location'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => detectCurrentLocation({ showToast: true })}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-brand-300 text-white text-xs font-bold shadow-sm transition active:scale-95 whitespace-nowrap shrink-0"
          >
            {busy ? (
              <FiRefreshCw className="animate-spin text-sm" />
            ) : (
              <FiCrosshair className="text-sm" />
            )}
            <span>
              {locating || fetchingAddress
                ? 'Detecting...'
                : checking
                ? 'Checking...'
                : 'My Current Location'}
            </span>
          </button>
        </div>
      </div>

      {/* Inside Delivery Zone Feedback */}
      {isEligible && (
        <div className="rounded-xl bg-white/85 border border-emerald-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <p className="font-bold text-emerald-800">
              Great! Your current location is within our delivery radius.
            </p>
            <p className="text-emerald-700">
              Distance from restaurant: <strong>{distanceDisplay} KM</strong>
            </p>
          </div>
          <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold whitespace-nowrap">
            Within {radiusLabel} KM Zone
          </span>
        </div>
      )}

      {/* Outside Delivery Zone Warning */}
      {isOutOfRange && (
        <div className="rounded-xl bg-white/90 border border-rose-200 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-1">
            <p className="font-extrabold text-rose-800">
              Delivery is unavailable at your location ({distanceDisplay} KM away).
            </p>
            <p className="text-rose-700">
              {Number(eligibility?.distanceKm) > 50 ? (
                <>
                  Your browser detected a location <strong>{distanceDisplay} KM</strong> away, while we deliver only within{' '}
                  <strong>{radiusLabel} KM</strong>. If you are nearby, please turn on accurate GPS location or try from a GPS-enabled mobile device.
                </>
              ) : (
                <>
                  Your location is <strong>{distanceDisplay} KM</strong> away, which is outside our{' '}
                  <strong>{radiusLabel} KM</strong> delivery radius. Please select a closer delivery location within {radiusLabel} KM.
                </>
              )}
            </p>
          </div>
          <span className="inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold whitespace-nowrap">
            Outside {radiusLabel} KM Zone
          </span>
        </div>
      )}

      {/* Interactive Route Map from LO feature */}
      {!compact &&
        isVerified &&
        coords &&
        Number.isFinite(status?.restaurantLatitude) &&
        Number.isFinite(status?.restaurantLongitude) && (
          <RouteMap
            originLat={status.restaurantLatitude}
            originLng={status.restaurantLongitude}
            originAddress={restaurantAddress}
            destinationLat={coords.latitude}
            destinationLng={coords.longitude}
            destinationAddress={customerAddress}
            distanceKm={eligibility?.distanceKm}
            durationText={routeInfo?.durationText}
            routeCoordinates={routeInfo?.routeCoordinates}
          />
        )}

      {/* Address lookup retry prompt when GPS coords are retained */}
      {addressFetchFailed && coords && !fetchingAddress && !locating && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-800">
          <div className="flex items-start gap-2 min-w-0">
            <FiAlertTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
            <span>
              GPS coordinates captured, but address lookup timed out due to slow internet.
            </span>
          </div>
          <button
            type="button"
            onClick={retryReverseGeocode}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap shrink-0 transition active:scale-95"
          >
            <FiRefreshCw className="text-xs" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Error Message (permission denied, timeout, GPS unavailable, backend error) */}
      {error && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-800">
          <FiAlertTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
