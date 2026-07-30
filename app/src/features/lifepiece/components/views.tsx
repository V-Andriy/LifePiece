"use client";

import { textOn } from "../mock/categories";
import type {
  AllocationSlice,
  LifePieceViewModel,
  ShiftViewModel,
} from "../types";
import {
  formatClock,
  formatMoney,
  formatShortDate,
  formatWorkTime,
  WEEKDAY_LABELS,
} from "../utils/format";
import {
  AllocationBar,
  SectionTitle,
  StatTile,
  VerticalAllocation,
} from "./shared";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const SHIFT_TYPE_LABEL: Record<string, string> = {
  day: "Day shift",
  evening: "Evening shift",
  night: "Night shift",
  split: "Split shift",
};

// ---------------------------------------------------------------------------
// DAY
// ---------------------------------------------------------------------------

export function DayView({
  vm,
  onSelectSlice,
  onRemoveAdded,
}: {
  vm: LifePieceViewModel;
  onSelectSlice: (slice: AllocationSlice) => void;
  onRemoveAdded: (id: string) => void;
}) {
  const { shift, nextShift } = vm.day;

  if (!shift) {
    const monthlyClaimShare =
      vm.projectedMonthlyHours > 0
        ? vm.requiredMonthlyHours / vm.projectedMonthlyHours
        : 0;
    return (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="lp-surface bg-white p-6 ring-1 ring-black/10">
          <Badge className="lp-pill bg-[var(--brand-cream-deep)] text-[var(--brand-ink)]">
            No scheduled shift
          </Badge>
          <h2 className="lp-h1 mt-4 text-[38px] text-[var(--brand-ink)]">
            No shift today. Your obligations still keep their place in line.
          </h2>
          <p className="mt-3 max-w-xl text-[15px]">
            About {(monthlyClaimShare * 100).toFixed(0)}% of every hour you work
            this month is already promised to rent, essentials, past purchases
            and interest. On a day off, none of it is repaid — it simply waits
            for your next shift.
          </p>
          {nextShift && (
            <div className="lp-surface mt-6 bg-[var(--brand-cream)] p-4 ring-1 ring-[#f7d991]">
              <div className="text-[12px] font-semibold tracking-[0.06em] uppercase opacity-70">
                Next shift
              </div>
              <div className="font-heading mt-1 text-[20px] font-bold text-[var(--brand-ink)]">
                {formatShortDate(nextShift.dateKey)} ·{" "}
                {formatClock(nextShift.startMinuteOfDay)} ·{" "}
                {formatWorkTime(nextShift.hours)}
              </div>
              <div className="mt-1 text-[13px]">
                Roughly{" "}
                <strong>
                  {formatWorkTime(nextShift.hours * monthlyClaimShare)}
                </strong>{" "}
                of it is already claimed before you start.
              </div>
            </div>
          )}
        </div>
        <DaySideRail vm={vm} />
      </div>
    );
  }

  const pixelsPerHour = 64;
  const heroTime =
    shift.timeStartsAtMinute !== null
      ? formatClock(shift.timeStartsAtMinute)
      : null;
  const timeStartPiece = shift.pieces.find(
    (piece) =>
      shift.committedHours >= piece.workedFromHours - 1e-9 &&
      shift.committedHours <= piece.workedToHours + 1e-9
  );
  const timeStartDay = timeStartPiece?.isContinuation
    ? "tomorrow morning"
    : shift.isToday
      ? "today"
      : "on this shift";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        {/* Hero */}
        <div className="lp-surface relative overflow-hidden bg-[var(--brand-deep)] p-6 text-white sm:p-8">
          <div
            aria-hidden
            className="absolute -top-16 -right-10 size-56 rounded-full"
            style={{ background: "#73e2d6", opacity: 0.16 }}
          />
          <div
            aria-hidden
            className="absolute right-24 -bottom-20 size-40 rounded-full"
            style={{ background: "#f9cc60", opacity: 0.14 }}
          />
          <div className="relative">
            <div className="text-[12px] font-semibold tracking-[0.1em] text-[#7af1dc] uppercase">
              {vm.day.dateLabel}
            </div>
            {heroTime ? (
              <h1 className="lp-h1 mt-2 text-[40px] text-white sm:text-[56px]">
                Your time starts at{" "}
                <span className="text-[#7af1dc]">{heroTime}</span>
                {` ${timeStartDay}.`}
              </h1>
            ) : (
              <h1 className="lp-h1 mt-2 text-[36px] text-white sm:text-[46px]">
                This shift is fully claimed before it ends.
              </h1>
            )}
            <p className="mt-3 max-w-2xl text-[15px] text-white/85">
              {SHIFT_TYPE_LABEL[shift.shiftType]} ·{" "}
              {formatClock(shift.startMinuteOfDay)} –{" "}
              {formatClock(shift.endMinuteOfDay)} ·{" "}
              {formatWorkTime(shift.hours)} paid ·{" "}
              {formatMoney(shift.netPayCad)} net ·{" "}
              {formatMoney(vm.day.netHourlyRate)}/h effective
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <HeroChip
                label="Committed"
                value={formatWorkTime(Math.min(shift.committedHours, shift.hours))}
              />
              <HeroChip
                label="Still yours"
                value={formatWorkTime(shift.stillYoursHours)}
                highlight
              />
              <HeroChip
                label="Today's expenses"
                value={formatMoney(vm.day.todayExpensesCad)}
              />
              {shift.overflowHours > 0 && (
                <HeroChip
                  label="Claimed from your next shift"
                  value={formatWorkTime(shift.overflowHours)}
                />
              )}
              <a
                href="#expense-demo"
                className="lp-pill inline-flex items-center bg-white px-4 py-2 text-[12px] font-bold text-[var(--brand-ink)] transition-colors hover:bg-[#d0f6f2]"
              >
                Add today&apos;s expense
              </a>
            </div>
          </div>
        </div>

        {/* Proportional shift block */}
        <div className="lp-surface bg-white p-5 ring-1 ring-black/10">
          <SectionTitle hint="Every block's height is its real duration">
            What this shift is working for
          </SectionTitle>
          <div className="flex gap-4">
            <ClockRail shift={shift} pixelsPerHour={pixelsPerHour} />
            <div className="min-w-0 flex-1">
              <VerticalAllocation
                shift={shift}
                pixelsPerHour={pixelsPerHour}
                onSelect={onSelectSlice}
              />
              {shift.overflowHours > 0 && (
                <div
                  className="lp-surface mt-2 flex items-center justify-between gap-3 border border-dashed border-[var(--brand-purple)] bg-[#f4ecfa] px-3 text-[13px]"
                  style={{
                    height: Math.max(
                      shift.overflowHours * pixelsPerHour,
                      44
                    ),
                  }}
                >
                  <span className="font-semibold text-[var(--brand-purple)]">
                    Continues into your next shift
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatWorkTime(shift.overflowHours)}
                  </span>
                </div>
              )}
              {shift.breakMinutes > 0 && (
                <p className="mt-2 text-[12px] text-black/55">
                  Split shift: two worked blocks separated by an unpaid{" "}
                  {formatWorkTime(shift.breakMinutes / 60)} gap.
                </p>
              )}
            </div>
          </div>

          {shift.slices.some((s) => s.addedExpenseId) && (
            <div className="mt-4 border-t border-black/10 pt-3">
              <div className="text-[12px] font-semibold tracking-[0.06em] uppercase opacity-70">
                Expenses you added
              </div>
              <ul className="mt-2 space-y-1.5">
                {shift.slices
                  .filter((s) => s.addedExpenseId)
                  .map((s) => (
                    <li
                      key={s.key}
                      className="flex items-center justify-between gap-3 text-[13px]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-3 shrink-0 rounded-[2px]"
                          style={{ background: s.color }}
                        />
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="font-mono tabular-nums">
                          {formatMoney(s.amountCad)} ·{" "}
                          {formatWorkTime(s.hours)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveAdded(s.addedExpenseId!)}
                          className="lp-pill border border-black/15 px-2.5 py-0.5 text-[12px] hover:bg-[var(--brand-hover)]"
                        >
                          Undo
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <DaySideRail vm={vm} />
    </div>
  );
}

function HeroChip({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "lp-pill px-4 py-2",
        highlight
          ? "bg-[#7af1dc] text-[var(--brand-ink)]"
          : "bg-white/12 text-white"
      )}
    >
      <span className="text-[11px] tracking-[0.06em] uppercase opacity-75">
        {label}
      </span>
      <span className="font-heading ml-2 text-[15px] font-bold">{value}</span>
    </div>
  );
}

/** Real clock ticks aligned to the proportional block next to it. */
function ClockRail({
  shift,
  pixelsPerHour,
}: {
  shift: ShiftViewModel;
  pixelsPerHour: number;
}) {
  const ticks = [];
  for (let h = 0; h <= Math.floor(shift.hours); h++) {
    const piece = shift.pieces.find(
      (p) => h >= p.workedFromHours - 1e-9 && h <= p.workedToHours + 1e-9
    );
    const minute = piece
      ? piece.startMinuteOfDay + (h - piece.workedFromHours) * 60
      : null;
    ticks.push(
      <div
        key={h}
        className="absolute right-0 flex items-center gap-1.5"
        style={{ top: h * pixelsPerHour - 7 }}
      >
        <span className="font-mono text-[11px] tabular-nums text-black/45">
          {minute !== null ? formatClock(minute) : "—"}
        </span>
        <span className="block h-px w-2 bg-black/15" />
      </div>
    );
  }
  return (
    <div
      className="relative w-[76px] shrink-0"
      style={{ height: shift.hours * pixelsPerHour }}
    >
      {ticks}
    </div>
  );
}

function DaySideRail({ vm }: { vm: LifePieceViewModel }) {
  const claimShare =
    vm.projectedMonthlyHours > 0
      ? vm.requiredMonthlyHours / vm.projectedMonthlyHours
      : 0;
  return (
    <div className="space-y-3">
      <StatTile
        label="Effective net rate"
        value={`${formatMoney(vm.worker.netHourlyRate)}/h`}
        sub="Net earnings ÷ hours worked, Apr–Jun 2026"
      />
      <StatTile
        label="Expected hours this month"
        value={formatWorkTime(vm.projectedMonthlyHours)}
        sub={`${formatWorkTime(vm.requiredMonthlyHours)} already claimed`}
      />
      <StatTile
        label={
          vm.month.stillYoursHours >= 0
            ? "Time still yours this month"
            : "Projected time deficit"
        }
        value={formatWorkTime(Math.abs(vm.month.stillYoursHours))}
        tone={vm.month.stillYoursHours >= 0 ? "reward" : "cream"}
        sub={
          vm.month.stillYoursHours >= 0
            ? `${(100 - claimShare * 100).toFixed(0)}% of the month`
            : "This month asks for more hours than are scheduled"
        }
      />
      <StatTile
        label="Card balance"
        value={`${formatMoney(vm.card.balanceCad)} · ${formatWorkTime(
          vm.card.principalHours
        )}`}
        tone="cream"
        sub="Synthetic demo data"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// WEEK
// ---------------------------------------------------------------------------

export function WeekView({
  vm,
  onSelectSlice,
  onOpenDay,
}: {
  vm: LifePieceViewModel;
  onSelectSlice: (slice: AllocationSlice) => void;
  onOpenDay: (dateKey: string) => void;
}) {
  const pxPerHour = 30;
  const gridHeight = 24 * pxPerHour;
  const { week } = vm;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Hours this week"
          value={formatWorkTime(week.totalHours)}
        />
        <StatTile
          label="Still yours this week"
          value={formatWorkTime(week.stillYoursHours)}
          tone="reward"
        />
        <StatTile
          label="Shifts scheduled"
          value={String(week.shifts.length)}
          sub="Off-work time shown in grey"
        />
      </div>

      <div className="lp-surface overflow-hidden bg-white ring-1 ring-black/10">
        <div className="overflow-x-auto">
          <div className="min-w-[820px]">
            {/* header */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-black/10">
              <div />
              {week.dayKeys.map((key, i) => {
                const isToday = key === week.todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onOpenDay(key)}
                    className={cn(
                      "px-2 py-2 text-left transition-colors hover:bg-[var(--brand-hover)]",
                      isToday && "bg-[#d0f6f2]"
                    )}
                  >
                    <div className="text-[11px] font-semibold tracking-[0.06em] uppercase text-black/50">
                      {WEEKDAY_LABELS[i]}
                    </div>
                    <div
                      className={cn(
                        "font-heading text-[17px] font-bold",
                        isToday
                          ? "text-[var(--brand-teal-deep)]"
                          : "text-[var(--brand-ink)]"
                      )}
                    >
                      {Number(key.slice(8, 10))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* grid */}
            <div
              className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]"
              style={{ height: gridHeight }}
            >
              {/* hour rail */}
              <div className="relative border-r border-black/10">
                {Array.from({ length: 24 }, (_, h) => (
                  <div
                    key={h}
                    className="absolute right-1.5 font-mono text-[10px] tabular-nums text-black/40"
                    style={{ top: h * pxPerHour - 5 }}
                  >
                    {h === 0 ? "" : formatClock(h * 60)}
                  </div>
                ))}
              </div>

              {week.dayKeys.map((key) => {
                const isToday = key === week.todayKey;
                return (
                  <div
                    key={key}
                    className={cn(
                      "relative border-r border-black/[0.06] bg-[#f7f9fc] last:border-r-0",
                      isToday && "bg-[#eefaf8]"
                    )}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <div
                        key={h}
                        className="absolute inset-x-0 border-t border-black/[0.05]"
                        style={{ top: h * pxPerHour }}
                      />
                    ))}

                    {week.shifts.flatMap((shift) =>
                      shift.pieces
                        .filter((p) => p.dateKey === key)
                        .map((piece, pi) => (
                          <WeekPiece
                            key={`${shift.id}-${pi}`}
                            shift={shift}
                            pieceIndex={pi}
                            pxPerHour={pxPerHour}
                            onSelectSlice={onSelectSlice}
                            dateKey={key}
                          />
                        ))
                    )}

                    {isToday && week.nowMinute !== null && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20"
                        style={{ top: (week.nowMinute / 60) * pxPerHour }}
                      >
                        <div className="h-0.5 bg-[var(--brand-attention)]" />
                        <div className="absolute -top-1 -left-1 size-2.5 rounded-full bg-[var(--brand-attention)]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[12px] text-black/55">
        Shifts sit at their real start times and their height is their duration.
        Segments inside each block are what that time is working for. Dashed
        outlines are shifts you have not worked yet.
      </p>
    </div>
  );
}

function WeekPiece({
  shift,
  pieceIndex,
  pxPerHour,
  onSelectSlice,
  dateKey,
}: {
  shift: ShiftViewModel;
  pieceIndex: number;
  pxPerHour: number;
  onSelectSlice: (slice: AllocationSlice) => void;
  dateKey: string;
}) {
  const pieces = shift.pieces.filter((p) => p.dateKey === dateKey);
  const piece = pieces[pieceIndex];
  if (!piece) return null;
  const top = (piece.startMinuteOfDay / 60) * pxPerHour;
  const height =
    ((piece.endMinuteOfDay - piece.startMinuteOfDay) / 60) * pxPerHour;

  return (
    <div
      className={cn(
        "absolute inset-x-1 z-10 overflow-hidden rounded-[3px] ring-1 ring-black/15",
        !shift.isHistorical && !shift.isToday && "ring-dashed ring-black/25"
      )}
      style={{ top, height }}
    >
      <div
        className={cn(
          "flex h-full flex-col",
          !shift.isHistorical && !shift.isToday && "opacity-85"
        )}
      >
        {shift.slices.map((slice) => {
          const from = Math.max(slice.fromHours, piece.workedFromHours);
          const to = Math.min(slice.toHours, piece.workedToHours);
          const visible = to - from;
          if (visible <= 0.001) return null;
          const segHeight = visible * pxPerHour;
          return (
            <Tooltip key={slice.key}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onSelectSlice(slice)}
                  style={{
                    height: `${segHeight}px`,
                    backgroundColor: slice.color,
                    color: textOn(slice.color),
                  }}
                  className="w-full overflow-hidden px-1.5 text-left text-[10px] leading-none font-semibold hover:brightness-110"
                >
                  {segHeight >= 14 ? slice.label : ""}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {slice.label} · {formatWorkTime(slice.hours)} ·{" "}
                {formatMoney(slice.amountCad)}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      {piece.isContinuation && (
        <span className="absolute top-0.5 right-1 rounded-[2px] bg-black/35 px-1 text-[9px] text-white">
          cont.
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// MONTH
// ---------------------------------------------------------------------------

export function MonthView({
  vm,
  onSelectSlice,
  onOpenDay,
}: {
  vm: LifePieceViewModel;
  onSelectSlice: (slice: AllocationSlice) => void;
  onOpenDay: (dateKey: string) => void;
}) {
  const { month } = vm;
  const maxHours = Math.max(
    ...month.days.map((d) => d.shift?.hours ?? 0),
    1
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Expected hours"
          value={formatWorkTime(month.expectedHours)}
          sub={`${month.days.filter((d) => d.shift).length} shifts in ${
            month.monthLabel
          }`}
        />
        <StatTile
          label="Already claimed"
          value={formatWorkTime(month.claimedHours)}
          sub="Rent, essentials, past purchases, interest"
        />
        <StatTile
          label={month.stillYoursHours >= 0 ? "Still yours" : "Time deficit"}
          value={formatWorkTime(Math.abs(month.stillYoursHours))}
          tone={month.stillYoursHours >= 0 ? "reward" : "cream"}
          sub={
            month.surplusHours >= 0
              ? "Projected surplus"
              : "Projected shortfall in working time"
          }
        />
        <StatTile
          label="Past purchases + interest"
          value={formatWorkTime(month.pastPurchaseHours + month.interestHours)}
          tone="cream"
          sub="Time this month pays for earlier choices"
        />
      </div>

      <div className="lp-surface bg-[var(--brand-cream)] px-4 py-3 ring-1 ring-[#f7d991]">
        <span className="font-heading text-[16px] font-bold text-[var(--brand-ink)]">
          {month.essentialsCoveredDateKey
            ? `Your essentials are covered by ${formatShortDate(
                month.essentialsCoveredDateKey
              )}.`
            : "This month's scheduled hours do not fully cover essentials."}
        </span>{" "}
        <span className="text-[13px]">
          Housing and essentials need{" "}
          {formatWorkTime(month.essentialsHours)} of work.
        </span>
      </div>

      <div className="lp-surface overflow-x-auto bg-white ring-1 ring-black/10">
        <div className="min-w-[820px]">
          <div className="grid grid-cols-7 border-b border-black/10 bg-[var(--brand-hover)]">
            {WEEKDAY_LABELS.map((d) => (
              <div
                key={d}
                className="px-2 py-2 text-[11px] font-semibold tracking-[0.06em] text-black/50 uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
          {Array.from({ length: month.leadingBlanks }, (_, i) => (
            <div
              key={`blank-${i}`}
              className="min-h-[112px] border-r border-b border-black/[0.06] bg-[#fbfcfe]"
            />
          ))}
          {month.days.map((day) => {
            const shift = day.shift;
            const shortfall = shift ? shift.overflowHours > 0 : false;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => onOpenDay(day.dateKey)}
                className={cn(
                  "min-h-[112px] border-r border-b border-black/[0.06] p-2 text-left align-top transition-colors hover:bg-[var(--brand-hover)]",
                  day.isToday && "bg-[#eefaf8] ring-2 ring-inset ring-[#49d4c4]",
                  !shift && "bg-[#fbfcfe]"
                )}
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className={cn(
                      "font-heading text-[15px] font-bold",
                      day.isToday
                        ? "text-[var(--brand-teal-deep)]"
                        : "text-[var(--brand-ink)]"
                    )}
                  >
                    {day.dayOfMonth}
                  </span>
                  {shift && (
                    <span className="font-mono text-[10px] tabular-nums text-black/50">
                      {formatWorkTime(shift.hours)}
                    </span>
                  )}
                </div>

                {shift ? (
                  <div className="mt-1.5 space-y-1.5">
                    <div className="truncate text-[10px] text-black/50">
                      {formatClock(shift.startMinuteOfDay)}–
                      {formatClock(shift.endMinuteOfDay)}
                    </div>
                    {/* proportional to the month's longest shift */}
                    <div
                      style={{
                        width: `${(shift.hours / maxHours) * 100}%`,
                        minWidth: "38%",
                      }}
                    >
                      <AllocationBar
                        slices={shift.slices}
                        totalHours={shift.hours}
                        height={10}
                        onSelect={onSelectSlice}
                      />
                    </div>
                    <div className="text-[10px] leading-tight">
                      <span className="text-[var(--brand-teal-deep)] font-semibold">
                        {formatWorkTime(shift.stillYoursHours)}
                      </span>
                      <span className="text-black/45"> yours</span>
                    </div>
                    {!day.isHistorical && !day.isToday && (
                      <div className="text-[9px] tracking-[0.06em] text-black/35 uppercase">
                        Projected
                      </div>
                    )}
                    {shortfall && (
                      <div className="text-[9px] leading-tight text-[var(--brand-purple)]">
                        Spills into next shift
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 text-[10px] text-black/35">Off work</div>
                )}
              </button>
            );
          })}
          </div>
        </div>
      </div>
      <p className="text-[12px] text-black/55">
        Bar width follows shift length, so a 10-hour day is visibly longer than a
        7-hour one. Dates after today are projected from the dataset schedule.
      </p>
    </div>
  );
}
