"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import type { AreaReportQuery } from "@/lib/area-report-service";

interface SimplePoint {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  kind: "image" | "lab";
}

export default function AreaSelectorMapInner({
  query,
  onChangeQuery,
  points,
}: {
  query: AreaReportQuery;
  onChangeQuery: (next: AreaReportQuery) => void;
  points: SimplePoint[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const shapeLayerRef = useRef<L.LayerGroup | null>(null);
  const pointsLayerRef = useRef<L.LayerGroup | null>(null);
  const [boxFirstCorner, setBoxFirstCorner] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const queryRef = useRef(query);
  const cornerRef = useRef(boxFirstCorner);

  useEffect(() => {
    queryRef.current = query;
    cornerRef.current = boxFirstCorner;
  }, [query, boxFirstCorner]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [query.centerLat ?? 36.6182, query.centerLng ?? -121.9015],
      zoom: 10,
      minZoom: 2,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    shapeLayerRef.current = L.layerGroup().addTo(map);
    pointsLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      const clickedLat = Number(e.latlng.lat.toFixed(5));
      const clickedLng = Number(e.latlng.lng.toFixed(5));
      const currentQ = queryRef.current;

      if (currentQ.mode === "radius") {
        onChangeQuery({
          ...currentQ,
          mode: "radius",
          centerLat: clickedLat,
          centerLng: clickedLng,
          radiusKm: currentQ.radiusKm ?? 10,
        });
      } else {
        const first = cornerRef.current;
        if (!first) {
          setBoxFirstCorner({ lat: clickedLat, lng: clickedLng });
        } else {
          const minLat = Math.min(first.lat, clickedLat);
          const maxLat = Math.max(first.lat, clickedLat);
          const minLng = Math.min(first.lng, clickedLng);
          const maxLng = Math.max(first.lng, clickedLng);
          setBoxFirstCorner(null);
          onChangeQuery({
            ...currentQ,
            mode: "bbox",
            minLat,
            minLng,
            maxLat,
            maxLng,
          });
        }
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw active circle or bounding rectangle
  useEffect(() => {
    const map = mapRef.current;
    const group = shapeLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (query.mode === "radius") {
      const cLat = query.centerLat ?? 36.6182;
      const cLng = query.centerLng ?? -121.9015;
      const rKm = query.radiusKm ?? 10;

      const circle = L.circle([cLat, cLng], {
        radius: rKm * 1000,
        color: "#0d9488",
        weight: 2.5,
        fillColor: "#14b8a6",
        fillOpacity: 0.16,
      }).addTo(group);

      const centerPin = L.circleMarker([cLat, cLng], {
        radius: 6,
        color: "#ffffff",
        weight: 2,
        fillColor: "#0b2545",
        fillOpacity: 1,
      }).addTo(group);
      centerPin.bindTooltip(`Center (${cLat.toFixed(4)}, ${cLng.toFixed(4)})`);

      map.fitBounds(circle.getBounds(), { padding: [28, 28], maxZoom: 13 });
    } else {
      const minLat = query.minLat ?? 36.55;
      const maxLat = query.maxLat ?? 36.68;
      const minLng = query.minLng ?? -121.96;
      const maxLng = query.maxLng ?? -121.82;

      const bounds: L.LatLngBoundsExpression = [
        [minLat, minLng],
        [maxLat, maxLng],
      ];

      const rect = L.rectangle(bounds, {
        color: "#0284c7",
        weight: 2.5,
        dashArray: "6 4",
        fillColor: "#0ea5e9",
        fillOpacity: 0.16,
      }).addTo(group);

      if (boxFirstCorner) {
        L.circleMarker([boxFirstCorner.lat, boxFirstCorner.lng], {
          radius: 7,
          color: "#f59e0b",
          fillColor: "#f59e0b",
          fillOpacity: 0.9,
        })
          .bindTooltip("Corner 1 set — click opposite corner", {
            permanent: true,
          })
          .addTo(group);
      } else {
        map.fitBounds(rect.getBounds(), { padding: [28, 28], maxZoom: 13 });
      }
    }
  }, [query, boxFirstCorner]);

  // Render matched observations inside area
  useEffect(() => {
    const pGroup = pointsLayerRef.current;
    if (!pGroup) return;
    pGroup.clearLayers();

    for (const pt of points) {
      const marker = L.circleMarker([pt.latitude, pt.longitude], {
        radius: 6,
        color: "#ffffff",
        weight: 1.5,
        fillColor: pt.kind === "image" ? "#f97316" : "#0d9488",
        fillOpacity: 0.95,
      });
      marker.bindTooltip(pt.label);
      marker.addTo(pGroup);
    }
  }, [points]);

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-slate-800">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg bg-slate-900/85 px-3 py-1.5 text-xs font-medium text-white shadow backdrop-blur-sm">
        {query.mode === "radius"
          ? "Radius Mode: Click anywhere on the map to reposition the survey circle."
          : boxFirstCorner
            ? "Rectangle Mode: Click the second (opposite) corner on the map to complete your bounding box."
            : "Rectangle Mode: Click two opposite corners on the map to draw a custom bounding box."}
      </div>
    </div>
  );
}
