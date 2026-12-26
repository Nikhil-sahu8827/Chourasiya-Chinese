import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { FiMaximize2, FiPlus, FiMinus } from 'react-icons/fi';

function createPinIcon(color, label) {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      display:flex;
      align-items:center;
      justify-content:center;
      width:28px;
      height:28px;
      border-radius:50%;
      background:${color};
      color:#fff;
      font-weight:700;
      font-size:12px;
      border:3px solid #fff;
      box-shadow:0 4px 12px rgba(0,0,0,0.35);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export const RouteMap = ({
  originLat,
  originLng,
  originAddress,
  originLabel = 'Restaurant Address',
  destinationLat,
  destinationLng,
  destinationAddress,
  destinationLabel = 'My Current Location',
  distanceKm,
  durationText,
  routeCoordinates,
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) {
      return;
    }

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      scrollWheelZoom: false,
    }).setView([originLat || 22.7676, originLng || 75.8577], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (
      !map ||
      !group ||
      !Number.isFinite(originLat) ||
      !Number.isFinite(originLng) ||
      !Number.isFinite(destinationLat) ||
      !Number.isFinite(destinationLng)
    ) {
      return;
    }

    group.clearLayers();

    const originLatLng = [originLat, originLng];
    const destLatLng = [destinationLat, destinationLng];

    const originMarker = L.marker(originLatLng, { icon: createPinIcon('#dc2626', 'A') }).bindPopup(
      `<strong>${originLabel}</strong><br/>${originAddress || ''}`
    );
    const destMarker = L.marker(destLatLng, { icon: createPinIcon('#059669', 'B') }).bindPopup(
      `<strong>${destinationLabel}</strong><br/>${destinationAddress || ''}`
    );

    originMarker.addTo(group);
    destMarker.addTo(group);

    const routePoints =
      Array.isArray(routeCoordinates) && routeCoordinates.length > 1
        ? routeCoordinates
        : [originLatLng, destLatLng];

    const polyline = L.polyline(routePoints, {
      color: '#dc2626',
      weight: 4,
      opacity: 0.85,
      lineJoin: 'round',
    }).addTo(group);

    const bounds = polyline.getBounds();
    bounds.extend(originLatLng);
    bounds.extend(destLatLng);
    map.fitBounds(bounds, { padding: [36, 36] });
  }, [originLat, originLng, originAddress, originLabel, destinationLat, destinationLng, destinationAddress, destinationLabel, routeCoordinates]);

  const handleFitRoute = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      Array.isArray(routeCoordinates) && routeCoordinates.length > 1
        ? routeCoordinates
        : [
            [originLat, originLng],
            [destinationLat, destinationLng],
          ]
    );
    map.fitBounds(bounds, { padding: [36, 36] });
  };

  return (
    <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-100 h-52 sm:h-60">
      <div className="absolute top-2.5 left-2.5 z-[400] flex items-center gap-1.5">
        {distanceKm != null && (
          <span className="px-2.5 py-1 rounded-full bg-gray-900/85 text-white text-[11px] font-bold shadow">
            {Number(distanceKm).toFixed(2)} km
          </span>
        )}
        {durationText && (
          <span className="px-2.5 py-1 rounded-full bg-white/95 text-gray-800 text-[11px] font-bold shadow">
            {durationText}
          </span>
        )}
      </div>

      <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomIn()}
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white text-gray-700 shadow flex items-center justify-center border border-gray-200"
          aria-label="Zoom in"
        >
          <FiPlus className="text-xs" />
        </button>
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomOut()}
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white text-gray-700 shadow flex items-center justify-center border border-gray-200"
          aria-label="Zoom out"
        >
          <FiMinus className="text-xs" />
        </button>
        <button
          type="button"
          onClick={handleFitRoute}
          className="w-7 h-7 rounded-lg bg-white/95 hover:bg-white text-gray-700 shadow flex items-center justify-center border border-gray-200"
          aria-label="Fit route"
        >
          <FiMaximize2 className="text-xs" />
        </button>
      </div>

      <div ref={mapContainerRef} className="w-full h-full" />
    </div>
  );
};
