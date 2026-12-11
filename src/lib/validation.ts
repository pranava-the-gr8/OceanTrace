import { z } from "zod";
import { NextResponse } from "next/server";

export const coordinateLatSchema = z.coerce
  .number()
  .finite()
  .min(-90, "Latitude must be between -90 and 90")
  .max(90, "Latitude must be between -90 and 90");

export const coordinateLngSchema = z.coerce
  .number()
  .finite()
  .min(-180, "Longitude must be between -180 and 180")
  .max(180, "Longitude must be between -180 and 180");

export const waterBodySchema = z.enum(["ocean", "beach", "river", "estuary"]);
export const sampleMediumSchema = z.enum(["water", "sediment", "biota"]);
export const polymerTypeSchema = z.enum([
  "PE",
  "PP",
  "PS",
  "PET",
  "PVC",
  "other",
]);

export const signupSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100),
  organization: z.string().trim().max(140).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const uploadImageFieldsSchema = z.object({
  latitude: coordinateLatSchema,
  longitude: coordinateLngSchema,
  capturedAt: z
    .string()
    .min(1, "Capture date is required")
    .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid capture date"),
  waterBody: waterBodySchema,
  notes: z.string().trim().max(2000).optional().default(""),
});

export const uploadLabReportFieldsSchema = z.object({
  latitude: coordinateLatSchema,
  longitude: coordinateLngSchema,
  sampledAt: z
    .string()
    .min(1, "Sampling date is required")
    .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid sampling date"),
  labName: z
    .string()
    .trim()
    .min(2, "Lab name is required")
    .max(160),
  sampleId: z
    .string()
    .trim()
    .min(2, "Sample ID is required")
    .max(80),
  medium: sampleMediumSchema,
  concentration: z.coerce
    .number()
    .finite()
    .nonnegative("Concentration must be 0 or greater")
    .max(1_000_000, "Concentration exceeds plausible bounds"),
  concentrationUnit: z.enum(["particles/L", "particles/kg"]),
  polymers: z
    .array(polymerTypeSchema)
    .min(1, "Select at least one dominant polymer type"),
  sizeRange: z
    .string()
    .trim()
    .min(2, "Particle size range is required")
    .max(100),
  method: z
    .string()
    .trim()
    .min(2, "Analytical method is required")
    .max(100),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const verifyReportSchema = z.object({
  reportId: z.string().uuid("Invalid lab report ID"),
  status: z.enum(["verified", "rejected"]),
  comment: z
    .string()
    .trim()
    .min(3, "Please provide a brief verification or rejection comment")
    .max(1000),
});

export const areaReportRadiusSchema = z.object({
  mode: z.literal("radius"),
  centerLat: coordinateLatSchema,
  centerLng: coordinateLngSchema,
  radiusKm: z.coerce
    .number()
    .positive()
    .max(2500, "Radius cannot exceed 2,500 km"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const areaReportBboxSchema = z.object({
  mode: z.literal("bbox"),
  minLat: coordinateLatSchema,
  minLng: coordinateLngSchema,
  maxLat: coordinateLatSchema,
  maxLng: coordinateLngSchema,
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const areaReportRequestSchema = z.discriminatedUnion("mode", [
  areaReportRadiusSchema,
  areaReportBboxSchema,
]);

export const updateRoleSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  role: z.enum(["user", "lab_verifier", "admin"]),
});

export const deleteContentSchema = z.object({
  type: z.enum(["image", "lab_report"]),
  id: z.string().uuid("Invalid item ID"),
});

export function jsonError(
  message: string,
  status = 400,
  issues?: unknown
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      ...(issues ? { issues } : {}),
    },
    { status }
  );
}
