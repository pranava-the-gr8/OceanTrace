"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";

export default function LocationPickerMapInner({
  latitude,
  longitude,
  onSelect,
  interactive = true,
  heightClass = "h-72",
}: {
  latitude: number | null;
  longitude: number | null;
  onSelect?: (lat: number, lng: number) => void;
  interactive?: boolean;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = latitude ?? 36.6182;
    const initialLng = longitude ?? -121.9015;
    const initialZoom = latitude !== null && longitude !== null ? 10 : 2;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    if (interactive && onSelect) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(
          ((((e.latlng.lng + 180) % 360) + 360) % 360 - 180).toFixed(6)
        );
        onSelect(lat, lng);
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null || Number.isNaN(latitude) || Number.isNaN(longitude)) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const pinIcon = L.divIcon({
      className: "oceantrace-picker-pin",
      html: `<div style="background:#0d9488;width:22px;height:22px;border-radius:9999px;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.45);"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    if (!markerRef.current) {
      markerRef.current = L.marker([latitude, longitude], {
        icon: pinIcon,
      }).addTo(map);
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }

    map.panTo([latitude, longitude]);
  }, [latitude, longitude]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {interactive && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-md bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
          Click anywhere on the map to set exact GPS coordinates
        </div>
      )}
    </div>
  );
}
