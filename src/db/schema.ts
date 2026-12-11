import {
  pgTable,
  pgEnum,
  uuid,
  text,
  doublePrecision,
  timestamp,
  integer,
  numeric,
  boolean,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "user",
  "lab_verifier",
  "admin",
]);

export const waterBodyEnum = pgEnum("water_body_type", [
  "ocean",
  "beach",
  "river",
  "estuary",
]);

export const sampleMediumEnum = pgEnum("sample_medium", [
  "water",
  "sediment",
  "biota",
]);

export const verificationStatusEnum = pgEnum("verification_status", [
  "pending",
  "verified",
  "rejected",
]);

export const detectionProviderEnum = pgEnum("detection_provider", [
  "roboflow",
  "mock",
]);

export const profiles = pgTable("profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull().default("OceanTrace Contributor"),
  role: userRoleEnum("role").notNull().default("user"),
  organization: text("organization"),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const imageUploads = pgTable(
  "image_uploads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    uploaderName: text("uploader_name")
      .notNull()
      .default("Anonymous Researcher"),
    imageUrl: text("image_url").notNull(),
    storagePath: text("storage_path"),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    waterBody: waterBodyEnum("water_body").notNull().default("beach"),
    notes: text("notes"),
    detectedCount: integer("detected_count").notNull().default(0),
    classSummary: jsonb("class_summary")
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    debrisDensityScore: numeric("debris_density_score", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("0"),
    provider: detectionProviderEnum("provider").notNull().default("mock"),
    modelName: text("model_name").notNull().default("mock-marine-debris-v1"),
    imageWidth: integer("image_width").notNull().default(1200),
    imageHeight: integer("image_height").notNull().default(800),
    isPublic: boolean("is_public").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_image_uploads_lat_lng").on(table.latitude, table.longitude),
    index("idx_image_uploads_captured").on(table.capturedAt),
  ]
);

export const detections = pgTable(
  "detections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    imageId: uuid("image_id")
      .notNull()
      .references(() => imageUploads.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    confidence: numeric("confidence", { precision: 5, scale: 4 }).notNull(),
    bboxX: numeric("bbox_x", { precision: 6, scale: 4 }).notNull(),
    bboxY: numeric("bbox_y", { precision: 6, scale: 4 }).notNull(),
    bboxWidth: numeric("bbox_width", { precision: 6, scale: 4 }).notNull(),
    bboxHeight: numeric("bbox_height", { precision: 6, scale: 4 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_detections_image_id").on(table.imageId)]
);

export const labReports = pgTable(
  "lab_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    uploaderName: text("uploader_name").notNull().default("Marine Lab Analyst"),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    fileMimeType: text("file_mime_type").notNull().default("application/pdf"),
    storagePath: text("storage_path"),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    sampledAt: timestamp("sampled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    labName: text("lab_name").notNull(),
    sampleId: text("sample_id").notNull(),
    medium: sampleMediumEnum("medium").notNull().default("water"),
    concentration: numeric("concentration", {
      precision: 12,
      scale: 3,
    }).notNull(),
    concentrationUnit: text("concentration_unit")
      .notNull()
      .default("particles/L"),
    polymers: text("polymers").array().notNull().default([]),
    sizeRange: text("size_range").notNull(),
    method: text("method").notNull(),
    notes: text("notes"),
    status: verificationStatusEnum("status").notNull().default("pending"),
    verifiedBy: uuid("verified_by").references(() => profiles.id, {
      onDelete: "set null",
    }),
    verifierName: text("verifier_name"),
    verifierComment: text("verifier_comment"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_lab_reports_lat_lng").on(table.latitude, table.longitude),
    index("idx_lab_reports_status_sampled").on(table.status, table.sampledAt),
  ]
);

export const areaReports = pgTable("area_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  createdBy: uuid("created_by").references(() => profiles.id, {
    onDelete: "set null",
  }),
  queryMode: text("query_mode").notNull(),
  queryParams: jsonb("query_params").$type<Record<string, unknown>>().notNull(),
  summary: jsonb("summary").$type<Record<string, unknown>>().notNull(),
  pollutionIndex: numeric("pollution_index", {
    precision: 5,
    scale: 2,
  }).notNull(),
  riskCategory: text("risk_category").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const uploadedBlobs = pgTable("uploaded_blobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  bucket: text("bucket").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  dataBase64: text("data_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Profile = typeof profiles.$inferSelect;
export type ImageUpload = typeof imageUploads.$inferSelect;
export type DetectionRow = typeof detections.$inferSelect;
export type LabReport = typeof labReports.$inferSelect;
export type AreaReportRow = typeof areaReports.$inferSelect;
