import Link from "next/link";
import {
  Camera,
  FlaskConical,
  Calculator,
  Database,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export default function AboutMethodologyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <span className="inline-flex items-center rounded-full bg-teal-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-teal-800 dark:bg-teal-950 dark:text-teal-300">
          Scientific Methodology & Documentation
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          How OceanTrace Measures Marine Plastic & Microplastic Pollution
        </h1>
        <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
          OceanTrace bridges citizen-science visual macro-debris monitoring with peer-verified analytical spectroscopy to compute a transparent, auditable regional Pollution Index (0–100).
        </p>
      </div>

      {/* 1. Macro-debris Vision */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-white">
          <Camera className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2>1. Macro-Plastic Object Detection & Debris Density Score</h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Uploaded shoreline, river, estuary, and ocean surface photographs (JPG/PNG up to 10 MB) are inspected for EXIF GPS coordinates and analyzed through our server-side detection interface (<code>lib/detection.ts</code>):
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
          <li>
            <strong>Roboflow Hosted Provider:</strong> When <code>ROBOFLOW_API_KEY</code>, <code>ROBOFLOW_MODEL</code>, and <code>ROBOFLOW_VERSION</code> are configured, images are evaluated against a hosted object-detection model detecting classes such as <em>bottle</em>, <em>bag</em>, <em>net</em>, <em>foam</em>, <em>cap</em>, <em>wrapper</em>, and <em>fragment</em>.
          </li>
          <li>
            <strong>Deterministic Simulated Fallback:</strong> When no API key is configured, OceanTrace automatically activates the <code>MockDetectionProvider</code> and attaches a visible <span className="inline-flex items-center gap-1 rounded bg-indigo-100 px-1.5 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"><Sparkles className="h-3 w-3" /> Simulated detection</span> badge across every UI view.
          </li>
          <li>
            <strong>Debris Density Score (0–100):</strong> Each image receives a score combining ecological hazard-weighted item count (up to 65 pts; ghost nets weighted 1.55×, bags 1.25×, bottles 1.10×) and normalized bounding-box frame coverage (up to 35 pts).
          </li>
        </ul>
      </section>

      {/* 2. Lab Reports & Verification */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-white">
          <FlaskConical className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2>2. Microplastics Laboratory Reports & Accredited Verification</h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Because sub-5 mm microplastics cannot be reliably quantified from smartphone photographs alone, OceanTrace requires structured laboratory reports (PDF, CSV, JPG, or PNG up to 15 MB) specifying sampling medium (water, sediment, biota), concentration (<code>particles/L</code> or <code>particles/kg</code>), polymer composition (PE, PP, PS, PET, PVC, other), particle size range, and spectroscopy method (FTIR, Raman, Py-GC/MS).
        </p>
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            <strong>Strict QA/QC Gate:</strong> Every uploaded lab report enters the system as <code>pending</code>. Only reports reviewed and marked <code>verified</code> by a user with the <code>lab_verifier</code> or <code>admin</code> role are included in public lab directories and Area Pollution Index calculations.
          </span>
        </div>
      </section>

      {/* 3. Transparent Pollution Index Formula */}
      <section className="space-y-4 rounded-2xl border-2 border-teal-600/40 bg-white p-6 shadow-sm dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-white">
          <Calculator className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2>3. Combined Area Pollution Index Formula (0–100)</h2>
        </div>

        <div className="rounded-xl bg-slate-900 p-4 font-mono text-sm text-teal-300">
          Pollution Index (PI) = 0.50 × I_macro + 0.50 × I_micro
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Macro-Debris Normalization (50%)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <code>I_macro = clamp(mean(DebrisDensityScore), 0, 100)</code>
              <br />
              Directly averages the 0–100 Debris Density Scores of all public survey images located inside the selected PostGIS circle or bounding box.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Microplastics Normalization (50%)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <code>I_micro = min(100, ln(1 + C_eq) / ln(1 + 50) × 100)</code>
              <br />
              Uses logarithmic scaling against a critical coastal reference concentration <code>C_ref = 50 particles/L</code>. Sediment and biota readings in <code>particles/kg</code> are converted to aqueous equivalent using a <code>0.1×</code> partition factor.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-4">Pollution Index Range</th>
                <th className="py-2 pr-4">Risk Category</th>
                <th className="py-2">Ecological Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-2 pr-4 font-mono font-semibold">0.0 – 24.9</td>
                <td className="py-2 pr-4 font-bold text-emerald-600">Low</td>
                <td className="py-2">Baseline oligotrophic or well-maintained coastal waters</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono font-semibold">25.0 – 49.9</td>
                <td className="py-2 pr-4 font-bold text-amber-600">Moderate</td>
                <td className="py-2">Noticeable shoreline litter & elevated surface microplastics</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono font-semibold">50.0 – 74.9</td>
                <td className="py-2 pr-4 font-bold text-orange-600">High</td>
                <td className="py-2">Chronic accumulation zone; entanglement & ingestion hazard</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-mono font-semibold">75.0 – 100.0</td>
                <td className="py-2 pr-4 font-bold text-red-600">Critical</td>
                <td className="py-2">Severe hotspot requiring urgent remediation & source interception</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Spatial Queries */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-white">
          <Database className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2>4. Geospatial Indexing (PostGIS Geography)</h2>
        </div>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Coordinates are stored as WGS84 <code>GEOGRAPHY(Point, 4326)</code> columns indexed with GIST spatial indexes. Radius reports evaluate exact geodesic distance via <code>ST_DWithin</code>, while rectangular area selections evaluate <code>ST_Intersects</code> against <code>ST_MakeEnvelope</code>.
        </p>
        <div className="pt-2">
          <Link
            href="/report"
            className="inline-flex items-center rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Try the Interactive Area Pollution Report →
          </Link>
        </div>
      </section>
    </div>
  );
}
