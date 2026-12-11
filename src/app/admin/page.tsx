"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  CheckCircle2,
  XCircle,
  Users,
  Trash2,
  FileText,
} from "lucide-react";
import { VerificationStatusBadge, DensityScorePill } from "@/components/Badges";
import { useToast } from "@/components/ToastProvider";

interface AdminLabReport {
  id: string;
  sampleId: string;
  labName: string;
  uploaderName: string;
  medium: string;
  concentration: string;
  concentrationUnit: string;
  polymers: string[];
  method: string;
  sizeRange: string;
  fileUrl: string;
  fileName: string;
  status: "pending" | "verified" | "rejected";
  verifierComment: string | null;
  sampledAt: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: "user" | "lab_verifier" | "admin";
  organization: string | null;
}

interface AdminImageRow {
  id: string;
  imageUrl: string;
  uploaderName: string;
  waterBody: string;
  detectedCount: number;
  debrisDensityScore: string;
  capturedAt: string;
}

export default function AdminPage() {
  const toast = useToast();
  const [tab, setTab] = useState<"queue" | "users" | "moderation">("queue");
  const [role, setRole] = useState<"user" | "lab_verifier" | "admin">("lab_verifier");
  const [reports, setReports] = useState<AdminLabReport[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [images, setImages] = useState<AdminImageRow[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadAdminData = useCallback(async () => {
    const res = await fetch("/api/admin");
    if (!res.ok) {
      toast.error("Elevated permissions required to view Admin Console.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setRole(data.currentUserRole);
    setReports(data.reports ?? []);
    setUsers(data.users ?? []);
    setImages(data.images ?? []);
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin")
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          toast.error("Elevated permissions required to view Admin Console.");
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        setRole(data.currentUserRole);
        setReports(data.reports ?? []);
        setUsers(data.users ?? []);
        setImages(data.images ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleVerifyAction = async (
    reportId: string,
    status: "verified" | "rejected"
  ) => {
    const comment =
      comments[reportId]?.trim() ||
      (status === "verified"
        ? "Analytical protocol, blank controls, and polymer identifications verified."
        : "Insufficient QA/QC documentation or procedural blank details.");

    const res = await fetch("/api/verify-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId, status, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to update verification status.");
      return;
    }
    toast.success(`Report marked as ${status}.`);
    await loadAdminData();
  };

  const handleRoleUpdate = async (
    userId: string,
    nextRole: "user" | "lab_verifier" | "admin"
  ) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to update role.");
      return;
    }
    toast.success(`Updated role to ${nextRole}.`);
    await loadAdminData();
  };

  const handleDeleteContent = async (
    type: "image" | "lab_report",
    id: string
  ) => {
    const res = await fetch("/api/admin", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id }),
    });
    if (!res.ok) {
      toast.error("Failed to delete item.");
      return;
    }
    toast.success("Content permanently deleted.");
    await loadAdminData();
  };

  const pendingCount = reports.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <Shield className="h-4 w-4" />
            Governance & QA/QC Console ({role})
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
            Lab Verification Queue & Platform Administration
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("queue")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "queue"
                ? "bg-[#0B2545] text-white dark:bg-teal-600"
                : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            Verification Queue ({pendingCount} Pending)
          </button>

          {role === "admin" && (
            <>
              <button
                type="button"
                onClick={() => setTab("users")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                  tab === "users"
                    ? "bg-[#0B2545] text-white dark:bg-teal-600"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                User Roles ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("moderation")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                  tab === "moderation"
                    ? "bg-[#0B2545] text-white dark:bg-teal-600"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Content Moderation
              </button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : tab === "queue" ? (
        <div className="space-y-4">
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                    {rep.sampleId} • {rep.method} • {rep.sizeRange}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {rep.labName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Submitted by {rep.uploaderName} • Sampled{" "}
                    {rep.sampledAt.slice(0, 10)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <VerificationStatusBadge status={rep.status} />
                  <a
                    href={rep.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold hover:border-teal-500 dark:border-slate-700"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Inspect File
                  </a>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                <span className="rounded-lg bg-slate-100 px-3 py-1 font-bold dark:bg-slate-800">
                  {Number(rep.concentration)} {rep.concentrationUnit} ({rep.medium})
                </span>
                <span>Polymers: {rep.polymers.join(", ")}</span>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={comments[rep.id] ?? rep.verifierComment ?? ""}
                  onChange={(e) =>
                    setComments((prev) => ({
                      ...prev,
                      [rep.id]: e.target.value,
                    }))
                  }
                  placeholder="Enter QA/QC verification or rejection comment..."
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleVerifyAction(rep.id, "verified")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleVerifyAction(rep.id, "rejected")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : tab === "users" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                  <td className="px-4 py-3 font-mono">{u.email}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {u.organization || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) =>
                        void handleRoleUpdate(
                          u.id,
                          e.target.value as "user" | "lab_verifier" | "admin"
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="user">user</option>
                      <option value="lab_verifier">lab_verifier</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 font-bold text-sm dark:border-slate-800">
              Image Uploads Moderation ({images.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-2.5">Preview</th>
                  <th className="px-4 py-2.5">Uploader</th>
                  <th className="px-4 py-2.5">Water Body</th>
                  <th className="px-4 py-2.5">Density</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {images.map((img) => (
                  <tr key={img.id}>
                    <td className="px-4 py-2.5">
                      <Link href={`/images/${img.id}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageUrl}
                          alt="Survey thumb"
                          className="h-10 w-14 rounded object-cover"
                        />
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {img.uploaderName}
                    </td>
                    <td className="px-4 py-2.5 capitalize">{img.waterBody}</td>
                    <td className="px-4 py-2.5">
                      <DensityScorePill score={Number(img.debrisDensityScore)} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteContent("image", img.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
