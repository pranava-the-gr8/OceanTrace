import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { labReports } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { verifyReportSchema, jsonError } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const { user, authorized } = await requireRole(["lab_verifier", "admin"]);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (!authorized) {
      return jsonError(
        "Forbidden: only accredited lab_verifier or admin roles can verify lab reports.",
        403
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = verifyReportSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid verification payload",
        400,
        parsed.error.flatten()
      );
    }

    const [updated] = await db
      .update(labReports)
      .set({
        status: parsed.data.status,
        verifiedBy: user.id,
        verifierName: user.fullName,
        verifierComment: parsed.data.comment,
        verifiedAt: new Date(),
      })
      .where(eq(labReports.id, parsed.data.reportId))
      .returning();

    if (!updated) {
      return jsonError("Lab report not found.", 404);
    }

    return NextResponse.json({ report: updated }, { status: 200 });
  } catch (err) {
    console.error("Verify report error:", err);
    return jsonError("Failed to update lab report verification status.", 500);
  }
}
