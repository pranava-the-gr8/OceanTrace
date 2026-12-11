"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { OceanGlobalMap } from "@/components/maps/OceanGlobalMap";
import type {
  MapImagePoint,
  MapLabPoint,
} from "@/components/maps/OceanGlobalMapInner";
import { BarChart3, Filter } from "lucide-react";

export default function FullMapPage() {
  const [images, setImages] = useState<MapImagePoint[]>([]);
  const [labs, setLabs] = useState<MapLabPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [waterFilter, setWaterFilter] = useState<string>("all");
  const [mediumFilter, setMediumFilter] = useState<string>("all");
  const [minDensity, setMinDensity] = useState<number>(0);

  useEffect(() => {
    fetch("/api/map-points")
      .then((r) => r.json())
      .then((data) => {
        setImages(data.images ?? []);
        setLabs(data.labs ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredImages = useMemo(() => {
    return images.filter((i) => {
      if (waterFilter !== "all" && i.waterBody !== waterFilter) return false;
      if (i.debrisDensityScore < minDensity) return false;
      return true;
    });
  }, [images, waterFilter, minDensity]);

  const filteredLabs = useMemo(() => {
    return labs.filter((l) => {
      if (mediumFilter !== "all" && l.medium !== mediumFilter) return false;
      return true;
    });
  }, [labs, mediumFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Interactive Global Marine Pollution Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Filter macro-plastic detections and verified microplastic lab measurements across global coastlines.
          </p>
        </div>

        <Link
          href="/report"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <BarChart3 className="h-4 w-4" />
          Generate Area Report
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
        <div>
          <label
            htmlFor="map-water-filter"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            <Filter className="h-3.5 w-3.5 text-teal-600" />
            Water Body Type (Images)
          </label>
          <select
            id="map-water-filter"
            value={waterFilter}
            onChange={(e) => setWaterFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Water Bodies</option>
            <option value="ocean">Ocean</option>
            <option value="beach">Beach</option>
            <option value="estuary">Estuary</option>
            <option value="river">River</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="map-density-filter"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Minimum Debris Density Score: {minDensity}
          </label>
          <input
            id="map-density-filter"
            type="range"
            min={0}
            max={90}
            step={5}
            value={minDensity}
            onChange={(e) => setMinDensity(Number(e.target.value))}
            className="mt-2 w-full accent-teal-600"
          />
        </div>

        <div>
          <label
            htmlFor="map-medium-filter"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Lab Sample Medium
          </label>
          <select
            id="map-medium-filter"
            value={mediumFilter}
            onChange={(e) => setMediumFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Sample Media</option>
            <option value="water">Water (particles/L)</option>
            <option value="sediment">Sediment (particles/kg)</option>
            <option value="biota">Biota (particles/kg)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="h-[620px] w-full animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : (
        <OceanGlobalMap
          images={filteredImages}
          labs={filteredLabs}
          heightClass="h-[640px]"
        />
      )}
    </div>
  );
}
