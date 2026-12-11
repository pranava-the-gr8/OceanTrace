import { NextResponse } from "next/server";
import { areaReportRequestSchema, jsonError } from "@/lib/validation";
import { generateAreaReport } from "@/lib/area-report-service";
import { buildAreaReportPdf } from "@/lib/pdf-generator";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = areaReportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid area parameters for PDF export",
        400,
        parsed.error.flatten()
      );
    }

    const report = await generateAreaReport(parsed.data, null, false);
    const pdfBytes = await buildAreaReportPdf(report);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="oceantrace-pollution-report-${new Date().toISOString().slice(0, 10)}.pdf"`,
      },
    });
  } catch (err) {
    console.error("Export PDF error:", err);
    return jsonError("Failed to generate PDF pollution report.", 500);
  }
}
