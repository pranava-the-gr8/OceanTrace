import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { imageUploads, labReports } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();

  const images = await db
    .select({
      id: imageUploads.id,
      imageUrl: imageUploads.imageUrl,
      latitude: imageUploads.latitude,
      longitude: imageUploads.longitude,
      capturedAt: imageUploads.capturedAt,
      waterBody: imageUploads.waterBody,
      detectedCount: imageUploads.detectedCount,
      debrisDensityScore: imageUploads.debrisDensityScore,
      provider: imageUploads.provider,
      uploaderName: imageUploads.uploaderName,
    })
    .from(imageUploads)
    .where(eq(imageUploads.isPublic, true))
    .orderBy(desc(imageUploads.capturedAt))
    .limit(500);

  const labs = await db
    .select({
      id: labReports.id,
      sampleId: labReports.sampleId,
      labName: labReports.labName,
      medium: labReports.medium,
      concentration: labReports.concentration,
      concentrationUnit: labReports.concentrationUnit,
      polymers: labReports.polymers,
      method: labReports.method,
      latitude: labReports.latitude,
      longitude: labReports.longitude,
      sampledAt: labReports.sampledAt,
    })
    .from(labReports)
    .where(eq(labReports.status, "verified"))
    .orderBy(desc(labReports.sampledAt))
    .limit(500);

  return NextResponse.json({
    images: images.map((i) => ({
      ...i,
      debrisDensityScore: Number(i.debrisDensityScore),
      capturedAt: i.capturedAt.toISOString(),
    })),
    labs: labs.map((l) => ({
      ...l,
      concentration: Number(l.concentration),
      sampledAt: l.sampledAt.toISOString(),
    })),
  });
}
