"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import { VerificationStatusBadge } from "@/components/Badges";

interface LabReportRow {
  id: string;
  sampleId: string;
  labName: string;
  medium: "water" | "sediment" | "biota";
  concentration: string;
  concentrationUnit: string;
  polymers: string[];
  sizeRange: string;
  method: string;
  latitude: number;
  longitude: number;
  sampledAt: string;
  status: "pending" | "verified" | "rejected";
  verifierName: string | null;
}

export default function VerifiedLabsListPage() {
  const [items, setItems] = useState<LabReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [medium, setMedium] = useState("");
  const [polymer, setPolymer] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", "10");
    if (medium) params.set("medium", medium);
    if (polymer) params.set("polymer", polymer);
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/upload-lab-report?${params.toString()}`)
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
  }, [page, medium, polymer, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Verified Microplastics Laboratory Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {total} peer-verified spectroscopy datasets contributing to regional Pollution Indices.
          </p>
        </div>

        <Link
          href="/upload-lab-report"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
        >
          <FlaskConical className="h-4 w-4" />
          Submit Lab Report
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
        <div>
          <label
            htmlFor="lab-search"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Search Laboratory Name
          </label>
          <input
            id="lab-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="e.g. Monterey, CSIC, Kanto..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div>
          <label
            htmlFor="lab-medium-filter"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Sample Medium
          </label>
          <select
            id="lab-medium-filter"
            value={medium}
            onChange={(e) => {
              setMedium(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Media</option>
            <option value="water">Water</option>
            <option value="sediment">Sediment</option>
            <option value="biota">Biota</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="lab-polymer-filter"
            className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Dominant Polymer
          </label>
          <select
            id="lab-polymer-filter"
            value={polymer}
            onChange={(e) => {
              setPolymer(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Polymers</option>
            <option value="PE">PE (Polyethylene)</option>
            <option value="PP">PP (Polypropylene)</option>
            <option value="PS">PS (Polystyrene)</option>
            <option value="PET">PET (Polyester / Terephthalate)</option>
            <option value="PVC">PVC (Polyvinyl Chloride)</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No verified lab reports match these filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/labs/${item.id}`}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                    {item.sampleId} • {item.method}
                  </span>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                    {item.labName}
                  </h2>
                </div>
                <VerificationStatusBadge status={item.status} />
              </div>

              <div className="my-4 flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
                <div>
                  <span className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {Number(item.concentration)}
                  </span>
                  <span className="ml-1.5 text-xs text-slate-500">
                    {item.concentrationUnit}
                  </span>
                </div>
                <div className="text-right text-xs">
                  <span className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                    {item.medium}
                  </span>
                  <p className="text-slate-500">{item.sizeRange}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap gap-1">
                  {item.polymers.map((p) => (
                    <span
                      key={p}
                      className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                    >
                      {p}
                    </span>
                  ))}
                </div>
                <span className="flex items-center gap-1 tabular-nums">
                  <MapPin className="h-3.5 w-3.5" />
                  {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)} •{" "}
                  {item.sampledAt.slice(0, 10)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="text-xs text-slate-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
