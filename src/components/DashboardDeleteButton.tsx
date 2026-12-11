"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useToast } from "./ToastProvider";

export function DashboardDeleteButton({
  type,
  id,
}: {
  type: "image" | "lab_report";
  id: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch("/api/admin", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Unable to delete item.");
        return;
      }
      toast.success("Record deleted.");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <button
      type="button"
      disabled={deleting}
      onClick={handleDelete}
      aria-label="Delete submission"
      title="Delete submission"
      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/50"
    >
      <Trash2 className="h-3.5 w-3.5" />
      {deleting ? "..." : "Delete"}
    </button>
  );
}
