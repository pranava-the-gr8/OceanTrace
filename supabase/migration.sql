-- ============================================================================
-- OceanTrace: Marine Plastics & Microplastics Detection System
-- Complete Supabase PostgreSQL + PostGIS Migration
-- Paste directly into the Supabase SQL Editor and click "Run".
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Custom Enum Types
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('user', 'lab_verifier', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.water_body_type AS ENUM ('ocean', 'beach', 'river', 'estuary');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.sample_medium AS ENUM ('water', 'sediment', 'biota');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM ('pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.detection_provider AS ENUM ('roboflow', 'mock');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Tables

-- 3.1 Profiles (linked to Supabase auth.users when running on Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'OceanTrace Contributor',
  role public.user_role NOT NULL DEFAULT 'user',
  organization TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 Image Uploads (with PostGIS Geography Point)
CREATE TABLE IF NOT EXISTS public.image_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  uploader_name TEXT NOT NULL DEFAULT 'Anonymous Researcher',
  image_url TEXT NOT NULL,
  storage_path TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  location GEOGRAPHY(Point, 4326),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  water_body public.water_body_type NOT NULL DEFAULT 'beach',
  notes TEXT,
  detected_count INTEGER NOT NULL DEFAULT 0 CHECK (detected_count >= 0),
  class_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  debris_density_score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (debris_density_score >= 0 AND debris_density_score <= 100),
  provider public.detection_provider NOT NULL DEFAULT 'mock',
  model_name TEXT NOT NULL DEFAULT 'mock-marine-debris-v1',
  image_width INTEGER NOT NULL DEFAULT 1200,
  image_height INTEGER NOT NULL DEFAULT 800,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 Detections (individual bounding boxes per image)
CREATE TABLE IF NOT EXISTS public.detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_id UUID NOT NULL REFERENCES public.image_uploads(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  confidence NUMERIC(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  bbox_x NUMERIC(6,4) NOT NULL CHECK (bbox_x >= 0 AND bbox_x <= 1),
  bbox_y NUMERIC(6,4) NOT NULL CHECK (bbox_y >= 0 AND bbox_y <= 1),
  bbox_width NUMERIC(6,4) NOT NULL CHECK (bbox_width >= 0 AND bbox_width <= 1),
  bbox_height NUMERIC(6,4) NOT NULL CHECK (bbox_height >= 0 AND bbox_height <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.4 Lab Reports (microplastic analytical measurements + verification state)
CREATE TABLE IF NOT EXISTS public.lab_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  uploader_name TEXT NOT NULL DEFAULT 'Marine Lab Analyst',
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  storage_path TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  location GEOGRAPHY(Point, 4326),
  sampled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  lab_name TEXT NOT NULL,
  sample_id TEXT NOT NULL,
  medium public.sample_medium NOT NULL DEFAULT 'water',
  concentration NUMERIC(12,3) NOT NULL CHECK (concentration >= 0),
  concentration_unit TEXT NOT NULL DEFAULT 'particles/L' CHECK (concentration_unit IN ('particles/L', 'particles/kg')),
  polymers TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  size_range TEXT NOT NULL,
  method TEXT NOT NULL,
  notes TEXT,
  status public.verification_status NOT NULL DEFAULT 'pending',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verifier_name TEXT,
  verifier_comment TEXT,
  verified_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.5 Area Reports (optional report snapshot/cache log)
CREATE TABLE IF NOT EXISTS public.area_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  query_mode TEXT NOT NULL CHECK (query_mode IN ('radius', 'bbox')),
  query_params JSONB NOT NULL,
  summary JSONB NOT NULL,
  pollution_index NUMERIC(5,2) NOT NULL,
  risk_category TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.6 Fallback binary blob table (used when running without external object storage)
CREATE TABLE IF NOT EXISTS public.uploaded_blobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Spatial Trigger & GIST Indexes
CREATE OR REPLACE FUNCTION public.sync_geography_point()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_image_uploads_geo ON public.image_uploads;
CREATE TRIGGER trg_image_uploads_geo
  BEFORE INSERT OR UPDATE OF latitude, longitude ON public.image_uploads
  FOR EACH ROW EXECUTE FUNCTION public.sync_geography_point();

DROP TRIGGER IF EXISTS trg_lab_reports_geo ON public.lab_reports;
CREATE TRIGGER trg_lab_reports_geo
  BEFORE INSERT OR UPDATE OF latitude, longitude ON public.lab_reports
  FOR EACH ROW EXECUTE FUNCTION public.sync_geography_point();

CREATE INDEX IF NOT EXISTS idx_image_uploads_location_gist ON public.image_uploads USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_lab_reports_location_gist ON public.lab_reports USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_image_uploads_captured_at ON public.image_uploads (captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_detections_image_id ON public.detections (image_id);
CREATE INDEX IF NOT EXISTS idx_lab_reports_status_sampled ON public.lab_reports (status, sampled_at DESC);

-- 5. Auto-Create Profile Trigger on Supabase Auth Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, NEW.id::text || '@oceantrace.local'),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, 'user'), '@', 1)),
    'user'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

-- 6. Row Level Security (RLS) Helper & Policies
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid()),
    'user'::public.user_role
  );
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.area_reports ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Public profiles are readable" ON public.profiles;
CREATE POLICY "Public profiles are readable"
  ON public.profiles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can update own profile name and org" ON public.profiles;
CREATE POLICY "Users can update own profile name and org"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.current_user_role() = 'admin');

-- Image uploads policies
DROP POLICY IF EXISTS "Public images readable by everyone" ON public.image_uploads;
CREATE POLICY "Public images readable by everyone"
  ON public.image_uploads FOR SELECT
  USING (is_public = true OR auth.uid() = user_id OR public.current_user_role() IN ('lab_verifier', 'admin'));

DROP POLICY IF EXISTS "Authenticated users can insert images" ON public.image_uploads;
CREATE POLICY "Authenticated users can insert images"
  ON public.image_uploads FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Owners and admins can update images" ON public.image_uploads;
CREATE POLICY "Owners and admins can update images"
  ON public.image_uploads FOR UPDATE
  USING (auth.uid() = user_id OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Owners and admins can delete images" ON public.image_uploads;
CREATE POLICY "Owners and admins can delete images"
  ON public.image_uploads FOR DELETE
  USING (auth.uid() = user_id OR public.current_user_role() = 'admin');

-- Detections policies
DROP POLICY IF EXISTS "Detections readable for accessible images" ON public.detections;
CREATE POLICY "Detections readable for accessible images"
  ON public.detections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.image_uploads i
      WHERE i.id = detections.image_id
        AND (i.is_public = true OR i.user_id = auth.uid() OR public.current_user_role() IN ('lab_verifier', 'admin'))
    )
  );

DROP POLICY IF EXISTS "Owners and admins can insert detections" ON public.detections;
CREATE POLICY "Owners and admins can insert detections"
  ON public.detections FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.image_uploads i
      WHERE i.id = detections.image_id
        AND (i.user_id = auth.uid() OR public.current_user_role() = 'admin')
    )
  );

-- Lab reports policies
DROP POLICY IF EXISTS "Verified lab reports are publicly readable" ON public.lab_reports;
CREATE POLICY "Verified lab reports are publicly readable"
  ON public.lab_reports FOR SELECT
  USING (
    status = 'verified'
    OR auth.uid() = user_id
    OR public.current_user_role() IN ('lab_verifier', 'admin')
  );

DROP POLICY IF EXISTS "Authenticated users can submit lab reports" ON public.lab_reports;
CREATE POLICY "Authenticated users can submit lab reports"
  ON public.lab_reports FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "Owners can edit pending reports and verifiers can verify" ON public.lab_reports;
CREATE POLICY "Owners can edit pending reports and verifiers can verify"
  ON public.lab_reports FOR UPDATE
  USING (
    (auth.uid() = user_id AND status = 'pending')
    OR public.current_user_role() IN ('lab_verifier', 'admin')
  );

DROP POLICY IF EXISTS "Owners and admins can delete lab reports" ON public.lab_reports;
CREATE POLICY "Owners and admins can delete lab reports"
  ON public.lab_reports FOR DELETE
  USING (auth.uid() = user_id OR public.current_user_role() = 'admin');

-- Area reports policies
DROP POLICY IF EXISTS "Area reports readable by everyone" ON public.area_reports;
CREATE POLICY "Area reports readable by everyone"
  ON public.area_reports FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Anyone can log generated area reports" ON public.area_reports;
CREATE POLICY "Anyone can log generated area reports"
  ON public.area_reports FOR INSERT
  WITH CHECK (true);

-- 7. Supabase Storage Buckets & Policies
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('images', 'images', true, 10485760, ARRAY['image/jpeg', 'image/png']),
      ('lab-reports', 'lab-reports', true, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'text/csv', 'application/vnd.ms-excel'])
    ON CONFLICT (id) DO UPDATE
      SET public = EXCLUDED.public,
          file_size_limit = EXCLUDED.file_size_limit,
          allowed_mime_types = EXCLUDED.allowed_mime_types;

    DROP POLICY IF EXISTS "Public read access on images bucket" ON storage.objects;
    CREATE POLICY "Public read access on images bucket"
      ON storage.objects FOR SELECT
      USING (bucket_id IN ('images', 'lab-reports'));

    DROP POLICY IF EXISTS "Authenticated users upload to images bucket" ON storage.objects;
    CREATE POLICY "Authenticated users upload to images bucket"
      ON storage.objects FOR INSERT
      WITH CHECK (bucket_id IN ('images', 'lab-reports') AND auth.role() = 'authenticated');

    DROP POLICY IF EXISTS "Owners and admins delete storage objects" ON storage.objects;
    CREATE POLICY "Owners and admins delete storage objects"
      ON storage.objects FOR DELETE
      USING (bucket_id IN ('images', 'lab-reports') AND (auth.uid() = owner OR public.current_user_role() = 'admin'));
  END IF;
END $$;

-- 8. PostGIS RPC Functions for Combined Area Pollution Reports

-- 8.1 Radius-based PostGIS aggregation
CREATE OR REPLACE FUNCTION public.area_report(
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  radius_km DOUBLE PRECISION,
  start_date TIMESTAMPTZ DEFAULT NULL,
  end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  target_point GEOGRAPHY := ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography;
  img_count INTEGER := 0;
  total_debris INTEGER := 0;
  avg_density NUMERIC := 0;
  lab_count INTEGER := 0;
  mp_mean NUMERIC := 0;
  mp_median NUMERIC := 0;
  mp_max NUMERIC := 0;
  mp_eq_mean NUMERIC := 0;
  macro_norm NUMERIC := 0;
  micro_norm NUMERIC := 0;
  combined_idx NUMERIC := 0;
  risk_cat TEXT := 'Low';
  polymers_json JSONB := '[]'::jsonb;
  monthly_json JSONB := '[]'::jsonb;
BEGIN
  SELECT
    COUNT(*)::int,
    COALESCE(SUM(detected_count), 0)::int,
    COALESCE(AVG(debris_density_score), 0)
  INTO img_count, total_debris, avg_density
  FROM public.image_uploads
  WHERE is_public = true
    AND ST_DWithin(location, target_point, radius_km * 1000.0)
    AND (start_date IS NULL OR captured_at >= start_date)
    AND (end_date IS NULL OR captured_at <= end_date);

  SELECT
    COUNT(*)::int,
    COALESCE(AVG(concentration), 0),
    COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY concentration), 0),
    COALESCE(MAX(concentration), 0),
    COALESCE(AVG(CASE WHEN concentration_unit = 'particles/kg' THEN concentration * 0.1 ELSE concentration END), 0)
  INTO lab_count, mp_mean, mp_median, mp_max, mp_eq_mean
  FROM public.lab_reports
  WHERE status = 'verified'
    AND ST_DWithin(location, target_point, radius_km * 1000.0)
    AND (start_date IS NULL OR sampled_at >= start_date)
    AND (end_date IS NULL OR sampled_at <= end_date);

  macro_norm := LEAST(100, GREATEST(0, avg_density));
  micro_norm := CASE
    WHEN mp_eq_mean <= 0 THEN 0
    ELSE LEAST(100, (LN(1 + mp_eq_mean) / LN(1 + 50.0)) * 100.0)
  END;

  combined_idx := ROUND((0.5 * macro_norm + 0.5 * micro_norm)::numeric, 2);

  risk_cat := CASE
    WHEN combined_idx >= 75 THEN 'Critical'
    WHEN combined_idx >= 50 THEN 'High'
    WHEN combined_idx >= 25 THEN 'Moderate'
    ELSE 'Low'
  END;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('polymer', p, 'count', c)), '[]'::jsonb)
  INTO polymers_json
  FROM (
    SELECT unnest(polymers) AS p, COUNT(*)::int AS c
    FROM public.lab_reports
    WHERE status = 'verified'
      AND ST_DWithin(location, target_point, radius_km * 1000.0)
      AND (start_date IS NULL OR sampled_at >= start_date)
      AND (end_date IS NULL OR sampled_at <= end_date)
    GROUP BY 1
    ORDER BY 2 DESC
  ) sub;

  WITH img_m AS (
    SELECT to_char(date_trunc('month', captured_at), 'YYYY-MM') AS ym,
           AVG(debris_density_score) AS avg_d,
           COUNT(*)::int AS ic
    FROM public.image_uploads
    WHERE is_public = true
      AND ST_DWithin(location, target_point, radius_km * 1000.0)
      AND (start_date IS NULL OR captured_at >= start_date)
      AND (end_date IS NULL OR captured_at <= end_date)
    GROUP BY 1
  ),
  lab_m AS (
    SELECT to_char(date_trunc('month', sampled_at), 'YYYY-MM') AS ym,
           AVG(concentration) AS avg_c,
           COUNT(*)::int AS lc
    FROM public.lab_reports
    WHERE status = 'verified'
      AND ST_DWithin(location, target_point, radius_km * 1000.0)
      AND (start_date IS NULL OR sampled_at >= start_date)
      AND (end_date IS NULL OR sampled_at <= end_date)
    GROUP BY 1
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'month', COALESCE(img_m.ym, lab_m.ym),
    'avgDebrisDensity', ROUND(COALESCE(img_m.avg_d, 0)::numeric, 2),
    'meanMicroplastics', ROUND(COALESCE(lab_m.avg_c, 0)::numeric, 2),
    'imageCount', COALESCE(img_m.ic, 0),
    'labCount', COALESCE(lab_m.lc, 0)
  ) ORDER BY COALESCE(img_m.ym, lab_m.ym)), '[]'::jsonb)
  INTO monthly_json
  FROM img_m FULL OUTER JOIN lab_m ON img_m.ym = lab_m.ym;

  RETURN jsonb_build_object(
    'imageCount', img_count,
    'totalDetectedItems', total_debris,
    'avgDebrisDensity', ROUND(avg_density::numeric, 2),
    'labSampleCount', lab_count,
    'microplasticMean', ROUND(mp_mean::numeric, 2),
    'microplasticMedian', ROUND(mp_median::numeric, 2),
    'microplasticMax', ROUND(mp_max::numeric, 2),
    'macroNormalized', ROUND(macro_norm::numeric, 2),
    'microNormalized', ROUND(micro_norm::numeric, 2),
    'pollutionIndex', combined_idx,
    'riskCategory', risk_cat,
    'polymers', polymers_json,
    'monthlyTrend', monthly_json
  );
END;
$$;

-- 8.2 Bounding-box PostGIS aggregation
CREATE OR REPLACE FUNCTION public.area_report_bbox(
  min_lat DOUBLE PRECISION,
  min_lng DOUBLE PRECISION,
  max_lat DOUBLE PRECISION,
  max_lng DOUBLE PRECISION,
  start_date TIMESTAMPTZ DEFAULT NULL,
  end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  bbox_geom GEOMETRY := ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326);
  img_count INTEGER := 0;
  total_debris INTEGER := 0;
  avg_density NUMERIC := 0;
  lab_count INTEGER := 0;
  mp_mean NUMERIC := 0;
  mp_median NUMERIC := 0;
  mp_max NUMERIC := 0;
  mp_eq_mean NUMERIC := 0;
  macro_norm NUMERIC := 0;
  micro_norm NUMERIC := 0;
  combined_idx NUMERIC := 0;
  risk_cat TEXT := 'Low';
  polymers_json JSONB := '[]'::jsonb;
BEGIN
  SELECT
    COUNT(*)::int,
    COALESCE(SUM(detected_count), 0)::int,
    COALESCE(AVG(debris_density_score), 0)
  INTO img_count, total_debris, avg_density
  FROM public.image_uploads
  WHERE is_public = true
    AND ST_Intersects(location::geometry, bbox_geom)
    AND (start_date IS NULL OR captured_at >= start_date)
    AND (end_date IS NULL OR captured_at <= end_date);

  SELECT
    COUNT(*)::int,
    COALESCE(AVG(concentration), 0),
    COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY concentration), 0),
    COALESCE(MAX(concentration), 0),
    COALESCE(AVG(CASE WHEN concentration_unit = 'particles/kg' THEN concentration * 0.1 ELSE concentration END), 0)
  INTO lab_count, mp_mean, mp_median, mp_max, mp_eq_mean
  FROM public.lab_reports
  WHERE status = 'verified'
    AND ST_Intersects(location::geometry, bbox_geom)
    AND (start_date IS NULL OR sampled_at >= start_date)
    AND (end_date IS NULL OR sampled_at <= end_date);

  macro_norm := LEAST(100, GREATEST(0, avg_density));
  micro_norm := CASE
    WHEN mp_eq_mean <= 0 THEN 0
    ELSE LEAST(100, (LN(1 + mp_eq_mean) / LN(1 + 50.0)) * 100.0)
  END;
  combined_idx := ROUND((0.5 * macro_norm + 0.5 * micro_norm)::numeric, 2);

  risk_cat := CASE
    WHEN combined_idx >= 75 THEN 'Critical'
    WHEN combined_idx >= 50 THEN 'High'
    WHEN combined_idx >= 25 THEN 'Moderate'
    ELSE 'Low'
  END;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('polymer', p, 'count', c)), '[]'::jsonb)
  INTO polymers_json
  FROM (
    SELECT unnest(polymers) AS p, COUNT(*)::int AS c
    FROM public.lab_reports
    WHERE status = 'verified'
      AND ST_Intersects(location::geometry, bbox_geom)
      AND (start_date IS NULL OR sampled_at >= start_date)
      AND (end_date IS NULL OR sampled_at <= end_date)
    GROUP BY 1
    ORDER BY 2 DESC
  ) sub;

  RETURN jsonb_build_object(
    'imageCount', img_count,
    'totalDetectedItems', total_debris,
    'avgDebrisDensity', ROUND(avg_density::numeric, 2),
    'labSampleCount', lab_count,
    'microplasticMean', ROUND(mp_mean::numeric, 2),
    'microplasticMedian', ROUND(mp_median::numeric, 2),
    'microplasticMax', ROUND(mp_max::numeric, 2),
    'macroNormalized', ROUND(macro_norm::numeric, 2),
    'microNormalized', ROUND(micro_norm::numeric, 2),
    'pollutionIndex', combined_idx,
    'riskCategory', risk_cat,
    'polymers', polymers_json
  );
END;
$$;

-- ============================================================================
-- 9. Optional Coastal Seed Data (18 global sample points marked is_demo = true)
-- To delete all demo data with one query:
--   DELETE FROM public.image_uploads WHERE is_demo = true;
--   DELETE FROM public.lab_reports WHERE is_demo = true;
-- ============================================================================

INSERT INTO public.image_uploads (
  id, uploader_name, image_url, latitude, longitude, captured_at, water_body,
  notes, detected_count, class_summary, debris_density_score, provider, model_name, is_public, is_demo
)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Monterey Bay Field Team', '/demo/beach-bottles.jpg', 36.6182, -121.9015, NOW() - INTERVAL '42 days', 'beach', '[DEMO] Wrack line survey near Monterey Harbor after winter swell.', 4, '{"bottle":2,"cap":1,"fragment":1}', 48.50, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111102', 'Pacific Kelp Watch', '/demo/ocean-net.jpg', 36.6320, -121.8840, NOW() - INTERVAL '18 days', 'ocean', '[DEMO] Drifting ghost net and LDPE film spotted 1.4 km offshore Monterey.', 3, '{"net":1,"bag":1,"fragment":1}', 64.20, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111103', 'MedSeaWatch Barcelona', '/demo/beach-bottles.jpg', 41.3851, 2.1970, NOW() - INTERVAL '65 days', 'beach', '[DEMO] Post-storm shoreline transect at Barceloneta.', 5, '{"bottle":2,"wrapper":1,"cap":1,"fragment":1}', 58.00, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111104', 'Balearic Drift Survey', '/demo/ocean-net.jpg', 41.3690, 2.2150, NOW() - INTERVAL '22 days', 'ocean', '[DEMO] Surface slick accumulation zone off Catalan coast.', 4, '{"bag":2,"net":1,"bottle":1}', 71.40, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111105', 'Tokyo Bay Citizen Science', '/demo/estuary-debris.jpg', 35.6215, 139.7960, NOW() - INTERVAL '51 days', 'estuary', '[DEMO] Tidal river mouth debris accumulation at Arakawa outflow.', 6, '{"bottle":2,"foam":2,"fragment":2}', 76.80, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111106', 'Chiba Shoreline Group', '/demo/rocky-shore.jpg', 35.5980, 140.0820, NOW() - INTERVAL '14 days', 'beach', '[DEMO] Weathered fragments trapped in intertidal riprap.', 4, '{"fragment":3,"cap":1}', 44.10, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111107', 'Mumbai Coastal Collective', '/demo/estuary-debris.jpg', 19.0760, 72.8258, NOW() - INTERVAL '33 days', 'estuary', '[DEMO] High-tide creek outlet macro-plastic quadrat survey.', 7, '{"bottle":3,"bag":2,"foam":1,"fragment":1}', 86.50, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111108', 'North Sea Coastwatch NL', '/demo/rocky-shore.jpg', 52.1066, 4.2756, NOW() - INTERVAL '27 days', 'beach', '[DEMO] Scheveningen breakwater plastic pellet and fragment check.', 3, '{"fragment":2,"cap":1}', 32.00, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111109', 'Coral Sea Reef Guardians', '/demo/ocean-net.jpg', -16.9186, 145.7781, NOW() - INTERVAL '11 days', 'ocean', '[DEMO] Cairns outer reef channel patrol; low background density.', 2, '{"bottle":1,"fragment":1}', 21.50, 'mock', 'mock-marine-debris-v1', true, true),
  ('11111111-1111-4111-8111-111111111110', 'Guanabara Bay Monitor', '/demo/estuary-debris.jpg', -22.8858, -43.1552, NOW() - INTERVAL '9 days', 'estuary', '[DEMO] Mangrove fringe survey inside Guanabara Bay.', 6, '{"bottle":2,"bag":2,"foam":1,"fragment":1}', 79.30, 'mock', 'mock-marine-debris-v1', true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.detections (image_id, label, confidence, bbox_x, bbox_y, bbox_width, bbox_height)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'bottle', 0.94, 0.18, 0.28, 0.26, 0.34),
  ('11111111-1111-4111-8111-111111111101', 'bottle', 0.89, 0.54, 0.36, 0.24, 0.30),
  ('11111111-1111-4111-8111-111111111101', 'cap', 0.84, 0.44, 0.64, 0.09, 0.09),
  ('11111111-1111-4111-8111-111111111102', 'net', 0.95, 0.16, 0.22, 0.42, 0.44),
  ('11111111-1111-4111-8111-111111111102', 'bag', 0.88, 0.62, 0.30, 0.22, 0.26),
  ('11111111-1111-4111-8111-111111111103', 'bottle', 0.92, 0.20, 0.30, 0.25, 0.32),
  ('11111111-1111-4111-8111-111111111104', 'net', 0.91, 0.19, 0.24, 0.40, 0.42),
  ('11111111-1111-4111-8111-111111111105', 'bottle', 0.90, 0.24, 0.35, 0.22, 0.28),
  ('11111111-1111-4111-8111-111111111105', 'foam', 0.86, 0.58, 0.42, 0.18, 0.20),
  ('11111111-1111-4111-8111-111111111107', 'bottle', 0.93, 0.22, 0.32, 0.24, 0.30),
  ('11111111-1111-4111-8111-111111111107', 'bag', 0.87, 0.55, 0.38, 0.23, 0.27);

INSERT INTO public.lab_reports (
  id, uploader_name, file_url, file_name, file_mime_type, latitude, longitude, sampled_at,
  lab_name, sample_id, medium, concentration, concentration_unit, polymers, size_range, method,
  notes, status, verifier_name, verifier_comment, verified_at, is_demo
)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Dr. Elena Vance', '/api/demo-report?id=MB-2026-01', 'MBARI-Surface-Manta-01.csv', 'text/csv', 36.6210, -121.8950, NOW() - INTERVAL '38 days', 'Monterey Marine Analytical Lab', 'MB-2026-014', 'water', 14.800, 'particles/L', ARRAY['PE','PP','PET'], '100 um - 5 mm', 'FTIR', '[DEMO] Manta trawl 333 um mesh surface tow; blank-corrected.', 'verified', 'Dr. Marcus Chen', 'Blank controls and FTIR spectral library match >88% confirmed.', NOW() - INTERVAL '35 days', true),
  ('22222222-2222-4222-8222-222222222202', 'Dr. Elena Vance', '/api/demo-report?id=MB-2026-02', 'MBARI-Sediment-Core-02.csv', 'text/csv', 36.6095, -121.8890, NOW() - INTERVAL '12 days', 'Monterey Marine Analytical Lab', 'MB-2026-029', 'sediment', 185.000, 'particles/kg', ARRAY['PP','PS','PE'], '20 um - 1 mm', 'Raman', '[DEMO] Intertidal sediment core 0-5 cm, ZnCl2 density separation.', 'verified', 'Dr. Marcus Chen', 'Density separation recovery rate 94%; Raman spectra verified.', NOW() - INTERVAL '10 days', true),
  ('22222222-2222-4222-8222-222222222203', 'Institut Ciencies del Mar', '/api/demo-report?id=BCN-2026-07', 'ICM-Barcelona-Nearshore.csv', 'text/csv', 41.3795, 2.2040, NOW() - INTERVAL '25 days', 'ICM-CSIC Marine Spectroscopy Unit', 'BCN-MP-107', 'water', 28.400, 'particles/L', ARRAY['PE','PP','PS','PET'], '50 um - 5 mm', 'FTIR', '[DEMO] Nearshore surface water grab + stainless cascade filtration.', 'verified', 'Dr. Marcus Chen', 'QA/QC cleanroom protocol verified.', NOW() - INTERVAL '21 days', true),
  ('22222222-2222-4222-8222-222222222204', 'Tokyo Bay Env Lab', '/api/demo-report?id=TKY-2026-11', 'TokyoBay-Estuary-MP.csv', 'text/csv', 35.6150, 139.8080, NOW() - INTERVAL '29 days', 'Kanto Coastal Chemistry Institute', 'TKY-EST-044', 'water', 41.200, 'particles/L', ARRAY['PE','PP','PS','PVC'], '20 um - 5 mm', 'Raman', '[DEMO] Estuarine mixing zone water column composite.', 'verified', 'Dr. Marcus Chen', 'Verified micro-Raman counts and procedural blank subtraction.', NOW() - INTERVAL '26 days', true),
  ('22222222-2222-4222-8222-222222222205', 'National Inst Oceanography Lab', '/api/demo-report?id=BOM-2026-04', 'Mumbai-Creek-Sediment.csv', 'text/csv', 19.0810, 72.8310, NOW() - INTERVAL '20 days', 'West Coast Marine Environmental Lab', 'MUM-SED-088', 'sediment', 620.000, 'particles/kg', ARRAY['PE','PET','PP','PVC'], '20 um - 5 mm', 'FTIR', '[DEMO] Estuarine creek sediment dry-weight microplastic quantification.', 'verified', 'Dr. Marcus Chen', 'ATR-FTIR polymer assignments verified.', NOW() - INTERVAL '17 days', true),
  ('22222222-2222-4222-8222-222222222206', 'Deltares Coastal Survey', '/api/demo-report?id=NLD-2026-03', 'NorthSea-Biota-Mytilus.csv', 'text/csv', 52.1110, 4.2690, NOW() - INTERVAL '24 days', 'North Sea Ecological Reference Lab', 'NS-BIO-019', 'biota', 92.500, 'particles/kg', ARRAY['PET','PP','other'], '10 um - 500 um', 'Py-GC/MS', '[DEMO] Mytilus edulis soft tissue KOH digestion analysis.', 'verified', 'Dr. Marcus Chen', 'Verified mussel tissue digestion recovery controls.', NOW() - INTERVAL '20 days', true),
  ('22222222-2222-4222-8222-222222222207', 'Tropical Marine Lab', '/api/demo-report?id=CNS-2026-02', 'CoralSea-Surface-Tow.csv', 'text/csv', -16.9120, 145.7850, NOW() - INTERVAL '8 days', 'Queensland Reef Analytical Facility', 'GBR-2026-005', 'water', 3.400, 'particles/L', ARRAY['PE','PP'], '100 um - 5 mm', 'FTIR', '[DEMO] Outer lagoon surface water tow; oligotrophic baseline.', 'verified', 'Dr. Marcus Chen', 'Clean low-density baseline verified.', NOW() - INTERVAL '6 days', true),
  ('22222222-2222-4222-8222-222222222208', 'Guanabara Marine Lab', '/api/demo-report?id=RIO-2026-09', 'Guanabara-Pending-Sample.csv', 'text/csv', -22.8810, -43.1490, NOW() - INTERVAL '3 days', 'South Atlantic Coastal Lab', 'RIO-MP-312', 'water', 36.900, 'particles/L', ARRAY['PE','PS','PET'], '50 um - 2 mm', 'FTIR', '[DEMO] Newly uploaded water sample awaiting lab verifier review.', 'pending', NULL, NULL, NULL, true)
ON CONFLICT (id) DO NOTHING;
