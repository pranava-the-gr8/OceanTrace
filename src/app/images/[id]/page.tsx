import { notFound } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowLeft, Calendar, MapPin, User, BarChart3 } from "lucide-react";
import { db } from "@/db";
import { detections, imageUploads } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { BoundingBoxImage } from "@/components/BoundingBoxImage";
import {
  DensityScorePill,
  SimulatedDetectionBadge,
} from "@/components/Badges";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";

export const dynamic = "force-dynamic";

export default async function ImageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await ensureSeeded();
  const { id } = await params;

  // Guard invalid UUID strings cleanly
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) {
    notFound();
  }

  const [upload] = await db
    .select()
    .from(imageUploads)
    .where(eq(imageUploads.id, id))
    .limit(1);

  if (!upload) {
    notFound();
  }

  const boxRows = await db
    .select()
    .from(detections)
    .where(eq(detections.imageId, upload.id));

  const overlayBoxes = boxRows.map((b) => ({
    id: b.id,
    label: b.label,
    confidence: Number(b.confidence),
    bboxX: Number(b.bboxX),
    bboxY: Number(b.bboxY),
    bboxWidth: Number(b.bboxWidth),
    bboxHeight: Number(b.bboxHeight),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/gallery"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Gallery
        </Link>

        <Link
          href={`/report?lat=${upload.latitude}&lng=${upload.longitude}`}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600"
        >
          <BarChart3 className="h-4 w-4" />
          Generate Area Report Around Here
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-teal-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              {upload.waterBody} Survey
            </span>
            <DensityScorePill score={Number(upload.debrisDensityScore)} />
            {upload.provider === "mock" && <SimulatedDetectionBadge />}
          </div>

          <BoundingBoxImage
            imageUrl={upload.imageUrl}
            alt={`${upload.waterBody} marine debris survey`}
            boxes={overlayBoxes}
          />

          {upload.notes && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Field Observation Notes
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {upload.notes}
              </p>
            </div>
          )}
        </div>

        {/* Telemetry Sidebar */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Detection Telemetry
            </h1>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <User className="h-3.5 w-3.5" /> Contributor
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {upload.uploaderName}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Captured Date
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {upload.capturedAt.toISOString().slice(0, 10)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> Coordinates
                </dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {upload.latitude.toFixed(5)}, {upload.longitude.toFixed(5)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Model / Provider</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">
                  {upload.modelName}
                </dd>
              </div>
            </dl>

            <hr className="my-4 border-slate-200 dark:border-slate-800" />

            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Detected Objects ({overlayBoxes.length})
            </h2>

            {overlayBoxes.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Zero plastic items detected in this frame.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {overlayBoxes.map((b, i) => (
                  <li
                    key={b.id ?? i}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                  >
                    <span className="font-semibold capitalize text-slate-800 dark:text-slate-100">
                      #{i + 1} {b.label}
                    </span>
                    <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {(b.confidence * 100).toFixed(1)}% conf
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Geolocation Context
            </h2>
            <LocationPickerMap
              latitude={upload.latitude}
              longitude={upload.longitude}
              interactive={false}
              heightClass="h-56"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
