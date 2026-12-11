"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from "recharts";
import type { MonthlyTrendPoint } from "@/lib/area-report-service";

const POLYMER_COLORS = [
  "#0d9488",
  "#0284c7",
  "#f59e0b",
  "#f97316",
  "#6366f1",
  "#ec4899",
];

export function ReportCharts({
  monthlyTrend,
  polymerBreakdown,
  macroClasses,
}: {
  monthlyTrend: MonthlyTrendPoint[];
  polymerBreakdown: Array<{ polymer: string; count: number; percentage: number }>;
  macroClasses: Array<{ label: string; count: number }>;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Monthly Time Trend */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Monthly Pollution Index & Microplastic Trend
        </h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Monthly aggregation of macro-debris density, mean microplastic concentration, and combined Pollution Index (0–100).
        </p>

        {monthlyTrend.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800">
            No monthly time-series points recorded in the selected spatial area.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 12 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="monthlyIndex"
                  name="Pollution Index (0-100)"
                  stroke="#0d9488"
                  fill="#14b8a6"
                  fillOpacity={0.22}
                  strokeWidth={2.5}
                />
                <Bar
                  yAxisId="left"
                  dataKey="avgDebrisDensity"
                  name="Macro Density Score"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                />
                <Bar
                  yAxisId="right"
                  dataKey="meanMicroplastics"
                  name="Mean Microplastics"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Polymer Type Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Verified Polymer Type Breakdown
        </h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Dominant synthetic polymers identified via FTIR, Raman, and Py-GC/MS.
        </p>

        {polymerBreakdown.length === 0 ? (
          <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800">
            No verified lab samples in this area yet.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={polymerBreakdown}
                  dataKey="count"
                  nameKey="polymer"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={3}
                  label={({ name, payload }) =>
                    `${name} (${payload?.percentage ?? 0}%)`
                  }
                >
                  {polymerBreakdown.map((entry, index) => (
                    <Cell
                      key={entry.polymer}
                      fill={POLYMER_COLORS[index % POLYMER_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Macro-Debris Object Classes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Detected Macro-Debris Classes
        </h3>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Object counts across shoreline and ocean surface survey imagery.
        </p>

        {macroClasses.length === 0 ? (
          <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800">
            No detected macro-debris items in this area yet.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={macroClasses} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.25} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={80}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Detected Items"
                  fill="#0d9488"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
