import { NextResponse } from "next/server";
import { and, count, desc, eq, ilike, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { labReports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { uploadLabReportFieldsSchema, jsonError } from "@/lib/validation";
import { storeUploadedFile, validateLabFileServer } from "@/lib/storage";
import { ensureSeeded } from "@/lib/seed";

const labListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(10),
  medium: z.enum(["water", "sediment", "biota"]).optional(),
  polymer: z.enum(["PE", "PP", "PS", "PET", "PVC", "other"]).optional(),
  search: z.string().trim().max(100).optional(),
});

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const raw = Object.fromEntries(
      Array.from(searchParams.entries()).filter(([, v]) => v !== "")
    );

    const parsed = labListQuerySchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("Invalid query parameters", 400, parsed.error.flatten());
    }

    const q = parsed.data;
    const conditions = [eq(labReports.status, "verified")];

    if (q.medium) {
      conditions.push(eq(labReports.medium, q.medium));
    }
    if (q.polymer) {
      conditions.push(sql`${q.polymer} = ANY(${labReports.polymers})`);
    }
    if (q.search) {
      conditions.push(ilike(labReports.labName, `%${q.search}%`));
    }

    const [{ total }] = await db
      .select({ total: count() })
      .from(labReports)
      .where(and(...conditions));

    const offset = (q.page - 1) * q.pageSize;
    const items = await db
      .select()
      .from(labReports)
      .where(and(...conditions))
      .orderBy(desc(labReports.sampledAt))
      .limit(q.pageSize)
      .offset(offset);

    return NextResponse.json({
      items,
      pagination: {
        page: q.page,
        pageSize: q.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
      },
    });
  } catch (err) {
    console.error("Lab reports GET error:", err);
    return jsonError("Failed to load verified lab reports.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonError("Authentication required to submit lab reports.", 401);
    }

    const rl = checkRateLimit(
      `upload-lab:${user.id}:${getClientIp(req)}`,
      8,
      60_000
    );
    if (!rl.allowed) {
      return jsonError(
        `Lab report upload rate limit exceeded. Wait ${rl.resetInSeconds}s.`,
        429
      );
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return jsonError("Expected multipart/form-data payload.", 400);
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      return jsonError(
        "Lab report document (PDF, JPG, PNG, or CSV) is required.",
        400
      );
    }

    const rawPolymers = formData.getAll("polymers").map(String);
    const polymersList =
      rawPolymers.length === 1 && rawPolymers[0].includes(",")
        ? rawPolymers[0]
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : rawPolymers;

    const parsedFields = uploadLabReportFieldsSchema.safeParse({
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      sampledAt: formData.get("sampledAt"),
      labName: formData.get("labName"),
      sampleId: formData.get("sampleId"),
      medium: formData.get("medium"),
      concentration: formData.get("concentration"),
      concentrationUnit: formData.get("concentrationUnit"),
      polymers: polymersList,
      sizeRange: formData.get("sizeRange"),
      method: formData.get("method"),
      notes: formData.get("notes") ?? "",
    });

    if (!parsedFields.success) {
      return jsonError(
        parsedFields.error.issues[0]?.message || "Invalid lab report fields.",
        400,
        parsedFields.error.flatten()
      );
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const fileCheck = validateLabFileServer(fileEntry, buffer);
    if (!fileCheck.valid) {
      return jsonError(fileCheck.error, 400);
    }

    const stored = await storeUploadedFile({
      bucket: "lab-reports",
      fileName: fileEntry.name,
      mimeType: fileCheck.normalizedMime,
      buffer,
    });

    const [created] = await db
      .insert(labReports)
      .values({
        userId: user.id,
        uploaderName: user.fullName,
        fileUrl: stored.publicUrl,
        fileName: fileEntry.name,
        fileMimeType: fileCheck.normalizedMime,
        storagePath: stored.storagePath,
        latitude: parsedFields.data.latitude,
        longitude: parsedFields.data.longitude,
        sampledAt: new Date(parsedFields.data.sampledAt),
        labName: parsedFields.data.labName,
        sampleId: parsedFields.data.sampleId,
        medium: parsedFields.data.medium,
        concentration: String(parsedFields.data.concentration),
        concentrationUnit: parsedFields.data.concentrationUnit,
        polymers: parsedFields.data.polymers,
        sizeRange: parsedFields.data.sizeRange,
        method: parsedFields.data.method,
        notes: parsedFields.data.notes || null,
        status: "pending",
        isDemo: false,
      })
      .returning();

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (err) {
    console.error("Upload lab report error:", err);
    return jsonError("Failed to submit lab report.", 500);
  }
}
