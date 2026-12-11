"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Flame, Layers, Eye } from "lucide-react";

export interface MapImagePoint {
  id: string;
  imageUrl: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
  waterBody: string;
  detectedCount: number;
  debrisDensityScore: number;
  provider: "roboflow" | "mock";
  uploaderName: string;
}

export interface MapLabPoint {
  id: string;
  sampleId: string;
  labName: string;
  medium: string;
  concentration: number;
  concentrationUnit: string;
  polymers: string[];
  method: string;
  latitude: number;
  longitude: number;
  sampledAt: string;
}

function densityHex(score: number): string {
  if (score >= 75) return "#ef4444";
  if (score >= 50) return "#f97316";
  if (score >= 25) return "#f59e0b";
  return "#10b981";
}

export default function OceanGlobalMapInner({
  images,
  labs,
  heightClass = "h-[520px]",
}: {
  images: MapImagePoint[];
  labs: MapLabPoint[];
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [showHeatmap, setShowHeatmap] = useState(false);
  const [enableClustering, setEnableClustering] = useState(true);
  const [showImages, setShowImages] = useState(true);
  const [showLabs, setShowLabs] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(2);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [24, 8],
      zoom: 2,
      minZoom: 2,
      worldCopyJump: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;
    mapRef.current = map;

    const onViewChange = () => {
      setZoomLevel(map.getZoom());
    };
    map.on("zoomend", onViewChange);

    return () => {
      map.off("zoomend", onViewChange);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Render markers and optional zoom-based spatial clusters
  useEffect(() => {
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    type UnifiedItem =
      | { kind: "image"; lat: number; lng: number; weight: number; data: MapImagePoint }
      | { kind: "lab"; lat: number; lng: number; weight: number; data: MapLabPoint };

    const allItems: UnifiedItem[] = [];
    if (showImages) {
      for (const img of images) {
        allItems.push({
          kind: "image",
          lat: img.latitude,
          lng: img.longitude,
          weight: img.debrisDensityScore,
          data: img,
        });
      }
    }
    if (showLabs) {
      for (const lab of labs) {
        allItems.push({
          kind: "lab",
          lat: lab.latitude,
          lng: lab.longitude,
          weight: Math.min(100, lab.concentration * 2),
          data: lab,
        });
      }
    }

    if (enableClustering && zoomLevel <= 8) {
      // Cell size in degrees shrinks smoothly as user zooms in
      const cellDeg = 45 / Math.pow(2, Math.max(0, zoomLevel - 1));
      const clusters = new Map<string, UnifiedItem[]>();

      for (const item of allItems) {
        const gx = Math.floor((item.lng + 180) / cellDeg);
        const gy = Math.floor((item.lat + 90) / cellDeg);
        const key = `${gx}:${gy}`;
        const list = clusters.get(key) ?? [];
        list.push(item);
        clusters.set(key, list);
      }

      for (const bucket of clusters.values()) {
        if (bucket.length === 1) {
          renderSingleMarker(bucket[0], group);
        } else {
          const avgLat =
            bucket.reduce((s, b) => s + b.lat, 0) / bucket.length;
          const avgLng =
            bucket.reduce((s, b) => s + b.lng, 0) / bucket.length;
          const maxWeight = Math.max(...bucket.map((b) => b.weight));
          const color = densityHex(maxWeight);

          const icon = L.divIcon({
            className: "oceantrace-cluster-icon",
            html: `<div style="background:${color};width:38px;height:38px;border-radius:9999px;border:3px solid rgba(255,255,255,0.92);box-shadow:0 4px 14px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:13px;">${bucket.length}</div>`,
            iconSize: [38, 38],
            iconAnchor: [19, 19],
          });

          const clusterMarker = L.marker([avgLat, avgLng], { icon });
          clusterMarker.on("click", () => {
            map.setView([avgLat, avgLng], Math.min(14, zoomLevel + 3));
          });
          clusterMarker.bindTooltip(
            `${bucket.length} marine observations — click to zoom in`,
            { direction: "top" }
          );
          clusterMarker.addTo(group);
        }
      }
    } else {
      for (const item of allItems) {
        renderSingleMarker(item, group);
      }
    }

    function renderSingleMarker(
      item: UnifiedItem,
      targetGroup: L.LayerGroup
    ) {
      if (item.kind === "image") {
        const img = item.data;
        const color = densityHex(img.debrisDensityScore);
        const icon = L.divIcon({
          className: "oceantrace-img-pin",
          html: `<div style="background:${color};width:18px;height:18px;border-radius:9999px;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const simHtml =
          img.provider === "mock"
            ? `<span style="display:inline-block;margin-top:4px;padding:1px 6px;border-radius:999px;background:#eef2ff;color:#3730a3;font-size:10px;font-weight:600;">Simulated detection</span>`
            : "";

        const marker = L.marker([img.latitude, img.longitude], { icon });
        marker.bindPopup(`
          <div style="min-width:210px;font-size:12px;line-height:1.45;">
            <div style="font-weight:700;margin-bottom:4px;text-transform:capitalize;">${img.waterBody} Macro-Debris Survey</div>
            <div>Detected items: <strong>${img.detectedCount}</strong></div>
            <div>Debris density: <strong>${img.debrisDensityScore.toFixed(1)} / 100</strong></div>
            <div style="color:#64748b;font-size:11px;">${img.capturedAt.slice(0, 10)} • (${img.latitude.toFixed(3)}, ${img.longitude.toFixed(3)})</div>
            ${simHtml}
            <div style="margin-top:8px;display:flex;gap:8px;">
              <a href="/images/${img.id}" style="color:#0d9488;font-weight:600;text-decoration:underline;">View Image</a>
              <a href="/report?lat=${img.latitude}&lng=${img.longitude}" style="color:#0284c7;font-weight:600;text-decoration:underline;">Area Report</a>
            </div>
          </div>
        `);
        marker.addTo(targetGroup);
      } else {
        const lab = item.data;
        const icon = L.divIcon({
          className: "oceantrace-lab-pin",
          html: `<div style="background:#0d9488;width:18px;height:18px;transform:rotate(45deg);border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const marker = L.marker([lab.latitude, lab.longitude], { icon });
        marker.bindPopup(`
          <div style="min-width:210px;font-size:12px;line-height:1.45;">
            <div style="font-weight:700;color:#0d9488;margin-bottom:4px;">Verified Microplastics (${lab.sampleId})</div>
            <div>Lab: <strong>${lab.labName}</strong></div>
            <div>Reading: <strong>${lab.concentration} ${lab.concentrationUnit}</strong> (${lab.medium})</div>
            <div>Polymers: <strong>${lab.polymers.join(", ")}</strong> (${lab.method})</div>
            <div style="margin-top:8px;display:flex;gap:8px;">
              <a href="/labs/${lab.id}" style="color:#0d9488;font-weight:600;text-decoration:underline;">Lab Details</a>
              <a href="/report?lat=${lab.latitude}&lng=${lab.longitude}" style="color:#0284c7;font-weight:600;text-decoration:underline;">Area Report</a>
            </div>
          </div>
        `);
        marker.addTo(targetGroup);
      }
    }
  }, [images, labs, showImages, showLabs, enableClustering, zoomLevel]);

  // Canvas Heatmap Overlay synchronized with Leaflet pan/zoom
  useEffect(() => {
    const map = mapRef.current;
    const canvas = heatCanvasRef.current;
    if (!map || !canvas) return;

    const drawHeat = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const size = map.getSize();
      canvas.width = size.x;
      canvas.height = size.y;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!showHeatmap) return;

      const points: Array<{ lat: number; lng: number; intensity: number }> = [];
      if (showImages) {
        for (const img of images) {
          points.push({
            lat: img.latitude,
            lng: img.longitude,
            intensity: Math.max(0.2, img.debrisDensityScore / 100),
          });
        }
      }
      if (showLabs) {
        for (const lab of labs) {
          const norm =
            lab.concentrationUnit === "particles/kg"
              ? Math.min(1, (lab.concentration * 0.1) / 50)
              : Math.min(1, lab.concentration / 50);
          points.push({
            lat: lab.latitude,
            lng: lab.longitude,
            intensity: Math.max(0.25, norm),
          });
        }
      }

      const radiusPx = Math.max(28, Math.min(72, map.getZoom() * 9));

      for (const pt of points) {
        const containerPt = map.latLngToContainerPoint([pt.lat, pt.lng]);
        if (
          containerPt.x < -radiusPx ||
          containerPt.y < -radiusPx ||
          containerPt.x > canvas.width + radiusPx ||
          containerPt.y > canvas.height + radiusPx
        ) {
          continue;
        }

        const grad = ctx.createRadialGradient(
          containerPt.x,
          containerPt.y,
          2,
          containerPt.x,
          containerPt.y,
          radiusPx
        );
        const alpha = 0.55 * pt.intensity;
        if (pt.intensity >= 0.7) {
          grad.addColorStop(0, `rgba(239, 68, 68, ${alpha + 0.2})`);
          grad.addColorStop(0.5, `rgba(249, 115, 22, ${alpha})`);
        } else if (pt.intensity >= 0.4) {
          grad.addColorStop(0, `rgba(245, 158, 11, ${alpha + 0.18})`);
          grad.addColorStop(0.55, `rgba(20, 184, 166, ${alpha * 0.8})`);
        } else {
          grad.addColorStop(0, `rgba(16, 185, 129, ${alpha + 0.15})`);
          grad.addColorStop(0.6, `rgba(14, 165, 233, ${alpha * 0.7})`);
        }
        grad.addColorStop(1, "rgba(14, 165, 233, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(containerPt.x, containerPt.y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawHeat();
    map.on("move zoom resize", drawHeat);
    return () => {
      map.off("move zoom resize", drawHeat);
    };
  }, [images, labs, showHeatmap, showImages, showLabs]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
              showHeatmap
                ? "bg-orange-600 text-white shadow-sm"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            {showHeatmap ? "Heatmap Layer: ON" : "Toggle Heatmap"}
          </button>

          <button
            type="button"
            onClick={() => setEnableClustering((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
              enableClustering
                ? "bg-teal-600 text-white shadow-sm"
                : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Clustering: {enableClustering ? "ON" : "OFF"}
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={showImages}
              onChange={(e) => setShowImages(e.target.checked)}
              className="accent-teal-600"
            />
            <Eye className="h-3.5 w-3.5 text-amber-500" />
            Images ({images.length})
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={showLabs}
              onChange={(e) => setShowLabs(e.target.checked)}
              className="accent-teal-600"
            />
            Verified Labs ({labs.length})
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Low
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Moderate
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 bg-teal-600" /> Lab Sample
          </span>
        </div>
      </div>

      <div className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-slate-800 ${heightClass}`}>
        <div ref={containerRef} className="h-full w-full" />
        <canvas
          ref={heatCanvasRef}
          className="pointer-events-none absolute inset-0 z-[400]"
        />
      </div>
    </div>
  );
}
