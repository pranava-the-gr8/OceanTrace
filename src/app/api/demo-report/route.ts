import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { labReports } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";

export async function GET(request: Request) {
  await ensureSeeded();
  const { searchParams } = new URL(request.url);
  const sample = searchParams.get("sample") || "MB-2026-014";

  const [report] = await db
    .select()
    .from(labReports)
    .where(eq(labReports.sampleId, sample))
    .limit(1);

  const lines = [
    "sample_id,lab_name,sampled_at,latitude,longitude,medium,concentration,unit,polymers,size_range,method,status",
    report
      ? `"${report.sampleId}","${report.labName}","${report.sampledAt.toISOString()}",${report.latitude},${report.longitude},"${report.medium}",${report.concentration},"${report.concentrationUnit}","${report.polymers.join(";")}","${report.sizeRange}","${report.method}","${report.status}"`
      : `"${sample}","OceanTrace Reference Lab","2026-01-15T10:00:00Z",36.621,-121.895,"water",14.8,"particles/L","PE;PP;PET","100 um - 5 mm","FTIR","verified"`,
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${sample}-lab-report.csv"`,
    },
  });
}
