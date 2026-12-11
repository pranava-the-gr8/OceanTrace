import { notFound } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import {
  ArrowLeft,
  Download,
  BarChart3,
  ShieldCheck,
  FlaskConical,
} from "lucide-react";
import { db } from "@/db";
import { labReports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { VerificationStatusBadge } from "@/components/Badges";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";

export const dynamic = "force-dynamic";

export default async function LabReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await ensureSeeded();
  const { id } = await params;

  if (!/^[0-9a-fA-F-]{36}$/.test(id)) {
    notFound();
  }

  const [report] = await db
    .select()
    .from(labReports)
    .where(eq(labReports.id, id))
    .limit(1);

  if (!report) {
    notFound();
  }

  const user = await getCurrentUser();
  const canViewUnverified =
    report.status === "verified" ||
    (user &&
      (user.id === report.userId ||
        user.role === "lab_verifier" ||
        user.role === "admin"));

  if (!canViewUnverified) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/labs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Verified Labs
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={report.fileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            Download Source File ({report.fileName})
          </a>
          <Link
            href={`/report?lat=${report.latitude}&lng=${report.longitude}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Area Pollution Report
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  <FlaskConical className="h-4 w-4" />
                  Sample ID: {report.sampleId}
                </div>
                <h1 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {report.labName}
                </h1>
              </div>
              <VerificationStatusBadge status={report.status} />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/70 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500">Concentration</span>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {Number(report.concentration)}
                </p>
                <span className="text-xs text-slate-500">
                  {report.concentrationUnit}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-500">Sample Medium</span>
                <p className="mt-1 text-lg font-bold capitalize text-slate-900 dark:text-white">
                  {report.medium}
                </p>
                <span className="text-xs text-slate-500">
                  Size: {report.sizeRange}
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-500">Analytical Method</span>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {report.method}
                </p>
                <span className="text-xs text-slate-500">
                  Sampled {report.sampledAt.toISOString().slice(0, 10)}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Dominant Polymer Composition
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {report.polymers.map((p) => (
                  <span
                    key={p}
                    className="rounded-lg border border-teal-500/30 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>

            {report.notes && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Analytical & Protocol Notes
                </h2>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  {report.notes}
                </p>
              </div>
            )}
          </div>

          {/* Verification Audit Trail */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h2>Quality Assurance & Verification Audit</h2>
            </div>

            {report.status === "verified" ? (
              <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Verified By:</strong> {report.verifierName || "Accredited Verifier"} on{" "}
                  {report.verifiedAt
                    ? report.verifiedAt.toISOString().slice(0, 10)
                    : "record"}
                </p>
                {report.verifierComment && (
                  <p className="mt-1 rounded-lg bg-emerald-50 p-3 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                    &ldquo;{report.verifierComment}&rdquo;
                  </p>
                )}
              </div>
            ) : report.status === "rejected" ? (
              <div className="mt-3 space-y-1 text-xs text-red-700 dark:text-red-300">
                <p>
                  <strong>Rejected By:</strong> {report.verifierName || "Lab Verifier"}
                </p>
                {report.verifierComment && <p>Reason: {report.verifierComment}</p>}
              </div>
            ) : (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                This report is currently pending verification by an accredited <code>lab_verifier</code> or <code>admin</code>. Pending reports are excluded from regional Pollution Index calculations until approved.
              </p>
            )}
          </div>
        </div>

        {/* Location Map */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Sampling Station ({report.latitude.toFixed(4)}, {report.longitude.toFixed(4)})
            </h2>
            <LocationPickerMap
              latitude={report.latitude}
              longitude={report.longitude}
              interactive={false}
              heightClass="h-64"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
