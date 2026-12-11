"use client";

import dynamic from "next/dynamic";

const LocationPickerMapInner = dynamic(
  () => import("./LocationPickerMapInner"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 w-full animate-pulse items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
        Loading interactive coordinate picker...
      </div>
    ),
  }
);

export function LocationPickerMap(props: {
  latitude: number | null;
  longitude: number | null;
  onSelect?: (lat: number, lng: number) => void;
  interactive?: boolean;
  heightClass?: string;
}) {
  return <LocationPickerMapInner {...props} />;
}
