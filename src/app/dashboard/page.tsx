import { redirect } from "next/navigation";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Upload, FlaskConical, Shield, ExternalLink } from "lucide-react";
import { db } from "@/db";
import { imageUploads, labReports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  DensityScorePill,
  SimulatedDetectionBadge,
  VerificationStatusBadge,
} from "@/components/Badges";
import { DashboardDeleteButton } from "@/components/DashboardDeleteButton";

export const dynamic = "force-dynamic";

export default async function UserDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const myImages = await db
    .select()
    .from(imageUploads)
    .where(eq(imageUploads.userId, user.id))
    .orderBy(desc(imageUploads.createdAt));

  const myLabs = await db
    .select()
    .from(labReports)
    .where(eq(labReports.userId, user.id))
    .orderBy(desc(labReports.createdAt));

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {user.fullName}
            </h1>
            <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              {user.role.replace("_", " ")}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {user.email}
            {user.organization ? ` • ${user.organization}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/upload-image"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600/40 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
          >
            <Upload className="h-3.5 w-3.5" />
            New Image Upload
          </Link>
          <Link
            href="/upload-lab-report"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            New Lab Report
          </Link>
          {(user.role === "admin" || user.role === "lab_verifier") && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            >
              <Shield className="h-3.5 w-3.5" />
              Open Admin / Verifier Queue
            </Link>
          )}
        </div>
      </div>

      {/* My Lab Reports */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          My Microplastics Lab Reports ({myLabs.length})
        </h2>

        {myLabs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            You haven&apos;t submitted any microplastic lab reports yet.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Sample ID</th>
                    <th className="px-4 py-3">Laboratory</th>
                    <th className="px-4 py-3">Reading</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Verifier Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myLabs.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono font-bold text-teal-700 dark:text-teal-400">
                        {r.sampleId}
                      </td>
                      <td className="px-4 py-3 font-medium">{r.labName}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {Number(r.concentration)} {r.concentrationUnit} ({r.medium})
                      </td>
                      <td className="px-4 py-3">
                        <VerificationStatusBadge status={r.status} />
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                        {r.verifierComment || "Awaiting review"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/labs/${r.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            View <ExternalLink className="h-3 w-3" />
                          </Link>
                          <DashboardDeleteButton type="lab_report" id={r.id} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* My Image Uploads */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          My Marine Image Uploads ({myImages.length})
        </h2>

        {myImages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            You haven&apos;t uploaded any marine survey images yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myImages.map((img) => (
              <div
                key={img.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative h-40 bg-slate-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.imageUrl}
                    alt={img.waterBody}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                    <DensityScorePill score={Number(img.debrisDensityScore)} />
                    {img.provider === "mock" && (
                      <SimulatedDetectionBadge compact />
                    )}
                  </div>
                </div>
                <div className="space-y-2 p-4 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="font-bold uppercase text-teal-700 dark:text-teal-400">
                      {img.waterBody}
                    </span>
                    <span>{img.capturedAt.toISOString().slice(0, 10)}</span>
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {img.detectedCount} plastic items detected
                  </p>
                  <div className="flex items-center justify-between pt-2">
                    <Link
                      href={`/images/${img.id}`}
                      className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      Inspect Detections →
                    </Link>
                    <DashboardDeleteButton type="image" id={img.id} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
