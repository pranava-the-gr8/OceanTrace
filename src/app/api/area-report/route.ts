import { NextResponse } from "next/server";
import { areaReportRequestSchema, jsonError } from "@/lib/validation";
import { generateAreaReport } from "@/lib/area-report-service";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") || "radius";
    const raw =
      mode === "bbox"
        ? {
            mode: "bbox",
            minLat: searchParams.get("minLat"),
            minLng: searchParams.get("minLng"),
            maxLat: searchParams.get("maxLat"),
            maxLng: searchParams.get("maxLng"),
            startDate: searchParams.get("startDate") || undefined,
            endDate: searchParams.get("endDate") || undefined,
          }
        : {
            mode: "radius",
            centerLat: searchParams.get("centerLat") ?? "36.6182",
            centerLng: searchParams.get("centerLng") ?? "-121.9015",
            radiusKm: searchParams.get("radiusKm") ?? "10",
            startDate: searchParams.get("startDate") || undefined,
            endDate: searchParams.get("endDate") || undefined,
          };

    const parsed = areaReportRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid area parameters",
        400,
        parsed.error.flatten()
      );
    }

    const report = await generateAreaReport(parsed.data, null, false);
    return NextResponse.json(report, { status: 200 });
  } catch (err) {
    console.error("Area report GET error:", err);
    return jsonError("Failed to compute area pollution report.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = areaReportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid area report parameters",
        400,
        parsed.error.flatten()
      );
    }

    const user = await getCurrentUser();
    const report = await generateAreaReport(parsed.data, user?.id ?? null, true);
    return NextResponse.json(report, { status: 200 });
  } catch (err) {
    console.error("Area report POST error:", err);
    return jsonError("Failed to compute area pollution report.", 500);
  }
}
