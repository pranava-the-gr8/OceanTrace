"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FlaskConical,
  LocateFixed,
  FileText,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import { useToast } from "@/components/ToastProvider";

const POLYMER_OPTIONS = ["PE", "PP", "PS", "PET", "PVC", "other"] as const;

export default function UploadLabReportPage() {
  const toast = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [labName, setLabName] = useState("");
  const [sampleId, setSampleId] = useState("");
  const [sampledAt, setSampledAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [medium, setMedium] = useState<"water" | "sediment" | "biota">("water");
  const [concentration, setConcentration] = useState("18.5");
  const [concentrationUnit, setConcentrationUnit] = useState<
    "particles/L" | "particles/kg"
  >("particles/L");
  const [polymers, setPolymers] = useState<string[]>(["PE", "PP"]);
  const [sizeRange, setSizeRange] = useState("50 µm – 5 mm");
  const [method, setMethod] = useState("FTIR");
  const [notes, setNotes] = useState("");

  const [latitude, setLatitude] = useState("36.6210");
  const [longitude, setLongitude] = useState("-121.8950");
  const [locating, setLocating] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const togglePolymer = (poly: string) => {
    setPolymers((prev) =>
      prev.includes(poly) ? prev.filter((p) => p !== poly) : [...prev, poly]
    );
  };

  const handleMediumChange = (next: "water" | "sediment" | "biota") => {
    setMedium(next);
    setConcentrationUnit(next === "water" ? "particles/L" : "particles/kg");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    setErrorMsg(null);
    if (!chosen) return;
    if (chosen.size > 15 * 1024 * 1024) {
      setErrorMsg("Lab report exceeds maximum allowed file size of 15 MB.");
      return;
    }
    setFile(chosen);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setLocating(false);
        toast.success("Current coordinates applied.");
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Could not determine location.");
      }
    );
  };

  const parsedLat = Number(latitude);
  const parsedLng = Number(longitude);
  const validCoords =
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!file) {
      setErrorMsg("Please attach your lab report document (PDF, JPG, PNG, or CSV).");
      return;
    }
    if (polymers.length === 0) {
      setErrorMsg("Please select at least one dominant polymer type.");
      return;
    }
    if (!validCoords) {
      setErrorMsg("Please provide valid latitude (-90..90) and longitude (-180..180).");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("labName", labName);
      fd.append("sampleId", sampleId);
      fd.append("sampledAt", sampledAt);
      fd.append("medium", medium);
      fd.append("concentration", concentration);
      fd.append("concentrationUnit", concentrationUnit);
      for (const p of polymers) {
        fd.append("polymers", p);
      }
      fd.append("sizeRange", sizeRange);
      fd.append("method", method);
      fd.append("notes", notes);
      fd.append("latitude", String(parsedLat));
      fd.append("longitude", String(parsedLng));

      const res = await fetch("/api/upload-lab-report", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to submit lab report.");
        toast.error(data.error || "Failed to submit lab report.");
        return;
      }

      setCreatedId(data.report.id);
      toast.success(
        "Lab report submitted! Status is set to 'pending' awaiting verifier review."
      );
    } catch {
      setErrorMsg("Network error while uploading lab report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Submit Microplastics Laboratory Report
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Upload analytical spectroscopy or digestion reports (PDF, CSV, JPG, or PNG, max 15 MB). Reports enter the verification queue as <strong>pending</strong> and contribute to regional Pollution Indices once verified.
        </p>
      </div>

      {createdId && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/70 p-5 dark:bg-emerald-950/40">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Lab Report Submitted for Verification
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                An accredited <code>lab_verifier</code> or <code>admin</code> will review your analytical QA/QC metadata.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/labs/${createdId}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-bold text-white dark:bg-teal-600"
            >
              View Submission <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-2"
      >
        {/* Left: Structured Analytical Metadata */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="lab-file-input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              1. Lab Report File (PDF / CSV / JPG / PNG, max 15 MB)
            </label>
            <label
              htmlFor="lab-file-input"
              className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 transition hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800/60"
            >
              <FileText className="h-7 w-7 shrink-0 text-teal-600 dark:text-teal-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {file ? file.name : "Choose analytical report file..."}
                </p>
                <p className="text-xs text-slate-500">
                  {file
                    ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                    : "PDF certificate, raw CSV particle table, or spectral scan image"}
                </p>
              </div>
              <input
                id="lab-file-input"
                type="file"
                accept=".pdf,.csv,image/jpeg,image/png,application/pdf,text/csv"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lab-name"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Laboratory Name
              </label>
              <input
                id="lab-name"
                type="text"
                required
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                placeholder="Monterey Marine Analytical Lab"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="sample-id"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sample ID
              </label>
              <input
                id="sample-id"
                type="text"
                required
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                placeholder="MB-2026-088"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sample-medium"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sample Medium
              </label>
              <select
                id="sample-medium"
                value={medium}
                onChange={(e) =>
                  handleMediumChange(
                    e.target.value as "water" | "sediment" | "biota"
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="water">Water</option>
                <option value="sediment">Sediment</option>
                <option value="biota">Biota (Marine Organisms)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sample-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sampling Date
              </label>
              <input
                id="sample-date"
                type="date"
                required
                value={sampledAt}
                onChange={(e) => setSampledAt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="conc-val"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Measured Microplastic Value
              </label>
              <input
                id="conc-val"
                type="number"
                step="any"
                min={0}
                required
                value={concentration}
                onChange={(e) => setConcentration(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="conc-unit"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Measurement Unit
              </label>
              <select
                id="conc-unit"
                value={concentrationUnit}
                onChange={(e) =>
                  setConcentrationUnit(
                    e.target.value as "particles/L" | "particles/kg"
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="particles/L">particles / Litre (particles/L)</option>
                <option value="particles/kg">particles / kg dry wt (particles/kg)</option>
              </select>
            </div>
          </div>

          {/* Dominant Polymer Types */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Dominant Polymer Types
            </span>
            <div className="flex flex-wrap gap-2">
              {POLYMER_OPTIONS.map((poly) => {
                const active = polymers.includes(poly);
                return (
                  <button
                    key={poly}
                    type="button"
                    onClick={() => togglePolymer(poly)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {poly}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="size-range"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Particle Size Range
              </label>
              <input
                id="size-range"
                type="text"
                required
                value={sizeRange}
                onChange={(e) => setSizeRange(e.target.value)}
                placeholder="20 µm – 5 mm"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="spectroscopy-method"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Analytical Method Used
              </label>
              <select
                id="spectroscopy-method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="FTIR">FTIR / ATR-FTIR Spectroscopy</option>
                <option value="Raman">Micro-Raman Spectroscopy</option>
                <option value="Py-GC/MS">Pyrolysis-GC/MS</option>
                <option value="Fluorescence Microscopy">
                  Nile Red Fluorescence Microscopy
                </option>
                <option value="Laser Direct IR">Laser Direct Infrared (LDIR)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="lab-notes"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              QA/QC & Digestion Protocol Notes (Optional)
            </label>
            <textarea
              id="lab-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Blank count correction, mesh aperture, KOH/H2O2 digestion or density separation salt..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Right: Sampling Geolocation */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              2. Sampling Station Coordinates
            </span>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600/40 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              {locating ? "Locating..." : "Use my current location"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="lab-lat"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Latitude (-90..90)
              </label>
              <input
                id="lab-lat"
                type="number"
                step="any"
                min={-90}
                max={90}
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="lab-lng"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Longitude (-180..180)
              </label>
              <input
                id="lab-lng"
                type="number"
                step="any"
                min={-180}
                max={180}
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <LocationPickerMap
            latitude={validCoords ? parsedLat : null}
            longitude={validCoords ? parsedLng : null}
            onSelect={(lat, lng) => {
              setLatitude(String(lat));
              setLongitude(String(lng));
            }}
            heightClass="h-80"
          />

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <FlaskConical className="h-4 w-4" />
            {submitting
              ? "Uploading Lab Report..."
              : "Submit Lab Report for Verification"}
          </button>
        </div>
      </form>
    </div>
  );
}
