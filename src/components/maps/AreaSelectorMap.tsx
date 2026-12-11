"use client";

import dynamic from "next/dynamic";
import type { AreaReportQuery } from "@/lib/area-report-service";

const AreaSelectorMapInner = dynamic(() => import("./AreaSelectorMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] w-full animate-pulse items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
      Loading spatial area selector map...
    </div>
  ),
});

export function AreaSelectorMap(props: {
  query: AreaReportQuery;
  onChangeQuery: (next: AreaReportQuery) => void;
  points: Array<{
    id: string;
    latitude: number;
    longitude: number;
    label: string;
    kind: "image" | "lab";
  }>;
}) {
  return <AreaSelectorMapInner {...props} />;
}
