import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { AreaReportResult } from "./area-report-service";

function sanitizePdfText(input: string): string {
  // Replace non-WinAnsi characters (like µ -> u, – -> -) so StandardFonts render cleanly
  return input
    .replace(/µ/g, "u")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, "");
}

export async function buildAreaReportPdf(
  report: AreaReportResult
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();
  let y = height - 48;

  const ensureSpace = (needed: number) => {
    if (y - needed < 54) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = height - 48;
    }
  };

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 96,
    width,
    height: 96,
    color: rgb(0.043, 0.145, 0.271), // #0B2545
  });

  page.drawText("OceanTrace | Marine Plastics & Microplastics Assessment", {
    x: 40,
    y: height - 44,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  const areaDesc =
    report.query.mode === "radius"
      ? `Radius Query: (${report.query.centerLat?.toFixed(4)}, ${report.query.centerLng?.toFixed(4)}) - ${report.query.radiusKm} km`
      : `Bounding Box: [${report.query.minLat?.toFixed(3)}, ${report.query.minLng?.toFixed(3)}] to [${report.query.maxLat?.toFixed(3)}, ${report.query.maxLng?.toFixed(3)}]`;

  page.drawText(sanitizePdfText(areaDesc), {
    x: 40,
    y: height - 66,
    size: 10,
    font: fontRegular,
    color: rgb(0.75, 0.92, 0.9),
  });

  page.drawText(
    `Generated UTC: ${report.generatedAt.slice(0, 19).replace("T", " ")}`,
    {
      x: 40,
      y: height - 82,
      size: 9,
      font: fontRegular,
      color: rgb(0.65, 0.8, 0.85),
    }
  );

  y = height - 124;

  // Combined Pollution Index Highlight Box
  page.drawRectangle({
    x: 40,
    y: y - 62,
    width: width - 80,
    height: 62,
    color: rgb(0.94, 0.99, 0.98),
    borderColor: rgb(0.05, 0.58, 0.53),
    borderWidth: 1,
  });

  page.drawText(
    `Combined Pollution Index: ${report.summary.pollutionIndex.toFixed(1)} / 100   (${report.summary.riskCategory.toUpperCase()} RISK)`,
    {
      x: 54,
      y: y - 24,
      size: 14,
      font: fontBold,
      color: rgb(0.043, 0.145, 0.271),
    }
  );

  page.drawText(
    `Macro-Debris Sub-Index (50%): ${report.summary.macroNormalized.toFixed(1)}   |   Microplastics Sub-Index (50%): ${report.summary.microNormalized.toFixed(1)}`,
    {
      x: 54,
      y: y - 46,
      size: 10,
      font: fontRegular,
      color: rgb(0.2, 0.3, 0.4),
    }
  );

  y -= 86;

  // Section 1: Summary Metrics
  page.drawText("1. Executive Area Telemetry", {
    x: 40,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.043, 0.145, 0.271),
  });
  y -= 20;

  const statLines = [
    `Public Coastal Images Analyzed: ${report.summary.imageCount} images (${report.summary.totalDetectedItems} total macro-plastic items detected)`,
    `Average Macro-Debris Density Score: ${report.summary.avgDebrisDensity.toFixed(2)} / 100`,
    `Verified Microplastic Lab Samples: ${report.summary.labSampleCount} verified reports`,
    `Microplastic Concentration (Raw): Mean ${report.summary.microplasticMean} | Median ${report.summary.microplasticMedian} | Max ${report.summary.microplasticMax}`,
    `Aqueous-Equivalent Concentration: ${report.summary.aqueousEquivalentMean} particles/L`,
  ];

  for (const line of statLines) {
    page.drawText(sanitizePdfText(line), {
      x: 48,
      y,
      size: 10,
      font: fontRegular,
      color: rgb(0.12, 0.16, 0.23),
    });
    y -= 16;
  }

  y -= 10;

  // Section 2: Methodology & Formula
  ensureSpace(90);
  page.drawText("2. Pollution Index Formula & Normalization", {
    x: 40,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.043, 0.145, 0.271),
  });
  y -= 18;

  const formulaLines = [
    `Formula: ${report.formula.expression}`,
    `Macro (50%): ${report.formula.macroNormalization}`,
    `Micro (50%): ${report.formula.microNormalization}`,
    `Thresholds: Low (0-24.9) | Moderate (25-49.9) | High (50-74.9) | Critical (75-100)`,
  ];

  for (const line of formulaLines) {
    page.drawText(sanitizePdfText(line.slice(0, 108)), {
      x: 48,
      y,
      size: 9,
      font: fontRegular,
      color: rgb(0.25, 0.32, 0.4),
    });
    y -= 14;
  }

  y -= 12;

  // Section 3: Polymer & Macro Class Breakdown
  ensureSpace(80);
  page.drawText("3. Polymer & Macro-Debris Composition", {
    x: 40,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.043, 0.145, 0.271),
  });
  y -= 18;

  const polyStr =
    report.polymerBreakdown.length > 0
      ? report.polymerBreakdown
          .map((p) => `${p.polymer}: ${p.count} (${p.percentage}%)`)
          .join("  |  ")
      : "No verified polymer profiles in selected area.";

  page.drawText(sanitizePdfText(`Polymers: ${polyStr}`), {
    x: 48,
    y,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.12, 0.16, 0.23),
  });
  y -= 16;

  const macroStr =
    report.macroClasses.length > 0
      ? report.macroClasses.map((m) => `${m.label}: ${m.count}`).join("  |  ")
      : "No macro-plastic detections in selected area.";

  page.drawText(sanitizePdfText(`Macro Classes: ${macroStr}`), {
    x: 48,
    y,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.12, 0.16, 0.23),
  });
  y -= 24;

  // Section 4: Verified Lab Samples Table
  ensureSpace(80);
  page.drawText("4. Verified Microplastic Lab Measurements", {
    x: 40,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.043, 0.145, 0.271),
  });
  y -= 18;

  if (report.verifiedLabs.length === 0) {
    page.drawText("No verified lab samples recorded inside this boundary.", {
      x: 48,
      y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.4, 0.45, 0.5),
    });
    y -= 18;
  } else {
    for (const lab of report.verifiedLabs.slice(0, 15)) {
      ensureSpace(20);
      const rowText = `${lab.sampleId} | ${lab.labName.slice(0, 26)} | ${lab.medium} | ${lab.concentration} ${lab.concentrationUnit} | ${lab.method} | [${lab.polymers.join(",")}]`;
      page.drawText(sanitizePdfText(rowText.slice(0, 105)), {
        x: 48,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.15, 0.2, 0.28),
      });
      y -= 14;
    }
  }

  y -= 12;

  // Section 5: Image Observations Table
  ensureSpace(80);
  page.drawText("5. Coastal Macro-Debris Image Surveys", {
    x: 40,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.043, 0.145, 0.271),
  });
  y -= 18;

  if (report.images.length === 0) {
    page.drawText("No image uploads recorded inside this boundary.", {
      x: 48,
      y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.4, 0.45, 0.5),
    });
  } else {
    for (const img of report.images.slice(0, 15)) {
      ensureSpace(20);
      const rowText = `${img.capturedAt.slice(0, 10)} | (${img.latitude.toFixed(4)}, ${img.longitude.toFixed(4)}) | ${img.waterBody} | Items: ${img.detectedCount} | Density: ${img.debrisDensityScore} | Provider: ${img.provider}`;
      page.drawText(sanitizePdfText(rowText.slice(0, 108)), {
        x: 48,
        y,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.15, 0.2, 0.28),
      });
      y -= 14;
    }
  }

  return pdfDoc.save();
}
