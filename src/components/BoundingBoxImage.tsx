"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export interface OverlayBox {
  id?: string;
  label: string;
  confidence: number;
  bboxX: number;
  bboxY: number;
  bboxWidth: number;
  bboxHeight: number;
}

const CLASS_COLORS: Record<string, { border: string; bg: string; tag: string }> = {
  bottle: {
    border: "border-cyan-400",
    bg: "bg-cyan-400/15",
    tag: "bg-cyan-500 text-slate-950",
  },
  bag: {
    border: "border-amber-400",
    bg: "bg-amber-400/15",
    tag: "bg-amber-400 text-slate-950",
  },
  net: {
    border: "border-rose-500",
    bg: "bg-rose-500/20",
    tag: "bg-rose-600 text-white",
  },
  foam: {
    border: "border-purple-400",
    bg: "bg-purple-400/15",
    tag: "bg-purple-500 text-white",
  },
  cap: {
    border: "border-emerald-400",
    bg: "bg-emerald-400/15",
    tag: "bg-emerald-500 text-slate-950",
  },
  fragment: {
    border: "border-orange-400",
    bg: "bg-orange-400/15",
    tag: "bg-orange-500 text-white",
  },
};

export function BoundingBoxImage({
  imageUrl,
  alt,
  boxes,
  highlightedIndex,
}: {
  imageUrl: string;
  alt: string;
  boxes: OverlayBox[];
  highlightedIndex?: number | null;
}) {
  const [showBoxes, setShowBoxes] = useState(true);

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-md dark:border-slate-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={alt}
          className="block max-h-[560px] w-full object-contain mx-auto select-none"
        />

        {showBoxes && (
          <div className="pointer-events-none absolute inset-0">
            {boxes.map((b, idx) => {
              const palette = CLASS_COLORS[b.label] ?? {
                border: "border-teal-400",
                bg: "bg-teal-400/15",
                tag: "bg-teal-500 text-slate-950",
              };
              const isHighlighted =
                highlightedIndex === undefined ||
                highlightedIndex === null ||
                highlightedIndex === idx;

              return (
                <div
                  key={b.id ?? `${b.label}-${idx}`}
                  style={{
                    left: `${b.bboxX * 100}%`,
                    top: `${b.bboxY * 100}%`,
                    width: `${b.bboxWidth * 100}%`,
                    height: `${b.bboxHeight * 100}%`,
                  }}
                  className={`absolute rounded border-2 transition-opacity ${palette.border} ${palette.bg} ${
                    isHighlighted ? "opacity-100 ring-2 ring-white/40" : "opacity-35"
                  }`}
                >
                  <span
                    className={`absolute -top-6 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-bold shadow ${palette.tag}`}
                  >
                    {b.label} {(b.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>
          {boxes.length} plastic {boxes.length === 1 ? "object" : "objects"} mapped in frame
        </span>
        <button
          type="button"
          onClick={() => setShowBoxes((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {showBoxes ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              Hide Bounding Boxes
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              Show Bounding Boxes
            </>
          )}
        </button>
      </div>
    </div>
  );
}
