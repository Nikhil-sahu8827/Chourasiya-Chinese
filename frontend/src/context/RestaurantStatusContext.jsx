import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { restaurantApi } from '../api/restaurantApi';
import { useWebSocket } from '../hooks/useWebSocket';

const RestaurantStatusContext = createContext(null);

export const RestaurantStatusProvider = ({ children }) => {
  const [status, setStatus] = useState({
    open: true,
    message: 'Loading restaurant hours...',
    openingTime: null,
    closingTime: null,
    nextOpeningTime: null,
    minimumOrderAmount: 150,
    whatsappNumber: '919876543210',
    restaurantName: 'Chourasiya Chinese 🍜',
    restaurantAddress: '88 Gourmet Boulevard, Indiranagar, Bengaluru, Karnataka 560038',
    maxDeliveryRadiusKm: 2.5,
    homeDeliveryEnabled: true,
  });
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await restaurantApi.getStatus();
      if (res.data && typeof res.data === 'object' && 'open' in res.data) {
        setStatus(res.data);
        return res.data;
      }
      return null;
    } catch (err) {
      console.error('Failed to fetch restaurant status:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const applySettingsSnapshot = useCallback((settings) => {
    if (!settings) return;
    setStatus((prev) => ({
      ...prev,
      restaurantName: settings.restaurantName || prev.restaurantName,
      restaurantAddress: settings.restaurantAddress || prev.restaurantAddress,
      whatsappNumber: settings.whatsappNumber || prev.whatsappNumber,
      minimumOrderAmount: settings.minimumOrderAmount ?? prev.minimumOrderAmount,
      restaurantLatitude: settings.restaurantLatitude ?? prev.restaurantLatitude,
      restaurantLongitude: settings.restaurantLongitude ?? prev.restaurantLongitude,
      maxDeliveryRadiusKm: settings.maxDeliveryRadiusKm ?? prev.maxDeliveryRadiusKm,
      homeDeliveryEnabled: settings.homeDeliveryEnabled ?? prev.homeDeliveryEnabled,
      timezone: settings.timezone || prev.timezone,
      manualOverride: settings.manualOverride || prev.manualOverride,
    }));
  }, []);

  useEffect(() => {
    if (status?.restaurantName) {
      document.title = `${status.restaurantName} | Authentic Fine Dining & Delivery`;
    }
  }, [status?.restaurantName]);

  useEffect(() => {
    fetchStatus();
    // Poll every 45 seconds for automatic open/close updates
    const interval = setInterval(fetchStatus, 45000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useWebSocket({
    topic: '/topic/restaurant/status',
    onMessage: (updatedStatus) => {
      if (updatedStatus) {
        setStatus(updatedStatus);
      }
    },
  });

  return (
    <RestaurantStatusContext.Provider
      value={{ status, loading, refreshStatus: fetchStatus, applySettingsSnapshot }}
    >
      {children}
    </RestaurantStatusContext.Provider>
  );
};

export const useRestaurantStatus = () => {
  const context = useContext(RestaurantStatusContext);
  if (!context) {
    throw new Error('useRestaurantStatus must be used within RestaurantStatusProvider');
  }
  return context;
};
