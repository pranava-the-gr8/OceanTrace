"use client";

import dynamic from "next/dynamic";
import type { MapImagePoint, MapLabPoint } from "./OceanGlobalMapInner";

const OceanGlobalMapInner = dynamic(() => import("./OceanGlobalMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[520px] w-full animate-pulse items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      Loading OpenStreetMap marine telemetry layers...
    </div>
  ),
});

export function OceanGlobalMap(props: {
  images: MapImagePoint[];
  labs: MapLabPoint[];
  heightClass?: string;
}) {
  return <OceanGlobalMapInner {...props} />;
}
