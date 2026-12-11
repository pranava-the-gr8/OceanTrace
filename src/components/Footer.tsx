import Link from "next/link";
import { Waves } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <Waves className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>OceanTrace: Marine Plastics & Microplastics Detection System</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Open coastal telemetry combining computer-vision macro-debris mapping and spectroscopy-verified microplastic lab analytics.
          </p>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-medium">
          <Link href="/map" className="hover:text-teal-600 dark:hover:text-teal-400">
            Global Map
          </Link>
          <Link href="/gallery" className="hover:text-teal-600 dark:hover:text-teal-400">
            Image Gallery
          </Link>
          <Link href="/labs" className="hover:text-teal-600 dark:hover:text-teal-400">
            Verified Lab Reports
          </Link>
          <Link href="/report" className="hover:text-teal-600 dark:hover:text-teal-400">
            Area Pollution Index
          </Link>
          <Link href="/about" className="hover:text-teal-600 dark:hover:text-teal-400">
            Methodology & Formula
          </Link>
        </div>
      </div>
    </footer>
  );
}
