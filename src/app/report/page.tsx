"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FileDown,
  FileSpreadsheet,
  Calculator,
  CircleDot,
  SquareDashedMousePointer,
  RefreshCw,
} from "lucide-react";
import { AreaSelectorMap } from "@/components/maps/AreaSelectorMap";
import { ReportCharts } from "@/components/ReportCharts";
import {
  DensityScorePill,
  RiskBadge,
  SimulatedDetectionBadge,
} from "@/components/Badges";
import type {
  AreaReportQuery,
  AreaReportResult,
} from "@/lib/area-report-service";
import { useToast } from "@/components/ToastProvider";

const HOTSPOT_PRESETS = [
  { name: "Monterey Bay, USA", lat: 36.6182, lng: -121.9015, radiusKm: 10 },
  { name: "Barcelona Coast, Spain", lat: 41.3795, lng: 2.204, radiusKm: 10 },
  { name: "Tokyo Bay, Japan", lat: 35.615, lng: 139.808, radiusKm: 10 },
  { name: "Mumbai Creek, India", lat: 19.078, lng: 72.828, radiusKm: 10 },
  { name: "Scheveningen, North Sea", lat: 52.108, lng: 4.272, radiusKm: 10 },
  { name: "Coral Sea Reef, Australia", lat: -16.915, lng: 145.781, radiusKm: 10 },
];

const PRESET_RADII = [1, 5, 10, 25] as const;

function AreaReportContent() {
  const searchParams = useSearchParams();
  const toast = useToast();

  const initLat = Number(searchParams.get("lat") || "36.6182");
  const initLng = Number(searchParams.get("lng") || "-121.9015");

  const [query, setQuery] = useState<AreaReportQuery>({
    mode: "radius",
    centerLat: Number.isFinite(initLat) ? initLat : 36.6182,
    centerLng: Number.isFinite(initLng) ? initLng : -121.9015,
    radiusKm: 10,
    minLat: 36.55,
    minLng: -121.97,
    maxLat: 36.68,
    maxLng: -121.82,
    startDate: "",
    endDate: "",
  });

  const [report, setReport] = useState<AreaReportResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  const buildApiBody = useCallback((q: AreaReportQuery) => {
    if (q.mode === "radius") {
      return {
        mode: "radius" as const,
        centerLat: q.centerLat ?? 36.6182,
        centerLng: q.centerLng ?? -121.9015,
        radiusKm: q.radiusKm ?? 10,
        ...(q.startDate ? { startDate: q.startDate } : {}),
        ...(q.endDate ? { endDate: q.endDate } : {}),
      };
    }
    return {
      mode: "bbox" as const,
      minLat: q.minLat ?? 36.55,
      minLng: q.minLng ?? -121.97,
      maxLat: q.maxLat ?? 36.68,
      maxLng: q.maxLng ?? -121.82,
      ...(q.startDate ? { startDate: q.startDate } : {}),
      ...(q.endDate ? { endDate: q.endDate } : {}),
    };
  }, []);

  const fetchReport = useCallback(
    async (targetQuery: AreaReportQuery) => {
      setLoading(true);
      try {
        const res = await fetch("/api/area-report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildApiBody(targetQuery)),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Failed to compute area report.");
          return;
        }
        setReport(data as AreaReportResult);
      } catch {
        toast.error("Network error computing area pollution report.");
      } finally {
        setLoading(false);
      }
    },
    [buildApiBody, toast]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/area-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildApiBody(query)),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data && !data.error) {
          setReport(data as AreaReportResult);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateAndRun = (nextQuery: AreaReportQuery) => {
    setQuery(nextQuery);
    void fetchReport(nextQuery);
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const res = await fetch("/api/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildApiBody(query)),
      });
      if (!res.ok) {
        toast.error("Failed to generate PDF report.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `oceantrace-pollution-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("PDF Area Pollution Report downloaded.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await fetch("/api/export-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildApiBody(query)),
      });
      if (!res.ok) {
        toast.error("Failed to generate CSV export.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `oceantrace-raw-data-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Raw CSV telemetry downloaded.");
    } finally {
      setExportingCsv(false);
    }
  };

  const matchedMapPoints = [
    ...(report?.images.map((i) => ({
      id: i.id,
      latitude: i.latitude,
      longitude: i.longitude,
      label: `Image: ${i.detectedCount} items (Density ${i.debrisDensityScore})`,
      kind: "image" as const,
    })) ?? []),
    ...(report?.verifiedLabs.map((l) => ({
      id: l.id,
      latitude: l.latitude,
      longitude: l.longitude,
      label: `Verified Lab ${l.sampleId}: ${l.concentration} ${l.concentrationUnit}`,
      kind: "lab" as const,
    })) ?? []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Exports */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Combined Area Pollution Assessment Report
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select a coastal circle radius or draw a bounding box on the map to synthesize macro-plastic vision detections and verified microplastic lab measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportingCsv || loading}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:border-teal-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            {exportingCsv ? "Exporting CSV..." : "Export Raw CSV"}
          </button>

          <button
            type="button"
            disabled={exportingPdf || loading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <FileDown className="h-4 w-4" />
            {exportingPdf ? "Generating PDF..." : "Download PDF Report"}
          </button>
        </div>
      </div>

      {/* Spatial Controls & Map */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-3">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                handleUpdateAndRun({
                  ...query,
                  mode: "radius",
                  centerLat: query.centerLat ?? 36.6182,
                  centerLng: query.centerLng ?? -121.9015,
                  radiusKm: query.radiusKm ?? 10,
                })
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                query.mode === "radius"
                  ? "bg-[#0B2545] text-white dark:bg-teal-600"
                  : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <CircleDot className="h-4 w-4" />
              Circle / Radius
            </button>

            <button
              type="button"
              onClick={() => {
                const cLat = query.centerLat ?? 36.6182;
                const cLng = query.centerLng ?? -121.9015;
                handleUpdateAndRun({
                  ...query,
                  mode: "bbox",
                  minLat: Number((cLat - 0.08).toFixed(4)),
                  maxLat: Number((cLat + 0.08).toFixed(4)),
                  minLng: Number((cLng - 0.1).toFixed(4)),
                  maxLng: Number((cLng + 0.1).toFixed(4)),
                });
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                query.mode === "bbox"
                  ? "bg-[#0B2545] text-white dark:bg-teal-600"
                  : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <SquareDashedMousePointer className="h-4 w-4" />
              Draw Rectangle
            </button>
          </div>

          {/* Coastal Quick-Select Hotspots */}
          <div>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Coastal Monitoring Hotspots
            </span>
            <div className="flex flex-wrap gap-1.5">
              {HOTSPOT_PRESETS.map((h) => (
                <button
                  key={h.name}
                  type="button"
                  onClick={() =>
                    handleUpdateAndRun({
                      ...query,
                      mode: "radius",
                      centerLat: h.lat,
                      centerLng: h.lng,
                      radiusKm: h.radiusKm,
                    })
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {h.name}
                </button>
              ))}
            </div>
          </div>

          {query.mode === "radius" ? (
            <div className="space-y-3">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Preset Radius (km)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_RADII.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        handleUpdateAndRun({ ...query, radiusKm: r })
                      }
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        query.radiusKm === r
                          ? "bg-teal-600 text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {r} km
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="rep-clat"
                    className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Center Latitude
                  </label>
                  <input
                    id="rep-clat"
                    type="number"
                    step="any"
                    value={query.centerLat ?? 36.6182}
                    onChange={(e) =>
                      setQuery((q) => ({
                        ...q,
                        centerLat: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rep-clng"
                    className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Center Longitude
                  </label>
                  <input
                    id="rep-clng"
                    type="number"
                    step="any"
                    value={query.centerLng ?? -121.9015}
                    onChange={(e) =>
                      setQuery((q) => ({
                        ...q,
                        centerLng: Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Min Lat (South)
                </label>
                <input
                  type="number"
                  step="any"
                  value={query.minLat ?? 36.55}
                  onChange={(e) =>
                    setQuery((q) => ({ ...q, minLat: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Max Lat (North)
                </label>
                <input
                  type="number"
                  step="any"
                  value={query.maxLat ?? 36.68}
                  onChange={(e) =>
                    setQuery((q) => ({ ...q, maxLat: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Min Lng (West)
                </label>
                <input
                  type="number"
                  step="any"
                  value={query.minLng ?? -121.97}
                  onChange={(e) =>
                    setQuery((q) => ({ ...q, minLng: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Max Lng (East)
                </label>
                <input
                  type="number"
                  step="any"
                  value={query.maxLng ?? -121.82}
                  onChange={(e) =>
                    setQuery((q) => ({ ...q, maxLng: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          {/* Optional Date Range */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="rep-start"
                className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
              >
                Start Date
              </label>
              <input
                id="rep-start"
                type="date"
                value={query.startDate ?? ""}
                onChange={(e) =>
                  setQuery((q) => ({ ...q, startDate: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label
                htmlFor="rep-end"
                className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
              >
                End Date
              </label>
              <input
                id="rep-end"
                type="date"
                value={query.endDate ?? ""}
                onChange={(e) =>
                  setQuery((q) => ({ ...q, endDate: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchReport(query)}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-teal-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Computing PostGIS Metrics..." : "Recompute Area Report"}
          </button>
        </div>

        <div className="lg:col-span-2">
          <AreaSelectorMap
            query={query}
            onChangeQuery={handleUpdateAndRun}
            points={matchedMapPoints}
          />
        </div>
      </div>

      {report && (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border-2 border-teal-600/40 bg-white p-5 shadow-sm dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pollution Index
                </span>
                <RiskBadge category={report.summary.riskCategory} size="sm" />
              </div>
              <p className="mt-2 text-4xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {report.summary.pollutionIndex.toFixed(1)}
                <span className="ml-1 text-sm font-medium text-slate-400">
                  / 100
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Macro {report.summary.macroNormalized.toFixed(1)} • Micro{" "}
                {report.summary.microNormalized.toFixed(1)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Survey Images & Debris
              </span>
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {report.summary.totalDetectedItems}{" "}
                <span className="text-sm font-medium text-slate-500">items</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {report.summary.imageCount} public coastal images
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Avg Debris-Density Score
              </span>
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {report.summary.avgDebrisDensity.toFixed(1)}
                <span className="ml-1 text-sm font-medium text-slate-400">
                  / 100
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                50% weight in Combined Pollution Index
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Verified Microplastics ({report.summary.labSampleCount})
              </span>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                Mean {report.summary.microplasticMean}
              </p>
              <p className="mt-1 text-xs tabular-nums text-slate-500">
                Median {report.summary.microplasticMedian} • Max{" "}
                {report.summary.microplasticMax}
              </p>
            </div>
          </div>

          {/* Documented Normalization Formula Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Calculator className="h-4 w-4 text-teal-600" />
              <span>
                Transparent Formula:{" "}
                <code className="rounded bg-slate-200/80 px-2 py-0.5 font-mono dark:bg-slate-800">
                  {report.formula.expression}
                </code>
              </span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-3 text-slate-600 dark:text-slate-300 md:grid-cols-2">
              <p>
                <strong>Macro-Debris (50%):</strong>{" "}
                {report.formula.macroNormalization}
              </p>
              <p>
                <strong>Microplastics (50%):</strong>{" "}
                {report.formula.microNormalization}
              </p>
            </div>
          </div>

          {/* Charts */}
          <ReportCharts
            monthlyTrend={report.monthlyTrend}
            polymerBreakdown={report.polymerBreakdown}
            macroClasses={report.macroClasses}
          />

          {/* Data Tables */}
          <div className="space-y-6">
            {/* Verified Lab Measurements Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Verified Microplastic Lab Samples in Area (
                  {report.verifiedLabs.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-3">Sample ID</th>
                      <th className="px-4 py-3">Laboratory</th>
                      <th className="px-4 py-3">Medium</th>
                      <th className="px-4 py-3">Concentration</th>
                      <th className="px-4 py-3">Polymers</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Sampled Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.verifiedLabs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          No verified microplastic reports inside this area.
                        </td>
                      </tr>
                    ) : (
                      report.verifiedLabs.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-mono font-bold text-teal-700 dark:text-teal-400">
                            <Link href={`/labs/${l.id}`} className="hover:underline">
                              {l.sampleId}
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-medium">{l.labName}</td>
                          <td className="px-4 py-3 capitalize">{l.medium}</td>
                          <td className="px-4 py-3 font-bold tabular-nums">
                            {l.concentration} {l.concentrationUnit}
                          </td>
                          <td className="px-4 py-3">{l.polymers.join(", ")}</td>
                          <td className="px-4 py-3">{l.method}</td>
                          <td className="px-4 py-3 tabular-nums">
                            {l.sampledAt.slice(0, 10)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Image Surveys Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Macro-Debris Image Detections in Area ({report.images.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Water Body</th>
                      <th className="px-4 py-3">Coordinates</th>
                      <th className="px-4 py-3">Detected Items</th>
                      <th className="px-4 py-3">Density Score</th>
                      <th className="px-4 py-3">Detection Engine</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.images.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          No coastal survey images inside this area.
                        </td>
                      </tr>
                    ) : (
                      report.images.map((img) => (
                        <tr
                          key={img.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3 tabular-nums">
                            {img.capturedAt.slice(0, 10)}
                          </td>
                          <td className="px-4 py-3 capitalize font-medium">
                            {img.waterBody}
                          </td>
                          <td className="px-4 py-3 font-mono">
                            {img.latitude.toFixed(4)}, {img.longitude.toFixed(4)}
                          </td>
                          <td className="px-4 py-3 font-bold tabular-nums">
                            {img.detectedCount}
                          </td>
                          <td className="px-4 py-3">
                            <DensityScorePill score={img.debrisDensityScore} />
                          </td>
                          <td className="px-4 py-3">
                            {img.provider === "mock" ? (
                              <SimulatedDetectionBadge compact />
                            ) : (
                              <span className="font-semibold text-teal-700 dark:text-teal-400">
                                Roboflow Hosted
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/images/${img.id}`}
                              className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
                            >
                              Inspect →
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="h-[520px] animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      }
    >
      <AreaReportContent />
    </Suspense>
  );
}
