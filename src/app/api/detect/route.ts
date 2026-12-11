import { NextResponse } from "next/server";
import { z } from "zod";
import { detectMarinePlastics } from "@/lib/detection";
import { validateImageFileServer } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonError } from "@/lib/validation";

const detectFormMetaSchema = z.object({
  fileName: z.string().max(260).optional(),
});

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`detect:${getClientIp(req)}`, 15, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Rate limit exceeded for detection endpoint. Try again in ${rl.resetInSeconds}s.`,
        429
      );
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return jsonError("Expected multipart/form-data payload.", 400);
    }

    const fileEntry = formData.get("image") ?? formData.get("file");
    if (!(fileEntry instanceof File)) {
      return jsonError("Image file is required under field 'image'.", 400);
    }

    const parsedMeta = detectFormMetaSchema.safeParse({
      fileName: fileEntry.name,
    });
    if (!parsedMeta.success) {
      return jsonError("Invalid file metadata.", 400);
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const fileCheck = validateImageFileServer(fileEntry, buffer);
    if (!fileCheck.valid) {
      return jsonError(fileCheck.error, 400);
    }

    const result = await detectMarinePlastics({
      buffer,
      mimeType: fileCheck.normalizedMime,
      fileName: fileEntry.name,
    });

    return NextResponse.json({ detection: result }, { status: 200 });
  } catch (err) {
    console.error("Detection route error:", err);
    return jsonError(
      err instanceof Error ? err.message : "Failed to run plastic detection.",
      500
    );
  }
}
