import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { uploadedBlobs } from "@/db/schema";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const [blob] = await db
    .select()
    .from(uploadedBlobs)
    .where(eq(uploadedBlobs.id, id))
    .limit(1);

  if (!blob) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const binary = Buffer.from(blob.dataBase64, "base64");
  return new NextResponse(binary, {
    status: 200,
    headers: {
      "Content-Type": blob.mimeType,
      "Content-Length": String(binary.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `inline; filename="${blob.fileName}"`,
    },
  });
}
