import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  Upload,
  FlaskConical,
  BarChart3,
  Globe2,
  Camera,
  ShieldCheck,
  Activity,
  ArrowRight,
  MapPin,
} from "lucide-react";
import { db } from "@/db";
import { imageUploads, labReports } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { OceanGlobalMap } from "@/components/maps/OceanGlobalMap";
import {
  DensityScorePill,
  SimulatedDetectionBadge,
  VerificationStatusBadge,
} from "@/components/Badges";
import { normalizeMicroplasticConcentration } from "@/lib/area-report-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded();

  const allPublicImages = await db
    .select()
    .from(imageUploads)
    .where(eq(imageUploads.isPublic, true))
    .orderBy(desc(imageUploads.capturedAt));

  const verifiedLabs = await db
    .select()
    .from(labReports)
    .where(eq(labReports.status, "verified"))
    .orderBy(desc(labReports.sampledAt));

  const totalImages = allPublicImages.length;
  const totalDebrisItems = allPublicImages.reduce(
    (sum, i) => sum + i.detectedCount,
    0
  );
  const avgMacroDensity =
    totalImages > 0
      ? allPublicImages.reduce(
          (sum, i) => sum + Number(i.debrisDensityScore),
          0
        ) / totalImages
      : 0;

  const avgEqMicro =
    verifiedLabs.length > 0
      ? verifiedLabs.reduce((sum, r) => {
          const val = Number(r.concentration);
          return sum + (r.concentrationUnit === "particles/kg" ? val * 0.1 : val);
        }, 0) / verifiedLabs.length
      : 0;

  const globalPollutionIndex = Number(
    (
      0.5 * Math.min(100, avgMacroDensity) +
      0.5 * normalizeMicroplasticConcentration(avgEqMicro)
    ).toFixed(1)
  );

  const mapImages = allPublicImages.map((i) => ({
    id: i.id,
    imageUrl: i.imageUrl,
    latitude: i.latitude,
    longitude: i.longitude,
    capturedAt: i.capturedAt.toISOString(),
    waterBody: i.waterBody,
    detectedCount: i.detectedCount,
    debrisDensityScore: Number(i.debrisDensityScore),
    provider: i.provider,
    uploaderName: i.uploaderName,
  }));

  const mapLabs = verifiedLabs.map((l) => ({
    id: l.id,
    sampleId: l.sampleId,
    labName: l.labName,
    medium: l.medium,
    concentration: Number(l.concentration),
    concentrationUnit: l.concentrationUnit,
    polymers: l.polymers,
    method: l.method,
    latitude: l.latitude,
    longitude: l.longitude,
    sampledAt: l.sampledAt.toISOString(),
  }));

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#061529] via-[#0B2545] to-[#0D5C63] py-16 text-white sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-teal-200">
              <Globe2 className="h-3.5 w-3.5 text-teal-300" />
              Open Marine Telemetry • Macro-Debris Vision + Verified Microplastics
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.12]">
              Detect Coastal Plastic Debris & Verify Microplastic Pollution
            </h1>

            <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
              OceanTrace fuses computer-vision bounding-box detection of shoreline and surface plastics with peer-verified laboratory spectroscopy reports (FTIR, Raman, Py-GC/MS) into a transparent geospatial Pollution Index.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/upload-image"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-teal-950/30 transition hover:bg-teal-400"
              >
                <Upload className="h-4 w-4" />
                Upload Marine Image
              </Link>
              <Link
                href="/upload-lab-report"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <FlaskConical className="h-4 w-4" />
                Submit Lab Report
              </Link>
              <Link
                href="/report"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-300/30 bg-slate-950/40 px-5 py-3 text-sm font-semibold text-teal-200 transition hover:bg-slate-950/60"
              >
                <BarChart3 className="h-4 w-4" />
                Area Pollution Report
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Global Telemetry Stats */}
      <section className="mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Mapped Surveys</span>
              <Camera className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalImages}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Geolocated coastal & offshore images
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Detected Plastic Items</span>
              <Activity className="h-4 w-4 text-orange-500" />
            </div>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {totalDebrisItems}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Mean density {avgMacroDensity.toFixed(1)} / 100
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Verified Lab Samples</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {verifiedLabs.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              FTIR, Raman & Py-GC/MS verified
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Global Pollution Index</span>
              <BarChart3 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {globalPollutionIndex}
              <span className="ml-1 text-base font-medium text-slate-400">/100</span>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              50% Macro Density + 50% Microplastics
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Global Map */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Global Marine Debris & Microplastics Telemetry Map
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Explore color-coded plastic debris detections and verified spectroscopy samples. Toggle marker clustering or the thermal heatmap overlay.
            </p>
          </div>
          <Link
            href="/map"
            className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Open Full-Screen Explorer
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <OceanGlobalMap images={mapImages} labs={mapLabs} />
      </section>

      {/* Recent Uploads & Verified Lab Feed */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Latest Image Detections */}
          <div className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Recent Coastal Detections
              </h2>
              <Link
                href="/gallery"
                className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                Browse Gallery →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {allPublicImages.slice(0, 4).map((img) => (
                <Link
                  key={img.id}
                  href={`/images/${img.id}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.imageUrl}
                      alt={`${img.waterBody} plastic debris survey`}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      <DensityScorePill score={Number(img.debrisDensityScore)} />
                      {img.provider === "mock" && (
                        <SimulatedDetectionBadge compact />
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                        {img.waterBody}
                      </span>
                      <span className="tabular-nums">
                        {img.capturedAt.toISOString().slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {img.detectedCount} plastic{" "}
                      {img.detectedCount === 1 ? "item" : "items"} detected
                    </p>
                    <p className="flex items-center gap-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {img.latitude.toFixed(4)}, {img.longitude.toFixed(4)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Verified Lab Reports Column */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Verified Microplastics
              </h2>
              <Link
                href="/labs"
                className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                All Labs →
              </Link>
            </div>

            <div className="space-y-3">
              {verifiedLabs.slice(0, 5).map((lab) => (
                <Link
                  key={lab.id}
                  href={`/labs/${lab.id}`}
                  className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-500 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {lab.sampleId} • {lab.method}
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {lab.labName}
                      </p>
                    </div>
                    <VerificationStatusBadge status={lab.status} />
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between">
                    <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {Number(lab.concentration)}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        {lab.concentrationUnit}
                      </span>
                    </span>
                    <span className="text-xs capitalize text-slate-500 dark:text-slate-400">
                      {lab.medium}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    {lab.polymers.map((p) => (
                      <span
                        key={p}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
