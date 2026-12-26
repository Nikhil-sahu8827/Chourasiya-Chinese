import axiosClient from './axiosClient';

function formatDuration(totalSeconds) {
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const totalMinutes = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min${minutes === 1 ? '' : 's'}`;
  if (minutes === 0) return `${hours} hr${hours === 1 ? '' : 's'}`;
  return `${hours} hr ${minutes} min`;
}

export const deliveryApi = {
  checkEligibility: ({ latitude, longitude }) =>
    axiosClient.post('/delivery/check-eligibility', { latitude, longitude }),

  reverseGeocode: async (lat, lng) => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=jsonv2`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Reverse geocode failed');
      const data = await res.json();
      if (data?.display_name) {
        return data.display_name;
      }
    } catch {
      // Fallback to formatted coordinates if reverse-geocoding is unavailable
    }
    return `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
  },

  fetchRouteDetails: async (originLat, originLng, destLat, destLng) => {
    try {
      const coords = `${originLng},${originLat};${destLng},${destLat}`;
      const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('OSRM failed');
      const data = await res.json();
      if (data.code === 'Ok' && data.routes?.length) {
        const route = data.routes[0];
        const durationSeconds = Math.round(route.duration);
        const routeCoordinates = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
        return {
          routeCoordinates,
          durationText: formatDuration(durationSeconds),
        };
      }
    } catch {
      // Fallback to straight-line coordinates
    }
    return {
      routeCoordinates: [
        [originLat, originLng],
        [destLat, destLng],
      ],
      durationText: null,
    };
  },

  // Saved delivery addresses (authenticated customers)
  getAddresses: () => axiosClient.get('/addresses'),
  createAddress: (payload) => axiosClient.post('/addresses', payload),
  updateAddress: (id, payload) => axiosClient.put(`/addresses/${id}`, payload),
  deleteAddress: (id) => axiosClient.delete(`/addresses/${id}`),
};
