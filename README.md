# OceanTrace: Marine Plastics & Microplastics Detection System

**OceanTrace** is a full-stack marine pollution telemetry and reporting platform built with **Next.js (App Router) + TypeScript + Tailwind CSS**, **Supabase (PostgreSQL + PostGIS, Supabase Auth, Supabase Storage)**, **Drizzle ORM**, **Leaflet + OpenStreetMap**, **Recharts**, **Roboflow / Deterministic Mock Computer Vision**, and **pdf-lib**.

---

## Features Overview

- **Macro-Plastic Image Detection (`/upload-image`, `/gallery`, `/images/[id]`)**
  - Upload coastal, beach, river, estuary, or offshore photographs (JPG/PNG, max 10 MB).
  - Automatic **EXIF GPS** extraction (`exifr`) + Browser Geolocation API + interactive Leaflet Click-on-Map coordinate picker.
  - Pluggable server-side `lib/detection.ts` interface:
    - **Roboflow Hosted Object Detection** when `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL`, and `ROBOFLOW_VERSION` are set.
    - **Deterministic Mock Provider** automatically engaged when no key is set, displaying a prominent **"Simulated detection"** badge across all views.
  - Interactive bounding-box overlay viewer and ecological Debris Density Score (`0–100`).
- **Spectroscopy Microplastic Lab Reports (`/upload-lab-report`, `/labs`, `/labs/[id]`)**
  - Upload PDF, CSV, JPG, or PNG analytical reports (max 15 MB) with structured polymer (`PE`, `PP`, `PS`, `PET`, `PVC`, `other`), size range, concentration (`particles/L` or `particles/kg`), and spectroscopy method (`FTIR`, `Raman`, `Py-GC/MS`) metadata.
  - **Verification Gate**: Submissions start as `pending`; only reports marked `verified` by a `lab_verifier` or `admin` are listed publicly and counted in regional Pollution Indices.
- **Combined Area Pollution Report (`/report`)**
  - Select an area via preset radius (`1`, `5`, `10`, `25 km`) around any point or draw a custom bounding-box rectangle directly on the map.
  - Computes macro-debris totals, mean density, verified microplastic mean/median/max, polymer breakdown, monthly trends, Risk Category (`Low` / `Moderate` / `High` / `Critical`), and a transparent **Combined Pollution Index (`0–100`)**.
  - Server-side **PDF Report download** (`pdf-lib`) and **Raw CSV export**.
- **Global Live Map, Dashboard & Admin Console (`/`, `/map`, `/dashboard`, `/admin`)**
  - Leaflet + OpenStreetMap global viewer with density-colored image pins, teal diamond lab pins, zoom-aware marker clustering, and a live canvas heatmap toggle.

---

## Step-by-Step Setup Guide

### 1. Create a Supabase Project
1. Sign in at [https://supabase.com/dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Choose an organization, set a strong database password, and select a region close to your users.
3. Once provisioned, open **Project Settings → Database** and copy your PostgreSQL **Connection String (URI)**.
4. Open **Project Settings → API** and copy:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public` key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role secret` key (`SUPABASE_SERVICE_ROLE_KEY` — server-only, never expose to the client)

### 2. Run the SQL Migration (`supabase/migration.sql`)
1. In the Supabase Dashboard, open **SQL Editor → New Query**.
2. Paste the entire contents of [`supabase/migration.sql`](./supabase/migration.sql) and click **Run**.
3. This single idempotent script sets up:
   - `postgis` and `pgcrypto` extensions
   - Enums (`user_role`, `water_body_type`, `sample_medium`, `verification_status`, `detection_provider`)
   - Tables (`profiles`, `image_uploads`, `detections`, `lab_reports`, `area_reports`, `uploaded_blobs`)
   - `GEOGRAPHY(Point, 4326)` columns, sync triggers, and `GIST` spatial indexes
   - `auth.users` signup trigger (`public.handle_new_user()`)
   - Row Level Security (RLS) policies on all tables
   - Storage buckets `images` (10 MB) and `lab-reports` (15 MB) + storage RLS policies
   - PostGIS RPC functions `public.area_report(...)` and `public.area_report_bbox(...)`
   - Coastal seed observations (`is_demo = true`)

To remove all seeded demo records at any time with one query:
```sql
DELETE FROM public.image_uploads WHERE is_demo = true;
DELETE FROM public.lab_reports WHERE is_demo = true;
```

### 3. Enable Google OAuth in Supabase
1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth 2.0 Client ID** (Web application).
2. Add your Supabase callback URL (`https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`) to **Authorized redirect URIs**.
3. In Supabase Dashboard → **Authentication → Providers → Google**, toggle **Enable Sign in with Google** and paste your Google Client ID and Client Secret.
4. Under **Authentication → URL Configuration**, add:
   - `http://localhost:3000/api/auth/callback`
   - `https://your-production-domain.vercel.app/api/auth/callback`

### 4. Configure Environment Variables
Copy `.env.example` to `.env` (or `.env.local`) and fill in your credentials:
```bash
cp .env.example .env
```
See `.env.example` for comments explaining every variable (`DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL`, `ROBOFLOW_VERSION`).

### 5. Run Locally
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

> **Local Demo Accounts (Pre-seeded when running against local PostgreSQL):**
> - **Admin**: `admin@oceantrace.org` / `OceanTrace123!`
> - **Lab Verifier**: `verifier@oceantrace.org` / `OceanTrace123!`
> - **Citizen Scientist**: `researcher@oceantrace.org` / `OceanTrace123!`

### 6. Promote Your First Admin User (Exact SQL)
After signing up with your email address on the deployed app, run this exact SQL in the Supabase SQL Editor (replacing the email with yours):

```sql
UPDATE public.profiles
SET role = 'admin',
    updated_at = NOW()
WHERE email = 'your-email@domain.com';
```

To grant a laboratory colleague `lab_verifier` privileges either use the `/admin` UI or run:
```sql
UPDATE public.profiles
SET role = 'lab_verifier',
    updated_at = NOW()
WHERE email = 'colleague@lab.org';
```

### 7. Deploy to Vercel
1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repository at [https://vercel.com/new](https://vercel.com/new).
3. Add all environment variables from `.env.example` in **Vercel Project Settings → Environment Variables**.
4. Click **Deploy** (`vercel.json` automatically configures serverless function timeouts for detection and PDF generation).

---

## Final Verification Checklist

- [ ] **1. Browse Public Telemetry**: Visit `/`, `/map`, `/gallery`, `/labs`, and `/about` logged out; toggle Marker Clustering and the Heatmap Layer on the map.
- [ ] **2. Sign Up or Sign In**: Register at `/signup` or log in at `/login` (test `user`, `lab_verifier`, and `admin` roles).
- [ ] **3. Upload a Marine Image (`/upload-image`)**: Upload a JPG/PNG (< 10 MB), test `"Use my current location"` or click-on-map coordinate selection, submit, and confirm bounding boxes are drawn over the image along with the **"Simulated detection"** badge (when `ROBOFLOW_API_KEY` is unset).
- [ ] **4. Submit a Microplastics Lab Report (`/upload-lab-report`)**: Attach a PDF/CSV/JPG/PNG (< 15 MB), fill polymer types, concentration, and spectroscopy method, submit, and confirm it appears in `/dashboard` as `Pending Review` (and does not yet inflate verified stats).
- [ ] **5. Verify the Lab Report (`/admin`)**: Sign in as a `lab_verifier` or `admin`, open `/admin`, add a QA/QC review comment, click **Verify**, and confirm the report now appears on `/labs`.
- [ ] **6. Generate Combined Area Pollution Report (`/report`)**: Select a 1/5/10/25 km preset radius or draw a bounding rectangle on the map, verify the Combined Pollution Index (0–100), Risk badge, Recharts charts, and click **Download PDF Report** and **Export Raw CSV**.
