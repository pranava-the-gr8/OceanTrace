import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { imageUploads, detections } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { uploadImageFieldsSchema, jsonError } from "@/lib/validation";
import { storeUploadedFile, validateImageFileServer } from "@/lib/storage";
import { detectMarinePlastics } from "@/lib/detection";
import { ensureSeeded } from "@/lib/seed";

const galleryFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(9),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  minDetections: z.coerce.number().int().min(0).optional(),
  waterBody: z.enum(["ocean", "beach", "river", "estuary"]).optional(),
  minLat: z.coerce.number().min(-90).max(90).optional(),
  maxLat: z.coerce.number().min(-90).max(90).optional(),
  minLng: z.coerce.number().min(-180).max(180).optional(),
  maxLng: z.coerce.number().min(-180).max(180).optional(),
});

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const rawParams = Object.fromEntries(searchParams.entries());
    const cleaned = Object.fromEntries(
      Object.entries(rawParams).filter(([, v]) => v !== "")
    );

    const parsed = galleryFilterSchema.safeParse(cleaned);
    if (!parsed.success) {
      return jsonError("Invalid gallery filter parameters", 400, parsed.error.flatten());
    }

    const q = parsed.data;
    const conditions = [eq(imageUploads.isPublic, true)];

    if (q.startDate && !Number.isNaN(Date.parse(q.startDate))) {
      conditions.push(gte(imageUploads.capturedAt, new Date(q.startDate)));
    }
    if (q.endDate && !Number.isNaN(Date.parse(q.endDate))) {
      const end = new Date(q.endDate);
      end.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(imageUploads.capturedAt, end));
    }
    if (typeof q.minDetections === "number") {
      conditions.push(gte(imageUploads.detectedCount, q.minDetections));
    }
    if (q.waterBody) {
      conditions.push(eq(imageUploads.waterBody, q.waterBody));
    }
    if (typeof q.minLat === "number") {
      conditions.push(gte(imageUploads.latitude, q.minLat));
    }
    if (typeof q.maxLat === "number") {
      conditions.push(lte(imageUploads.latitude, q.maxLat));
    }
    if (typeof q.minLng === "number") {
      conditions.push(gte(imageUploads.longitude, q.minLng));
    }
    if (typeof q.maxLng === "number") {
      conditions.push(lte(imageUploads.longitude, q.maxLng));
    }

    const [{ total }] = await db
      .select({ total: count() })
      .from(imageUploads)
      .where(and(...conditions));

    const offset = (q.page - 1) * q.pageSize;
    const items = await db
      .select()
      .from(imageUploads)
      .where(and(...conditions))
      .orderBy(desc(imageUploads.capturedAt))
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
    console.error("Gallery GET error:", err);
    return jsonError("Failed to fetch image uploads.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonError("Authentication required to upload marine images.", 401);
    }

    const rl = checkRateLimit(
      `upload-image:${user.id}:${getClientIp(req)}`,
      10,
      60_000
    );
    if (!rl.allowed) {
      return jsonError(
        `Upload rate limit reached. Please wait ${rl.resetInSeconds}s before uploading again.`,
        429
      );
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return jsonError("Expected multipart/form-data upload.", 400);
    }

    const fileEntry = formData.get("image");
    if (!(fileEntry instanceof File)) {
      return jsonError("Please select a JPG or PNG image to upload.", 400);
    }

    const parsedFields = uploadImageFieldsSchema.safeParse({
      latitude: formData.get("latitude"),
      longitude: formData.get("longitude"),
      capturedAt: formData.get("capturedAt"),
      waterBody: formData.get("waterBody"),
      notes: formData.get("notes") ?? "",
    });

    if (!parsedFields.success) {
      return jsonError(
        parsedFields.error.issues[0]?.message || "Invalid image metadata.",
        400,
        parsedFields.error.flatten()
      );
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const fileCheck = validateImageFileServer(fileEntry, buffer);
    if (!fileCheck.valid) {
      return jsonError(fileCheck.error, 400);
    }

    const stored = await storeUploadedFile({
      bucket: "images",
      fileName: fileEntry.name,
      mimeType: fileCheck.normalizedMime,
      buffer,
    });

    const detectionResult = await detectMarinePlastics({
      buffer,
      mimeType: fileCheck.normalizedMime,
      fileName: fileEntry.name,
    });

    const [createdUpload] = await db
      .insert(imageUploads)
      .values({
        userId: user.id,
        uploaderName: user.fullName,
        imageUrl: stored.publicUrl,
        storagePath: stored.storagePath,
        latitude: parsedFields.data.latitude,
        longitude: parsedFields.data.longitude,
        capturedAt: new Date(parsedFields.data.capturedAt),
        waterBody: parsedFields.data.waterBody,
        notes: parsedFields.data.notes || null,
        detectedCount: detectionResult.detectedCount,
        classSummary: detectionResult.classSummary,
        debrisDensityScore: String(detectionResult.debrisDensityScore),
        provider: detectionResult.provider,
        modelName: detectionResult.modelName,
        imageWidth: detectionResult.imageWidth,
        imageHeight: detectionResult.imageHeight,
        isPublic: true,
        isDemo: false,
      })
      .returning();

    let savedDetections: Array<typeof detections.$inferSelect> = [];
    if (detectionResult.detections.length > 0) {
      savedDetections = await db
        .insert(detections)
        .values(
          detectionResult.detections.map((d) => ({
            imageId: createdUpload.id,
            label: d.label,
            confidence: String(d.confidence),
            bboxX: String(d.bbox.x),
            bboxY: String(d.bbox.y),
            bboxWidth: String(d.bbox.width),
            bboxHeight: String(d.bbox.height),
          }))
        )
        .returning();
    }

    return NextResponse.json(
      {
        upload: createdUpload,
        detections: savedDetections,
        isSimulated: detectionResult.isSimulated,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload image POST error:", err);
    return jsonError(
      err instanceof Error ? err.message : "Failed to process image upload.",
      500
    );
  }
}
