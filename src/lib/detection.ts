export interface BoundingBox {
  /** Normalized top-left X coordinate (0..1) */
  x: number;
  /** Normalized top-left Y coordinate (0..1) */
  y: number;
  /** Normalized box width (0..1) */
  width: number;
  /** Normalized box height (0..1) */
  height: number;
}

export interface DetectedObject {
  label: string;
  confidence: number;
  bbox: BoundingBox;
}

export interface DetectionResult {
  provider: "roboflow" | "mock";
  isSimulated: boolean;
  modelName: string;
  imageWidth: number;
  imageHeight: number;
  detectedCount: number;
  classSummary: Record<string, number>;
  /** Estimated macro-plastic debris density score (0..100) */
  debrisDensityScore: number;
  detections: DetectedObject[];
}

export interface DetectionInput {
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
}

export interface DetectionProvider {
  readonly name: "roboflow" | "mock";
  detect(input: DetectionInput): Promise<DetectionResult>;
}

const HAZARD_WEIGHTS: Record<string, number> = {
  net: 1.55,
  fishing_line: 1.4,
  rope: 1.3,
  bag: 1.25,
  bottle: 1.1,
  foam: 1.15,
  cup: 1.0,
  wrapper: 0.95,
  fragment: 0.9,
  cap: 0.85,
};

function normalizePlasticClass(rawClass: string): string {
  const lower = rawClass.toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (lower.includes("bottle")) return "bottle";
  if (lower.includes("bag") || lower.includes("film")) return "bag";
  if (lower.includes("net") || lower.includes("gear")) return "net";
  if (lower.includes("foam") || lower.includes("styrofoam") || lower.includes("polystyrene"))
    return "foam";
  if (lower.includes("cap") || lower.includes("lid")) return "cap";
  if (lower.includes("cup")) return "cup";
  if (lower.includes("wrap") || lower.includes("packet")) return "wrapper";
  if (lower.includes("rope") || lower.includes("line")) return "rope";
  if (lower.includes("fragment") || lower.includes("pellet") || lower.includes("plastic"))
    return "fragment";
  return lower || "fragment";
}

export function computeDebrisDensityScore(
  items: DetectedObject[]
): number {
  if (items.length === 0) return 0;

  let weightedCount = 0;
  let totalAreaFraction = 0;

  for (const item of items) {
    const weight = HAZARD_WEIGHTS[item.label] ?? 1.0;
    weightedCount += weight * (0.65 + 0.35 * item.confidence);
    totalAreaFraction += item.bbox.width * item.bbox.height * weight;
  }

  // Count component saturates around ~8 weighted debris items (max 65 pts)
  const countComponent = Math.min(65, weightedCount * 9.5);
  // Coverage component rewards spatial footprint of debris in frame (max 35 pts)
  const areaComponent = Math.min(35, totalAreaFraction * 95);

  const rawScore = countComponent + areaComponent;
  return Number(Math.min(100, Math.max(0, rawScore)).toFixed(2));
}

function readImageDimensions(buffer: Buffer): { width: number; height: number } {
  // PNG header: width at bytes 16..19, height at 20..23
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0 && width < 20000 && height < 20000) {
      return { width, height };
    }
  }

  // JPEG SOF0/SOF2 marker scan
  if (buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1];
      if (
        marker === 0xc0 ||
        marker === 0xc1 ||
        marker === 0xc2 ||
        marker === 0xc3
      ) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) {
          return { width, height };
        }
        break;
      }
      if (marker === 0xd9 || marker === 0xda) {
        break;
      }
      const segLength = buffer.readUInt16BE(offset + 2);
      if (segLength < 2) break;
      offset += 2 + segLength;
    }
  }

  return { width: 1280, height: 853 };
}

interface RoboflowPrediction {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class: string;
}

interface RoboflowApiResponse {
  image?: { width?: number; height?: number };
  predictions?: RoboflowPrediction[];
}

export class RoboflowDetectionProvider implements DetectionProvider {
  public readonly name = "roboflow" as const;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly version: string
  ) {}

  async detect(input: DetectionInput): Promise<DetectionResult> {
    const fallbackDims = readImageDimensions(input.buffer);
    const endpoint = new URL(
      `https://detect.roboflow.com/${encodeURIComponent(this.model)}/${encodeURIComponent(this.version)}`
    );
    endpoint.searchParams.set("api_key", this.apiKey);

    const base64Image = input.buffer.toString("base64");
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: base64Image,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "Unknown Roboflow error");
      throw new Error(
        `Roboflow inference failed (${response.status}): ${text.slice(0, 200)}`
      );
    }

    const payload = (await response.json()) as RoboflowApiResponse;
    const imgWidth = payload.image?.width || fallbackDims.width;
    const imgHeight = payload.image?.height || fallbackDims.height;

    const rawPreds = Array.isArray(payload.predictions)
      ? payload.predictions
      : [];

    const parsedDetections: DetectedObject[] = rawPreds.map((pred) => {
      const normW = Math.min(1, Math.max(0.02, pred.width / imgWidth));
      const normH = Math.min(1, Math.max(0.02, pred.height / imgHeight));
      const normX = Math.min(
        1 - normW,
        Math.max(0, pred.x / imgWidth - normW / 2)
      );
      const normY = Math.min(
        1 - normH,
        Math.max(0, pred.y / imgHeight - normH / 2)
      );

      return {
        label: normalizePlasticClass(pred.class),
        confidence: Number(Math.min(1, Math.max(0, pred.confidence)).toFixed(4)),
        bbox: {
          x: Number(normX.toFixed(4)),
          y: Number(normY.toFixed(4)),
          width: Number(normW.toFixed(4)),
          height: Number(normH.toFixed(4)),
        },
      };
    });

    const classSummary: Record<string, number> = {};
    for (const det of parsedDetections) {
      classSummary[det.label] = (classSummary[det.label] ?? 0) + 1;
    }

    return {
      provider: "roboflow",
      isSimulated: false,
      modelName: `${this.model}/${this.version}`,
      imageWidth: imgWidth,
      imageHeight: imgHeight,
      detectedCount: parsedDetections.length,
      classSummary,
      debrisDensityScore: computeDebrisDensityScore(parsedDetections),
      detections: parsedDetections,
    };
  }
}

export class MockDetectionProvider implements DetectionProvider {
  public readonly name = "mock" as const;

  async detect(input: DetectionInput): Promise<DetectionResult> {
    const dims = readImageDimensions(input.buffer);

    // Deterministic hash seeded from image bytes so identical uploads yield consistent detections
    let seed = 2166136261;
    const step = Math.max(1, Math.floor(input.buffer.length / 512));
    for (let i = 0; i < input.buffer.length; i += step) {
      seed ^= input.buffer[i];
      seed = Math.imul(seed, 16777619) >>> 0;
    }

    const nextRand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const candidateClasses = [
      "bottle",
      "bag",
      "fragment",
      "net",
      "cap",
      "foam",
      "wrapper",
    ];

    // Generate 2 to 6 well-separated bounding boxes
    const count = 2 + Math.floor(nextRand() * 5);
    const anchorSlots = [
      { x: 0.12, y: 0.22 },
      { x: 0.54, y: 0.25 },
      { x: 0.24, y: 0.58 },
      { x: 0.62, y: 0.56 },
      { x: 0.4, y: 0.38 },
      { x: 0.72, y: 0.2 },
    ];

    const simulatedDetections: DetectedObject[] = [];
    for (let i = 0; i < count; i++) {
      const label =
        candidateClasses[Math.floor(nextRand() * candidateClasses.length)];
      const slot = anchorSlots[i % anchorSlots.length];

      const baseSize =
        label === "net"
          ? { w: 0.3, h: 0.32 }
          : label === "cap"
            ? { w: 0.09, h: 0.1 }
            : label === "fragment"
              ? { w: 0.13, h: 0.13 }
              : { w: 0.21, h: 0.26 };

      const jitterX = (nextRand() - 0.5) * 0.08;
      const jitterY = (nextRand() - 0.5) * 0.08;
      const width = Number(
        Math.min(0.42, Math.max(0.07, baseSize.w + (nextRand() - 0.5) * 0.05)).toFixed(4)
      );
      const height = Number(
        Math.min(0.45, Math.max(0.07, baseSize.h + (nextRand() - 0.5) * 0.05)).toFixed(4)
      );
      const x = Number(
        Math.min(0.96 - width, Math.max(0.04, slot.x + jitterX)).toFixed(4)
      );
      const y = Number(
        Math.min(0.96 - height, Math.max(0.04, slot.y + jitterY)).toFixed(4)
      );
      const confidence = Number((0.74 + nextRand() * 0.23).toFixed(4));

      simulatedDetections.push({
        label,
        confidence,
        bbox: { x, y, width, height },
      });
    }

    const classSummary: Record<string, number> = {};
    for (const det of simulatedDetections) {
      classSummary[det.label] = (classSummary[det.label] ?? 0) + 1;
    }

    return {
      provider: "mock",
      isSimulated: true,
      modelName: "simulated-marine-plastics-v1",
      imageWidth: dims.width,
      imageHeight: dims.height,
      detectedCount: simulatedDetections.length,
      classSummary,
      debrisDensityScore: computeDebrisDensityScore(simulatedDetections),
      detections: simulatedDetections,
    };
  }
}

export function getDetectionProvider(): DetectionProvider {
  const apiKey = process.env.ROBOFLOW_API_KEY?.trim();
  const model = process.env.ROBOFLOW_MODEL?.trim() || "marine-plastics-detection";
  const version = process.env.ROBOFLOW_VERSION?.trim() || "1";

  if (apiKey && apiKey.length > 5) {
    return new RoboflowDetectionProvider(apiKey, model, version);
  }
  return new MockDetectionProvider();
}

export async function detectMarinePlastics(
  input: DetectionInput
): Promise<DetectionResult> {
  const provider = getDetectionProvider();
  return provider.detect(input);
}
