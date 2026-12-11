import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { imageUploads, labReports, profiles } from "@/db/schema";
import { getCurrentUser, requireRole } from "@/lib/auth";
import {
  deleteContentSchema,
  jsonError,
  updateRoleSchema,
} from "@/lib/validation";

export async function GET() {
  try {
    const { user, authorized } = await requireRole(["lab_verifier", "admin"]);
    if (!user) return jsonError("Authentication required.", 401);
    if (!authorized) return jsonError("Elevated privileges required.", 403);

    const allReports = await db
      .select()
      .from(labReports)
      .orderBy(desc(labReports.createdAt));

    const allUsers =
      user.role === "admin"
        ? await db
            .select({
              id: profiles.id,
              email: profiles.email,
              fullName: profiles.fullName,
              role: profiles.role,
              organization: profiles.organization,
              createdAt: profiles.createdAt,
            })
            .from(profiles)
            .orderBy(desc(profiles.createdAt))
        : [];

    const recentImages =
      user.role === "admin"
        ? await db
            .select()
            .from(imageUploads)
            .orderBy(desc(imageUploads.createdAt))
            .limit(50)
        : [];

    return NextResponse.json({
      currentUserRole: user.role,
      reports: allReports,
      users: allUsers,
      images: recentImages,
    });
  } catch (err) {
    console.error("Admin GET error:", err);
    return jsonError("Failed to load admin console data.", 500);
  }
}

export async function PATCH(req: Request) {
  try {
    const { user, authorized } = await requireRole(["admin"]);
    if (!user) return jsonError("Authentication required.", 401);
    if (!authorized) return jsonError("Only admins can modify user roles.", 403);

    const body = await req.json().catch(() => null);
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid role update request",
        400
      );
    }

    const [updated] = await db
      .update(profiles)
      .set({
        role: parsed.data.role,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, parsed.data.userId))
      .returning({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        role: profiles.role,
      });

    if (!updated) {
      return jsonError("Target user profile not found.", 404);
    }

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Admin PATCH error:", err);
    return jsonError("Failed to update user role.", 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return jsonError("Authentication required.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = deleteContentSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid delete request.", 400);
    }

    if (parsed.data.type === "image") {
      const [existing] = await db
        .select()
        .from(imageUploads)
        .where(eq(imageUploads.id, parsed.data.id))
        .limit(1);

      if (!existing) return jsonError("Image upload not found.", 404);
      if (
        currentUser.role !== "admin" &&
        existing.userId !== currentUser.id
      ) {
        return jsonError("Forbidden: you can only delete your own uploads.", 403);
      }

      await db
        .delete(imageUploads)
        .where(eq(imageUploads.id, parsed.data.id));
      return NextResponse.json({ deleted: true });
    }

    const [existingReport] = await db
      .select()
      .from(labReports)
      .where(eq(labReports.id, parsed.data.id))
      .limit(1);

    if (!existingReport) return jsonError("Lab report not found.", 404);
    if (
      currentUser.role !== "admin" &&
      existingReport.userId !== currentUser.id
    ) {
      return jsonError("Forbidden: you can only delete your own reports.", 403);
    }

    await db.delete(labReports).where(eq(labReports.id, parsed.data.id));
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Admin DELETE error:", err);
    return jsonError("Failed to delete item.", 500);
  }
}
