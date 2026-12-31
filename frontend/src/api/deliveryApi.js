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

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export const deliveryApi = {
  checkEligibility: ({ latitude, longitude }) =>
    axiosClient.post('/delivery/check-eligibility', { latitude, longitude }),

  reverseGeocode: async (
    lat,
    lng,
    { timeoutMs = 8000, maxRetries = 4, retryDelayMs = 1500, signal } = {}
  ) => {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=jsonv2`;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const attemptController = new AbortController();
      const onParentAbort = () => attemptController.abort();
      signal?.addEventListener('abort', onParentAbort, { once: true });
      const timeoutId = setTimeout(() => attemptController.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: attemptController.signal,
        });
        if (!res.ok) {
          // Do not retry non-transient 4xx responses (except 408 timeout and 429 rate-limit)
          if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
            return null;
          }
          throw new Error(`Reverse geocode failed with status ${res.status}`);
        }
        const data = await res.json();
        return data?.display_name || null;
      } catch (err) {
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        if (attempt >= maxRetries) {
          return null;
        }
        const backoffMs = Math.round(retryDelayMs * Math.pow(1.6, attempt));
        await sleep(backoffMs, signal);
      } finally {
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', onParentAbort);
      }
    }
    return null;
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
