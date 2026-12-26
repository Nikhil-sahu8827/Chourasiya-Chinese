import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { deliveryApi } from '../api/deliveryApi';
import { extractApiErrorMessage } from '../api/axiosClient';
import { useRestaurantStatus } from './RestaurantStatusContext';
import toast from 'react-hot-toast';

const DeliveryContext = createContext(null);

const STORAGE_KEY = 'chourasiya_delivery_location_v6';
const TEMP_CUSTOMER_LOCATION = {
  latitude: 22.7615,
  longitude: 75.8732,
  address: 'Bapat Square, Sector A, Sukhliya, Indore, Madhya Pradesh 452010',
};

function readStoredLocation() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return TEMP_CUSTOMER_LOCATION;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      Number.isFinite(parsed.longitude)
    ) {
      return parsed;
    }
  } catch {
    // Ignore invalid storage
  }
  return TEMP_CUSTOMER_LOCATION;
}

export const formatDeliveryUnavailableMessage = (data) => {
  if (!data) {
    return 'Unable to verify your delivery location. Please click "My Current Location" and try again.';
  }
  if (data.homeDeliveryEnabled === false) {
    return data.message || 'Home delivery is currently paused by Chourasiya Chinese. Please try again later.';
  }
  if (data.distanceKm != null) {
    const dist = Number(data.distanceKm).toFixed(2);
    const radius = data.maxRadiusKm != null ? Number(data.maxRadiusKm).toString() : '2.5';
    if (Number(data.distanceKm) > 50) {
      return `Your detected location is ${dist} KM away, but we deliver only within ${radius} KM of Chourasiya Chinese. Your device/browser may be using an inaccurate IP location — please enable accurate GPS location or try from your mobile.`;
    }
    return `Your location is ${dist} KM away, which is outside our ${radius} KM delivery zone around Chourasiya Chinese. Please choose an address within ${radius} KM.`;
  }
  return data.message || 'Delivery is unavailable at your location. You are outside our delivery radius.';
};

export const DeliveryProvider = ({ children }) => {
  const { status } = useRestaurantStatus();
  const [coords, setCoords] = useState(() => readStoredLocation());
  const [customerAddress, setCustomerAddress] = useState(() => readStoredLocation()?.address || '');
  const [eligibility, setEligibility] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [checking, setChecking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [selectedAddress, setSelectedAddress] = useState(null);

  const lastSettingsSignatureRef = useRef('');

  const persistLocation = useCallback((nextCoords, addressText = '') => {
    try {
      if (nextCoords) {
        sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            latitude: nextCoords.latitude,
            longitude: nextCoords.longitude,
            address: addressText || '',
          })
        );
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, []);

  const checkCoordinates = useCallback(
    async (latitude, longitude, { showToast = false, addressText = null } = {}) => {
      const lat = Number(latitude);
      const lng = Number(longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        const msg = 'Invalid GPS coordinates received. Please try again.';
        setError(msg);
        setEligibility(null);
        setRouteInfo(null);
        return null;
      }

      setChecking(true);
      setError('');
      try {
        const res = await deliveryApi.checkEligibility({ latitude: lat, longitude: lng });
        const data = res.data;
        const nextCoords = { latitude: lat, longitude: lng };
        const resolvedAddress = addressText !== null ? addressText : customerAddress;
        setCoords(nextCoords);
        if (addressText !== null) {
          setCustomerAddress(addressText);
        }
        persistLocation(nextCoords, resolvedAddress);
        setEligibility(data);

        if (
          Number.isFinite(status?.restaurantLatitude) &&
          Number.isFinite(status?.restaurantLongitude)
        ) {
          deliveryApi
            .fetchRouteDetails(status.restaurantLatitude, status.restaurantLongitude, lat, lng)
            .then((route) => setRouteInfo(route))
            .catch(() => setRouteInfo(null));
        }

        if (showToast && data.deliveryAvailable) {
          toast.success(`Delivery available! (${Number(data.distanceKm).toFixed(2)} KM from restaurant)`);
        }
        return data;
      } catch (err) {
        const msg = extractApiErrorMessage(
          err,
          'Unable to verify delivery availability right now. Please try again.'
        );
        setError(msg);
        setEligibility(null);
        setRouteInfo(null);
        if (showToast) toast.error(msg);
        return null;
      } finally {
        setChecking(false);
      }
    },
    [persistLocation, customerAddress, status?.restaurantLatitude, status?.restaurantLongitude]
  );

  const detectCurrentLocation = useCallback(
    ({ showToast = true } = {}) => {
      if (!navigator.geolocation) {
        const msg = 'Geolocation is not supported by your browser. Please use a GPS-enabled browser or device.';
        setError(msg);
        if (showToast) toast.error(msg);
        return Promise.resolve(null);
      }

      setLocating(true);
      setError('');

      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const resolvedAddress = await deliveryApi.reverseGeocode(lat, lng);
            setLocating(false);
            const result = await checkCoordinates(lat, lng, {
              showToast,
              addressText: resolvedAddress,
            });
            resolve(result);
          },
          (geoErr) => {
            setLocating(false);
            let msg = 'Unable to fetch your current location. Please enable GPS/location services and try again.';
            if (geoErr.code === geoErr.PERMISSION_DENIED) {
              msg = 'Location permission denied. Please allow location access in your browser settings and click "My Current Location" again.';
            } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
              msg = 'GPS location is currently unavailable. Please ensure location services are turned on.';
            } else if (geoErr.code === geoErr.TIMEOUT) {
              msg = 'Location request timed out. Please check your GPS/signal and try again.';
            }
            setError(msg);
            if (showToast) toast.error(msg);
            resolve(null);
          },
          {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 60000,
          }
        );
      });
    },
    [checkCoordinates]
  );

  const selectAddress = useCallback(
    async (address, { showToast = false } = {}) => {
      setSelectedAddress(address || null);
      if (address && address.latitude != null && address.longitude != null) {
        return checkCoordinates(address.latitude, address.longitude, {
          showToast,
          addressText: address.addressLine || '',
        });
      }
      return null;
    },
    [checkCoordinates]
  );

  const clearLocation = useCallback(() => {
    setCoords(null);
    setCustomerAddress('');
    setEligibility(null);
    setRouteInfo(null);
    setSelectedAddress(null);
    setError('');
    persistLocation(null);
  }, [persistLocation]);

  // Re-verify stored coordinates whenever restaurant coordinates/radius/deliveryEnabled change
  useEffect(() => {
    const signature = [
      status?.restaurantLatitude,
      status?.restaurantLongitude,
      status?.maxDeliveryRadiusKm,
      status?.homeDeliveryEnabled,
    ].join('|');

    if (coords && signature !== lastSettingsSignatureRef.current) {
      lastSettingsSignatureRef.current = signature;
      checkCoordinates(coords.latitude, coords.longitude, { showToast: false });
    } else {
      lastSettingsSignatureRef.current = signature;
    }
  }, [
    status?.restaurantLatitude,
    status?.restaurantLongitude,
    status?.maxDeliveryRadiusKm,
    status?.homeDeliveryEnabled,
    coords,
    checkCoordinates,
  ]);

  const maxRadiusKm = Number(
    eligibility?.maximumDeliveryRadiusKm ?? status?.maxDeliveryRadiusKm ?? 2.5
  );
  const homeDeliveryEnabled = status?.homeDeliveryEnabled !== false;
  const isVerified = eligibility !== null && coords !== null;
  const isEligible = Boolean(isVerified && eligibility?.deliveryAvailable && homeDeliveryEnabled);
  const isOutOfRange = Boolean(isVerified && !eligibility?.deliveryAvailable);

  return (
    <DeliveryContext.Provider
      value={{
        coords,
        customerAddress,
        eligibility,
        routeInfo,
        checking,
        locating,
        error,
        selectedAddress,
        maxRadiusKm,
        homeDeliveryEnabled,
        isVerified,
        isEligible,
        isOutOfRange,
        detectCurrentLocation,
        checkCoordinates,
        selectAddress,
        clearLocation,
        setError,
      }}
    >
      {children}
    </DeliveryContext.Provider>
  );
};

export const useDelivery = () => {
  const context = useContext(DeliveryContext);
  if (!context) {
    throw new Error('useDelivery must be used within DeliveryProvider');
  }
  return context;
};
