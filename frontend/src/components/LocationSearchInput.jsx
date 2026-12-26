import React, { useState } from 'react';
import { FiSearch, FiMapPin, FiLoader } from 'react-icons/fi';

/**
 * Allows users (especially on desktop/Wi-Fi where browser geolocation is IP-based)
 * to search for their area/landmark via OpenStreetMap Nominatim or paste "lat, lng".
 */
export const LocationSearchInput = ({
  onSelectLocation,
  placeholder = 'Search your area / street (e.g. Sanwer Road, Indore)',
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setSearchError('');

    // Support direct "lat, lng" paste (e.g. from Google Maps)
    const coordMatch = trimmed.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (coordMatch) {
      const lat = Number(coordMatch[1]);
      const lng = Number(coordMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setResults([]);
        onSelectLocation({
          latitude: lat,
          longitude: lng,
          displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
        return;
      }
    }

    setSearching(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        setResults([]);
        setSearchError('No matching area found. Try adding city name (e.g. "Sanwer Road, Indore") or paste coordinates.');
      } else {
        setResults(data);
      }
    } catch {
      setSearchError('Could not search location right now. You can enter Latitude & Longitude manually below.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder={placeholder}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 bg-white text-xs outline-none focus:border-brand-500"
          />
        </div>
        <button
          type="button"
          disabled={searching || !query.trim()}
          onClick={handleSearch}
          className="px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-gray-300 text-white text-xs font-bold transition inline-flex items-center gap-1.5 shrink-0"
        >
          {searching ? <FiLoader className="animate-spin text-sm" /> : <FiSearch className="text-sm" />}
          <span>{searching ? 'Searching...' : 'Find'}</span>
        </button>
      </div>

      {searchError && <p className="text-[11px] text-amber-700">{searchError}</p>}

      {results.length > 0 && (
        <ul className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100 max-h-48 overflow-y-auto shadow-sm">
          {results.map((item) => (
            <li key={item.place_id}>
              <button
                type="button"
                onClick={() => {
                  const lat = Number(item.lat);
                  const lng = Number(item.lon);
                  setResults([]);
                  setQuery(item.display_name);
                  onSelectLocation({
                    latitude: lat,
                    longitude: lng,
                    displayName: item.display_name,
                  });
                }}
                className="w-full text-left px-3 py-2 hover:bg-brand-50/60 transition flex items-start gap-2 text-xs"
              >
                <FiMapPin className="text-brand-600 shrink-0 mt-0.5" />
                <span className="text-gray-700 line-clamp-2">{item.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
