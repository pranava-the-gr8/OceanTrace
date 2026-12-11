"use client";

import { useState } from "react";
import Link from "next/link";
import exifr from "exifr";
import {
  Upload,
  LocateFixed,
  CheckCircle2,
  Camera,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import { BoundingBoxImage, type OverlayBox } from "@/components/BoundingBoxImage";
import {
  DensityScorePill,
  SimulatedDetectionBadge,
} from "@/components/Badges";
import { useToast } from "@/components/ToastProvider";

interface CreatedUploadResponse {
  upload: {
    id: string;
    imageUrl: string;
    detectedCount: number;
    debrisDensityScore: string;
    provider: "roboflow" | "mock";
    classSummary: Record<string, number>;
    waterBody: string;
    latitude: number;
    longitude: number;
  };
  detections: Array<{
    id: string;
    label: string;
    confidence: string;
    bboxX: string;
    bboxY: string;
    bboxWidth: string;
    bboxHeight: string;
  }>;
  isSimulated: boolean;
}

export default function UploadImagePage() {
  const toast = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [exifNotice, setExifNotice] = useState<string | null>(null);

  const [latitude, setLatitude] = useState<string>("36.6182");
  const [longitude, setLongitude] = useState<string>("-121.9015");
  const [capturedAt, setCapturedAt] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [waterBody, setWaterBody] = useState<string>("beach");
  const [notes, setNotes] = useState<string>("");

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatedUploadResponse | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];
    setExifNotice(null);
    setFormError(null);

    if (!chosen) return;

    if (!["image/jpeg", "image/jpg", "image/png"].includes(chosen.type.toLowerCase())) {
      setFormError("Please select a valid JPG or PNG image.");
      return;
    }
    if (chosen.size > 10 * 1024 * 1024) {
      setFormError("Image exceeds maximum file size of 10 MB.");
      return;
    }

    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));

    // Read EXIF GPS coordinates & DateTimeOriginal if present
    try {
      const gps = await exifr.gps(chosen).catch(() => null);
      if (
        gps &&
        typeof gps.latitude === "number" &&
        typeof gps.longitude === "number" &&
        !Number.isNaN(gps.latitude) &&
        !Number.isNaN(gps.longitude)
      ) {
        setLatitude(gps.latitude.toFixed(6));
        setLongitude(gps.longitude.toFixed(6));
        setExifNotice(
          `EXIF GPS detected and prefilled: (${gps.latitude.toFixed(5)}, ${gps.longitude.toFixed(5)})`
        );
        toast.info("GPS coordinates extracted from image EXIF metadata!");
      }

      const meta = await exifr
        .parse(chosen, ["DateTimeOriginal"])
        .catch(() => null);
      if (meta?.DateTimeOriginal instanceof Date) {
        setCapturedAt(meta.DateTimeOriginal.toISOString().slice(0, 10));
      }
    } catch {
      // EXIF parsing optional
    }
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
        toast.success("Current browser coordinates applied.");
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Unable to retrieve current location.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const parsedLat = Number(latitude);
  const parsedLng = Number(longitude);
  const validCoords =
    latitude.trim() !== "" &&
    longitude.trim() !== "" &&
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!file) {
      setFormError("Please select a coastal or marine photograph (JPG/PNG).");
      return;
    }
    if (!validCoords) {
      setFormError(
        "Coordinates out of range: Latitude must be -90..90 and Longitude -180..180."
      );
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("latitude", String(parsedLat));
      fd.append("longitude", String(parsedLng));
      fd.append("capturedAt", capturedAt);
      fd.append("waterBody", waterBody);
      fd.append("notes", notes);

      const res = await fetch("/api/upload-image", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Upload failed.");
        toast.error(data.error || "Upload failed.");
        return;
      }

      setResult(data as CreatedUploadResponse);
      toast.success(
        `Plastic detection complete: ${data.upload.detectedCount} debris items mapped!`
      );
    } catch {
      setFormError("Network error during image upload.");
    } finally {
      setSubmitting(false);
    }
  };

  const overlayBoxes: OverlayBox[] =
    result?.detections.map((d) => ({
      id: d.id,
      label: d.label,
      confidence: Number(d.confidence),
      bboxX: Number(d.bboxX),
      bboxY: Number(d.bboxY),
      bboxWidth: Number(d.bboxWidth),
      bboxHeight: Number(d.bboxHeight),
    })) ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Upload Marine Image & Detect Plastic Debris
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Upload shoreline, estuary, river, or offshore surface imagery (JPG/PNG, max 10 MB). EXIF GPS tags are read automatically when present.
        </p>
      </div>

      {result && (
        <div className="space-y-5 rounded-2xl border-2 border-teal-500/40 bg-white p-6 shadow-md dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Detection Complete — {result.upload.detectedCount} Plastic Items Mapped
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Saved to public coastal telemetry at ({result.upload.latitude.toFixed(4)}, {result.upload.longitude.toFixed(4)})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DensityScorePill score={Number(result.upload.debrisDensityScore)} />
              {result.upload.provider === "mock" && <SimulatedDetectionBadge />}
              <Link
                href={`/images/${result.upload.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600"
              >
                Open Detail Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <BoundingBoxImage
            imageUrl={result.upload.imageUrl}
            alt="Uploaded marine plastic detection overlay"
            boxes={overlayBoxes}
          />
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-2"
      >
        <div className="space-y-5">
          {/* File Dropzone */}
          <div>
            <label
              htmlFor="marine-image-input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              1. Survey Photograph (JPG / PNG, max 10 MB)
            </label>
            <label
              htmlFor="marine-image-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800/60"
            >
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Selected coastal preview"
                  className="max-h-52 rounded-xl object-contain"
                />
              ) : (
                <>
                  <Camera className="h-9 w-9 text-teal-600 dark:text-teal-400" />
                  <span className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Click to select marine/coastal image
                  </span>
                  <span className="mt-1 text-xs text-slate-500">
                    JPG or PNG up to 10 MB • EXIF GPS auto-extracted
                  </span>
                </>
              )}
              <input
                id="marine-image-input"
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {exifNotice && (
              <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                {exifNotice}
              </p>
            )}
          </div>

          {/* Date & Water body */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="capture-date"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Date Captured
              </label>
              <input
                id="capture-date"
                type="date"
                required
                value={capturedAt}
                onChange={(e) => setCapturedAt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="water-body"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Water Body Type
              </label>
              <select
                id="water-body"
                value={waterBody}
                onChange={(e) => setWaterBody(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="beach">Beach / Shoreline</option>
                <option value="ocean">Ocean / Offshore</option>
                <option value="estuary">Estuary / Lagoon</option>
                <option value="river">River / Tidal Creek</option>
              </select>
            </div>
          </div>

          {/* Field Notes */}
          <div>
            <label
              htmlFor="field-notes"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Field Notes (Optional)
            </label>
            <textarea
              id="field-notes"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe tide state, wrack line conditions, wind direction, or notable entangled gear..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Geolocation Picker Column */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              2. Geolocation Coordinates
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
                htmlFor="lat-input"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Latitude (-90 to 90)
              </label>
              <input
                id="lat-input"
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
                htmlFor="lng-input"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Longitude (-180 to 180)
              </label>
              <input
                id="lng-input"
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

          {!validCoords && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              Enter valid WGS84 coordinates (Latitude -90..90, Longitude -180..180).
            </p>
          )}

          <LocationPickerMap
            latitude={validCoords ? parsedLat : null}
            longitude={validCoords ? parsedLng : null}
            onSelect={(lat, lng) => {
              setLatitude(String(lat));
              setLongitude(String(lng));
            }}
          />

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Upload className="h-4 w-4" />
            {submitting
              ? "Uploading & Running Plastic Detection..."
              : "Upload Image & Detect Plastics"}
          </button>
        </div>
      </form>
    </div>
  );
}
