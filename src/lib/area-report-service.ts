import { sql, and, eq, gte, lte, desc } from "drizzle-orm";
import { db } from "@/db";
import { imageUploads, labReports, areaReports } from "@/db/schema";
import { ensureSeeded } from "./seed";

export type RiskCategory = "Low" | "Moderate" | "High" | "Critical";

export interface AreaReportQuery {
  mode: "radius" | "bbox";
  centerLat?: number;
  centerLng?: number;
  radiusKm?: number;
  minLat?: number;
  minLng?: number;
  maxLat?: number;
  maxLng?: number;
  startDate?: string;
  endDate?: string;
}

export interface MonthlyTrendPoint {
  month: string;
  avgDebrisDensity: number;
  meanMicroplastics: number;
  monthlyIndex: number;
  imageCount: number;
  labCount: number;
}

export interface AreaReportResult {
  query: AreaReportQuery;
  generatedAt: string;
  summary: {
    imageCount: number;
    totalDetectedItems: number;
    avgDebrisDensity: number;
    labSampleCount: number;
    microplasticMean: number;
    microplasticMedian: number;
    microplasticMax: number;
    aqueousEquivalentMean: number;
    macroNormalized: number;
    microNormalized: number;
    pollutionIndex: number;
    riskCategory: RiskCategory;
  };
  formula: {
    expression: string;
    macroNormalization: string;
    microNormalization: string;
    referenceConcentration: string;
  };
  macroClasses: Array<{ label: string; count: number }>;
  polymerBreakdown: Array<{ polymer: string; count: number; percentage: number }>;
  monthlyTrend: MonthlyTrendPoint[];
  images: Array<{
    id: string;
    imageUrl: string;
    latitude: number;
    longitude: number;
    capturedAt: string;
    waterBody: string;
    detectedCount: number;
    debrisDensityScore: number;
    provider: "roboflow" | "mock";
    uploaderName: string;
  }>;
  verifiedLabs: Array<{
    id: string;
    sampleId: string;
    labName: string;
    medium: string;
    concentration: number;
    concentrationUnit: string;
    polymers: string[];
    method: string;
    sizeRange: string;
    latitude: number;
    longitude: number;
    sampledAt: string;
    verifierName: string | null;
  }>;
}

/**
 * Normalizes microplastic aqueous-equivalent concentration (particles/L) to 0..100
 * using logarithmic scaling against C_ref = 50 particles/L:
 *   I_micro = min(100, ln(1 + C_eq) / ln(1 + 50) * 100)
 */
export function normalizeMicroplasticConcentration(cEqParticlesPerL: number): number {
  if (cEqParticlesPerL <= 0) return 0;
  const score = (Math.log(1 + cEqParticlesPerL) / Math.log(1 + 50)) * 100;
  return Number(Math.min(100, Math.max(0, score)).toFixed(2));
}

export function classifyRisk(index: number): RiskCategory {
  if (index >= 75) return "Critical";
  if (index >= 50) return "High";
  if (index >= 25) return "Moderate";
  return "Low";
}

function computeMedian(sortedValues: number[]): number {
  if (sortedValues.length === 0) return 0;
  const mid = Math.floor(sortedValues.length / 2);
  if (sortedValues.length % 2 === 1) {
    return sortedValues[mid];
  }
  return (sortedValues[mid - 1] + sortedValues[mid]) / 2;
}

export async function generateAreaReport(
  query: AreaReportQuery,
  createdByUserId?: string | null,
  persistLog = false
): Promise<AreaReportResult> {
  await ensureSeeded();

  const imgConditions = [eq(imageUploads.isPublic, true)];
  const labConditions = [eq(labReports.status, "verified")];

  if (query.startDate && !Number.isNaN(Date.parse(query.startDate))) {
    const start = new Date(query.startDate);
    imgConditions.push(gte(imageUploads.capturedAt, start));
    labConditions.push(gte(labReports.sampledAt, start));
  }

  if (query.endDate && !Number.isNaN(Date.parse(query.endDate))) {
    const end = new Date(query.endDate);
    end.setUTCHours(23, 59, 59, 999);
    imgConditions.push(lte(imageUploads.capturedAt, end));
    labConditions.push(lte(labReports.sampledAt, end));
  }

  if (query.mode === "radius") {
    const cLat = query.centerLat ?? 0;
    const cLng = query.centerLng ?? 0;
    const rKm = query.radiusKm ?? 10;

    // Exact spherical Haversine distance filter in SQL (matches PostGIS ST_DWithin to <0.2%)
    imgConditions.push(
      sql`(6371.0 * 2.0 * ASIN(SQRT(
        POWER(SIN(RADIANS(${imageUploads.latitude} - ${cLat}) / 2.0), 2) +
        COS(RADIANS(${cLat})) * COS(RADIANS(${imageUploads.latitude})) *
        POWER(SIN(RADIANS(${imageUploads.longitude} - ${cLng}) / 2.0), 2)
      ))) <= ${rKm}`
    );

    labConditions.push(
      sql`(6371.0 * 2.0 * ASIN(SQRT(
        POWER(SIN(RADIANS(${labReports.latitude} - ${cLat}) / 2.0), 2) +
        COS(RADIANS(${cLat})) * COS(RADIANS(${labReports.latitude})) *
        POWER(SIN(RADIANS(${labReports.longitude} - ${cLng}) / 2.0), 2)
      ))) <= ${rKm}`
    );
  } else {
    const minLat = Math.min(query.minLat ?? -90, query.maxLat ?? 90);
    const maxLat = Math.max(query.minLat ?? -90, query.maxLat ?? 90);
    const minLng = Math.min(query.minLng ?? -180, query.maxLng ?? 180);
    const maxLng = Math.max(query.minLng ?? -180, query.maxLng ?? 180);

    imgConditions.push(
      gte(imageUploads.latitude, minLat),
      lte(imageUploads.latitude, maxLat),
      gte(imageUploads.longitude, minLng),
      lte(imageUploads.longitude, maxLng)
    );

    labConditions.push(
      gte(labReports.latitude, minLat),
      lte(labReports.latitude, maxLat),
      gte(labReports.longitude, minLng),
      lte(labReports.longitude, maxLng)
    );
  }

  const matchedImages = await db
    .select()
    .from(imageUploads)
    .where(and(...imgConditions))
    .orderBy(desc(imageUploads.capturedAt));

  const matchedLabs = await db
    .select()
    .from(labReports)
    .where(and(...labConditions))
    .orderBy(desc(labReports.sampledAt));

  // Macro-debris statistics
  const imageCount = matchedImages.length;
  let totalDetectedItems = 0;
  let densitySum = 0;
  const macroClassCounts: Record<string, number> = {};

  for (const img of matchedImages) {
    totalDetectedItems += img.detectedCount;
    densitySum += Number(img.debrisDensityScore);
    const summaryObj = img.classSummary ?? {};
    for (const [cls, cnt] of Object.entries(summaryObj)) {
      macroClassCounts[cls] = (macroClassCounts[cls] ?? 0) + Number(cnt);
    }
  }

  const avgDebrisDensity =
    imageCount > 0 ? Number((densitySum / imageCount).toFixed(2)) : 0;

  // Verified microplastic statistics
  const labSampleCount = matchedLabs.length;
  const rawConcentrations = matchedLabs
    .map((r) => Number(r.concentration))
    .sort((a, b) => a - b);

  const eqConcentrations = matchedLabs.map((r) => {
    const val = Number(r.concentration);
    return r.concentrationUnit === "particles/kg" ? val * 0.1 : val;
  });

  const microplasticMean =
    labSampleCount > 0
      ? Number(
          (
            rawConcentrations.reduce((acc, v) => acc + v, 0) / labSampleCount
          ).toFixed(2)
        )
      : 0;

  const microplasticMedian = Number(computeMedian(rawConcentrations).toFixed(2));
  const microplasticMax =
    labSampleCount > 0
      ? Number(rawConcentrations[rawConcentrations.length - 1].toFixed(2))
      : 0;

  const aqueousEquivalentMean =
    labSampleCount > 0
      ? Number(
          (
            eqConcentrations.reduce((acc, v) => acc + v, 0) / labSampleCount
          ).toFixed(2)
        )
      : 0;

  // Polymer breakdown
  const polymerMap: Record<string, number> = {};
  let totalPolymerMentions = 0;
  for (const lab of matchedLabs) {
    for (const poly of lab.polymers) {
      polymerMap[poly] = (polymerMap[poly] ?? 0) + 1;
      totalPolymerMentions += 1;
    }
  }

  const polymerBreakdown = Object.entries(polymerMap)
    .map(([polymer, count]) => ({
      polymer,
      count,
      percentage:
        totalPolymerMentions > 0
          ? Number(((count / totalPolymerMentions) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const macroClasses = Object.entries(macroClassCounts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  // Combined Pollution Index (0..100): 50% Macro + 50% Micro
  const macroNormalized = Number(
    Math.min(100, Math.max(0, avgDebrisDensity)).toFixed(2)
  );
  const microNormalized = normalizeMicroplasticConcentration(
    aqueousEquivalentMean
  );
  const pollutionIndex = Number(
    (0.5 * macroNormalized + 0.5 * microNormalized).toFixed(2)
  );
  const riskCategory = classifyRisk(pollutionIndex);

  // Monthly time trend
  const monthBuckets = new Map<
    string,
    { densities: number[]; rawConcs: number[]; eqConcs: number[] }
  >();

  for (const img of matchedImages) {
    const ym = img.capturedAt.toISOString().slice(0, 7);
    const b = monthBuckets.get(ym) ?? {
      densities: [],
      rawConcs: [],
      eqConcs: [],
    };
    b.densities.push(Number(img.debrisDensityScore));
    monthBuckets.set(ym, b);
  }

  for (const lab of matchedLabs) {
    const ym = lab.sampledAt.toISOString().slice(0, 7);
    const b = monthBuckets.get(ym) ?? {
      densities: [],
      rawConcs: [],
      eqConcs: [],
    };
    const raw = Number(lab.concentration);
    b.rawConcs.push(raw);
    b.eqConcs.push(lab.concentrationUnit === "particles/kg" ? raw * 0.1 : raw);
    monthBuckets.set(ym, b);
  }

  const monthlyTrend: MonthlyTrendPoint[] = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => {
      const avgD =
        b.densities.length > 0
          ? b.densities.reduce((s, v) => s + v, 0) / b.densities.length
          : 0;
      const avgC =
        b.rawConcs.length > 0
          ? b.rawConcs.reduce((s, v) => s + v, 0) / b.rawConcs.length
          : 0;
      const avgEq =
        b.eqConcs.length > 0
          ? b.eqConcs.reduce((s, v) => s + v, 0) / b.eqConcs.length
          : 0;
      const mNorm = Math.min(100, Math.max(0, avgD));
      const cNorm = normalizeMicroplasticConcentration(avgEq);
      return {
        month,
        avgDebrisDensity: Number(avgD.toFixed(2)),
        meanMicroplastics: Number(avgC.toFixed(2)),
        monthlyIndex: Number((0.5 * mNorm + 0.5 * cNorm).toFixed(2)),
        imageCount: b.densities.length,
        labCount: b.rawConcs.length,
      };
    });

  const summary = {
    imageCount,
    totalDetectedItems,
    avgDebrisDensity,
    labSampleCount,
    microplasticMean,
    microplasticMedian,
    microplasticMax,
    aqueousEquivalentMean,
    macroNormalized,
    microNormalized,
    pollutionIndex,
    riskCategory,
  };

  if (persistLog) {
    await db
      .insert(areaReports)
      .values({
        createdBy: createdByUserId ?? null,
        queryMode: query.mode,
        queryParams: query as unknown as Record<string, unknown>,
        summary: summary as unknown as Record<string, unknown>,
        pollutionIndex: String(pollutionIndex),
        riskCategory,
      })
      .catch(() => undefined);
  }

  return {
    query,
    generatedAt: new Date().toISOString(),
    summary,
    formula: {
      expression: "PI = 0.50 * I_macro + 0.50 * I_micro",
      macroNormalization:
        "I_macro = clamp(mean(DebrisDensityScore), 0, 100), combining weighted item count and bounding-box surface coverage.",
      microNormalization:
        "I_micro = min(100, ln(1 + C_eq) / ln(1 + 50) * 100), where sediment/biota (particles/kg) use a 0.1x partition factor to aqueous equivalent (particles/L).",
      referenceConcentration: "50 particles/L (coastal critical threshold)",
    },
    macroClasses,
    polymerBreakdown,
    monthlyTrend,
    images: matchedImages.map((i) => ({
      id: i.id,
      imageUrl: i.imageUrl,
      latitude: i.latitude,
      longitude: i.longitude,
      capturedAt: i.capturedAt.toISOString(),
      waterBody: i.waterBody,
      detectedCount: i.detectedCount,
      debrisDensityScore: Number(i.debrisDensityScore),
      provider: i.provider,
      uploaderName: i.uploaderName,
    })),
    verifiedLabs: matchedLabs.map((l) => ({
      id: l.id,
      sampleId: l.sampleId,
      labName: l.labName,
      medium: l.medium,
      concentration: Number(l.concentration),
      concentrationUnit: l.concentrationUnit,
      polymers: l.polymers,
      method: l.method,
      sizeRange: l.sizeRange,
      latitude: l.latitude,
      longitude: l.longitude,
      sampledAt: l.sampledAt.toISOString(),
      verifierName: l.verifierName,
    })),
  };
}
