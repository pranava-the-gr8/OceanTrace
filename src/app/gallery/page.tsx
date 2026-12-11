"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Search, ChevronLeft, ChevronRight, Upload } from "lucide-react";
import {
  DensityScorePill,
  SimulatedDetectionBadge,
} from "@/components/Badges";

interface GalleryItem {
  id: string;
  imageUrl: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
  waterBody: string;
  notes: string | null;
  detectedCount: number;
  classSummary: Record<string, number>;
  debrisDensityScore: string;
  provider: "roboflow" | "mock";
  uploaderName: string;
}

const REGION_PRESETS: Record<
  string,
  { label: string; bbox?: [number, number, number, number] }
> = {
  all: { label: "Global (All Coastlines)" },
  north_america: { label: "North America Pacific", bbox: [24, -135, 52, -114] },
  europe: { label: "Europe & Mediterranean", bbox: [34, -10, 60, 30] },
  east_asia: { label: "East Asia & Tokyo Bay", bbox: [22, 120, 45, 146] },
  south_asia: { label: "South Asia & Arabian Sea", bbox: [6, 66, 25, 90] },
  southern: { label: "Southern Hemisphere (AU / BR)", bbox: [-40, -60, -5, 160] },
};

export default function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [region, setRegion] = useState("all");
  const [minDetections, setMinDetections] = useState("0");
  const [waterBody, setWaterBody] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", "9");
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (minDetections && Number(minDetections) > 0) {
      params.set("minDetections", minDetections);
    }
    if (waterBody) params.set("waterBody", waterBody);

    const preset = REGION_PRESETS[region];
    if (preset?.bbox) {
      params.set("minLat", String(preset.bbox[0]));
      params.set("minLng", String(preset.bbox[1]));
      params.set("maxLat", String(preset.bbox[2]));
      params.set("maxLng", String(preset.bbox[3]));
    }

    fetch(`/api/upload-image?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setItems(data.items ?? []);
        setTotalPages(data.pagination?.totalPages ?? 1);
        setTotal(data.pagination?.total ?? 0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, startDate, endDate, region, minDetections, waterBody]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Public Marine Debris Image Gallery
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Browse {total} geolocated coastal surveys with computer-vision plastic classifications.
          </p>
        </div>

        <Link
          href="/upload-image"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
        >
          <Upload className="h-4 w-4" />
          Upload New Image
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="gal-region"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Region / Bounding Box
          </label>
          <select
            id="gal-region"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            {Object.entries(REGION_PRESETS).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="gal-water"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Water Body
          </label>
          <select
            id="gal-water"
            value={waterBody}
            onChange={(e) => {
              setWaterBody(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Water Bodies</option>
            <option value="beach">Beach</option>
            <option value="ocean">Ocean</option>
            <option value="estuary">Estuary</option>
            <option value="river">River</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="gal-min-det"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Min Detected Items
          </label>
          <input
            id="gal-min-det"
            type="number"
            min={0}
            max={50}
            value={minDetections}
            onChange={(e) => {
              setMinDetections(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="gal-start"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Captured From
          </label>
          <input
            id="gal-start"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="gal-end"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Captured To
          </label>
          <input
            id="gal-end"
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Search className="h-8 w-8 text-slate-400" />
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            No surveys match these filters
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing the date range or lowering the minimum detection count.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/images/${item.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={`${item.waterBody} plastic debris detection`}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                  <DensityScorePill score={Number(item.debrisDensityScore)} />
                  {item.provider === "mock" && (
                    <SimulatedDetectionBadge compact />
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                      {item.waterBody}
                    </span>
                    <span className="tabular-nums">
                      {item.capturedAt.slice(0, 10)}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                    {item.detectedCount} Plastic{" "}
                    {item.detectedCount === 1 ? "Item" : "Items"} Detected
                  </h2>
                  {item.notes && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {item.notes}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(item.classSummary ?? {}).map(([cls, cnt]) => (
                      <span
                        key={cls}
                        className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {cls}: {cnt}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 tabular-nums">
                      <MapPin className="h-3.5 w-3.5" />
                      {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}
                    </span>
                    <span className="truncate pl-2">{item.uploaderName}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
