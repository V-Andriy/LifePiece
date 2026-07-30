"use client";

import { textOn } from "../mock/categories";
import type { AllocationSlice, ShiftViewModel } from "../types";
import { formatMoney, formatWorkTime } from "../utils/format";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Transparent geometric decoration, ZayZoon arrowhead/movement motif. */
export function BrandShapes({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={cn("pointer-events-none absolute", className)}
      viewBox="0 0 400 400"
      fill="none"
    >
      <circle cx="300" cy="110" r="110" fill="#73e2d6" fillOpacity="0.18" />
      <circle cx="120" cy="250" r="70" fill="#f9cc60" fillOpacity="0.16" />
      <path d="M40 60 L150 150 L40 240 Z" fill="#17a08f" fillOpacity="0.14" />
      <path d="M180 260 L300 350 L180 380 Z" fill="#005174" fillOpacity="0.1" />
    </svg>
  );
}

export function ProvenanceDot({
  provenance,
}: {
  provenance: AllocationSlice["provenance"];
}) {
  const map = {
    dataset: { color: "#17a08f", label: "From dataset" },
    "demo-assumption": { color: "#f9cc60", label: "Demo assumption" },
    synthetic: { color: "#8043b1", label: "Synthetic demo data" },
  } as const;
  const item = map[provenance];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="inline-block size-2 shrink-0 rounded-full align-middle"
          style={{ backgroundColor: item.color }}
        />
      </TooltipTrigger>
      <TooltipContent>{item.label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A vertical, strictly proportional stack of working-time segments.
 * `pixelsPerHour` guarantees a 3-hour block is 3x a 1-hour block.
 */
export function VerticalAllocation({
  shift,
  pixelsPerHour,
  onSelect,
  showLabels = true,
}: {
  shift: ShiftViewModel;
  pixelsPerHour: number;
  onSelect?: (slice: AllocationSlice) => void;
  showLabels?: boolean;
}) {
  return (
    <div className="flex flex-col overflow-hidden lp-surface ring-1 ring-black/10">
      {shift.slices.map((slice) => {
        const visibleHours = Math.max(
          0,
          Math.min(slice.toHours, shift.hours) -
            Math.min(Math.max(slice.fromHours, 0), shift.hours)
        );
        if (visibleHours <= 0) return null;
        const height = visibleHours * pixelsPerHour;
        const fg = textOn(slice.color);
        const share = shift.hours > 0 ? (slice.hours / shift.hours) * 100 : 0;
        return (
          <Tooltip key={slice.key}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`${slice.label}, ${formatWorkTime(visibleHours)} visible in this shift`}
                onClick={() => onSelect?.(slice)}
                style={{
                  height: `${Math.max(height, 3)}px`,
                  backgroundColor: slice.color,
                  color: fg,
                }}
                className="group flex w-full items-center justify-between gap-2 px-3 text-left transition-[filter] outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-[var(--brand-deep)] focus-visible:ring-inset"
              >
                {showLabels && height >= 22 && (
                  <>
                    <span className="truncate text-[13px] font-semibold">
                      {slice.label}
                    </span>
                    <span className="shrink-0 font-mono text-[13px] tabular-nums">
                      {formatWorkTime(visibleHours)}
                    </span>
                  </>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <div className="space-y-0.5">
                <div className="font-semibold">{slice.label}</div>
                <div>
                  {formatMoney(slice.amountCad)} · {formatWorkTime(visibleHours)} visible
                </div>
                <div className="opacity-80">
                  {share.toFixed(1)}% of this shift
                </div>
              </div>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

/** Compact horizontal proportional bar, used in month cells and summary rails. */
export function AllocationBar({
  slices,
  totalHours,
  height = 8,
  onSelect,
}: {
  slices: AllocationSlice[];
  totalHours: number;
  height?: number;
  onSelect?: (slice: AllocationSlice) => void;
}) {
  return (
    <div
      className="flex w-full overflow-hidden rounded-[3px] bg-black/5"
      style={{ height }}
    >
      {slices.map((slice) => {
        const pct = totalHours > 0 ? (slice.hours / totalHours) * 100 : 0;
        if (pct <= 0) return null;
        return (
          <Tooltip key={slice.key}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`${slice.label} ${formatWorkTime(slice.hours)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect?.(slice);
                }}
                style={{ width: `${pct}%`, backgroundColor: slice.color }}
                className="h-full transition-[filter] hover:brightness-110"
              />
            </TooltipTrigger>
            <TooltipContent>
              {slice.label} · {formatWorkTime(slice.hours)} ·{" "}
              {formatMoney(slice.amountCad)}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

export function StatTile({
  label,
  value,
  sub,
  tone = "plain",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "plain" | "reward" | "cream" | "deep";
}) {
  const tones = {
    plain: "bg-white ring-black/10 text-[var(--brand-body)]",
    reward: "bg-[#d0f6f2] ring-[#49d4c4]/50 text-[var(--brand-ink)]",
    cream: "bg-[var(--brand-cream)] ring-[#f7d991] text-[var(--brand-ink)]",
    deep: "bg-[var(--brand-deep)] ring-transparent text-white",
  } as const;
  return (
    <div className={cn("lp-surface px-4 py-3 ring-1", tones[tone])}>
      <div className="text-[11px] font-semibold tracking-[0.06em] uppercase opacity-70">
        {label}
      </div>
      <div className="font-heading mt-1 text-[22px] leading-tight font-bold">
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[12px] opacity-75">{sub}</div>}
    </div>
  );
}

export function SectionTitle({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-heading text-[18px] font-bold text-[var(--brand-ink)]">
        {children}
      </h3>
      {hint && <span className="text-[12px] text-black/55">{hint}</span>}
    </div>
  );
}
