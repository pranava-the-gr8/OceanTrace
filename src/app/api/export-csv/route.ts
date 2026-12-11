import { NextResponse } from "next/server";
import { areaReportRequestSchema, jsonError } from "@/lib/validation";
import { generateAreaReport } from "@/lib/area-report-service";

function csvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = areaReportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid area parameters for CSV export",
        400,
        parsed.error.flatten()
      );
    }

    const report = await generateAreaReport(parsed.data, null, false);

    const rows: string[] = [
      [
        "record_type",
        "id",
        "timestamp_utc",
        "latitude",
        "longitude",
        "water_body_or_medium",
        "detected_items_or_concentration",
        "unit",
        "debris_density_score",
        "polymers_or_provider",
        "method_or_sample_id",
        "contributor_or_lab",
      ].join(","),
    ];

    for (const img of report.images) {
      rows.push(
        [
          csvCell("macro_image"),
          csvCell(img.id),
          csvCell(img.capturedAt),
          csvCell(img.latitude),
          csvCell(img.longitude),
          csvCell(img.waterBody),
          csvCell(img.detectedCount),
          csvCell("items"),
          csvCell(img.debrisDensityScore),
          csvCell(img.provider),
          csvCell("computer_vision"),
          csvCell(img.uploaderName),
        ].join(",")
      );
    }

    for (const lab of report.verifiedLabs) {
      rows.push(
        [
          csvCell("verified_microplastic_lab"),
          csvCell(lab.id),
          csvCell(lab.sampledAt),
          csvCell(lab.latitude),
          csvCell(lab.longitude),
          csvCell(lab.medium),
          csvCell(lab.concentration),
          csvCell(lab.concentrationUnit),
          csvCell(""),
          csvCell(lab.polymers.join(";")),
          csvCell(`${lab.method} (${lab.sampleId})`),
          csvCell(lab.labName),
        ].join(",")
      );
    }

    const csvString = rows.join("\n");
    return new NextResponse(csvString, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="oceantrace-raw-data-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("Export CSV error:", err);
    return jsonError("Failed to generate CSV export.", 500);
  }
}
