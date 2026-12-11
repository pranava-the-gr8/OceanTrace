import { db } from "@/db";
import { uploadedBlobs } from "@/db/schema";
import {
  createSupabaseAdminClient,
  isSupabaseStorageConfigured,
} from "./supabase/server";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_LAB_REPORT_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const ALLOWED_LAB_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "text/csv",
  "application/csv",
  "text/plain",
  "application/vnd.ms-excel",
]);

function hasJpegMagic(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function hasPngMagic(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  );
}

function hasPdfMagic(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46
  );
}

export function validateImageFileServer(
  file: File,
  buffer: Buffer
): { valid: true; normalizedMime: "image/jpeg" | "image/png" } | { valid: false; error: string } {
  if (buffer.byteLength === 0) {
    return { valid: false, error: "Uploaded image file is empty." };
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image exceeds maximum allowed size of 10 MB.",
    };
  }
  if (!ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase()) && !hasJpegMagic(buffer) && !hasPngMagic(buffer)) {
    return {
      valid: false,
      error: "Only JPG and PNG images are accepted.",
    };
  }
  if (hasPngMagic(buffer)) {
    return { valid: true, normalizedMime: "image/png" };
  }
  if (hasJpegMagic(buffer)) {
    return { valid: true, normalizedMime: "image/jpeg" };
  }
  return {
    valid: false,
    error: "File binary header does not match a valid JPEG or PNG image.",
  };
}

export function validateLabFileServer(
  file: File,
  buffer: Buffer
): { valid: true; normalizedMime: string } | { valid: false; error: string } {
  if (buffer.byteLength === 0) {
    return { valid: false, error: "Uploaded lab report file is empty." };
  }
  if (buffer.byteLength > MAX_LAB_REPORT_BYTES) {
    return {
      valid: false,
      error: "Lab report exceeds maximum allowed size of 15 MB.",
    };
  }

  const lowerName = file.name.toLowerCase();
  const isCsvExt = lowerName.endsWith(".csv");

  if (hasPdfMagic(buffer)) {
    return { valid: true, normalizedMime: "application/pdf" };
  }
  if (hasPngMagic(buffer)) {
    return { valid: true, normalizedMime: "image/png" };
  }
  if (hasJpegMagic(buffer)) {
    return { valid: true, normalizedMime: "image/jpeg" };
  }
  if (isCsvExt || ALLOWED_LAB_MIMES.has(file.type.toLowerCase())) {
    return { valid: true, normalizedMime: "text/csv" };
  }

  return {
    valid: false,
    error: "Allowed lab report formats are PDF, JPG, PNG, or CSV (max 15 MB).",
  };
}

export interface StoredFileResult {
  publicUrl: string;
  storagePath: string;
}

export async function storeUploadedFile(params: {
  bucket: "images" | "lab-reports";
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<StoredFileResult> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safeName}`;

  if (isSupabaseStorageConfigured()) {
    const supabaseAdmin = createSupabaseAdminClient();
    if (supabaseAdmin) {
      const { error } = await supabaseAdmin.storage
        .from(params.bucket)
        .upload(objectPath, params.buffer, {
          contentType: params.mimeType,
          upsert: false,
        });

      if (!error) {
        const { data } = supabaseAdmin.storage
          .from(params.bucket)
          .getPublicUrl(objectPath);
        return {
          publicUrl: data.publicUrl,
          storagePath: `${params.bucket}/${objectPath}`,
        };
      }
    }
  }

  // Fallback to PostgreSQL blob storage served via /api/files/[id]
  const [inserted] = await db
    .insert(uploadedBlobs)
    .values({
      bucket: params.bucket,
      fileName: safeName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      dataBase64: params.buffer.toString("base64"),
    })
    .returning({ id: uploadedBlobs.id });

  return {
    publicUrl: `/api/files/${inserted.id}`,
    storagePath: `db://${params.bucket}/${inserted.id}`,
  };
}
