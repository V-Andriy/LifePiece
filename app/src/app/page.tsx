"use client";

import { useMemo, useState } from "react";

/**
 * LifePiece — hackathon demo interface.
 *
 * Mock assumptions (deliberate, replaceable by the Codex calculation engine):
 * - Shift start times are DERIVED from shift_type. daily_earnings.csv has no clock times.
 * - "Today" is pinned to 2026-06-17 because the datasets cover 2026-04-01..2026-06-30.
 * - Worked/off day pattern for the month grid is generated deterministically per worker.
 * - Credit-card balance / APR / payment are SYNTHETIC. No card data exists in the datasets.
 * - Category monthly amounts are approximated from recurring_obligations.csv + transactions.csv.
 */

const DEMO_TODAY = { year: 2026, month: 5, day: 17 }; // 2026-06-17 (month is 0-indexed)
const DAYS_IN_MONTH = 30;
const FIRST_WEEKDAY = 1; // June 1 2026 is a Monday

type CategoryKey =
  | "rent"
  | "childcare"
  | "groceries"
  | "transit"
  | "utilities"
  | "foodOut"
  | "pastPurchases"
  | "interest";

const CATEGORIES: Record<
  CategoryKey,
  { label: string; color: string; essential: boolean; note: string }
> = {
  rent: { label: "Rent", color: "#005174", essential: true, note: "Housing keeps you sheltered." },
  childcare: { label: "Childcare", color: "#17a08f", essential: true, note: "Care so you can work." },
  groceries: { label: "Groceries", color: "#49d4c4", essential: true, note: "Food at home." },
  transit: { label: "Getting to work", color: "#73e2d6", essential: true, note: "Commute and fuel." },
  utilities: { label: "Utilities & phone", color: "#afecef", essential: true, note: "Heat, power, connection." },
  foodOut: { label: "Food out", color: "#f7d991", essential: false, note: "Meals away from home." },
  pastPurchases: { label: "Past purchases", color: "#f9a361", essential: false, note: "Card principal from earlier choices." },
  interest: { label: "Interest", color: "#8043b1", essential: false, note: "The cost of carrying a balance." },
};

const STILL_YOURS_COLOR = "#0f7d70";

type Worker = {
  id: string;
  name: string;
  initials: string;
  occupation: string;
  city: string;
  payType: string;
  netRate: number;
  shiftHours: number;
  shiftStart: number; // decimal hours
  shiftType: string;
  shiftsPerMonth: number;
  seed: number;
  rentBurden: string;
  household: string;
  card: { balance: number; apr: number; payment: number; limit: number };
  monthly: Record<CategoryKey, number>;
};

const WORKERS: Worker[] = [
  {
    id: "W-0065",
    name: "Maya R.",
    initials: "MR",
    occupation: "Security guard",
    city: "Edmonton, AB",
    payType: "hourly",
    netRate: 22.47,
    shiftHours: 8,
    shiftStart: 7.5,
    shiftType: "day",
    shiftsPerMonth: 18,
    seed: 3,
    rentBurden: "severe rent burden",
    household: "2 people · 1 dependent",
    card: { balance: 2480, apr: 22.9, payment: 145, limit: 3500 },
    monthly: {
      rent: 1535,
      childcare: 635,
      groceries: 320,
      transit: 110,
      utilities: 145,
      foodOut: 95,
      pastPurchases: 145,
      interest: 47,
    },
  },
  {
    id: "W-0001",
    name: "Deon K.",
    initials: "DK",
    occupation: "Moving helper",
    city: "Calgary, AB",
    payType: "daily rate",
    netRate: 21.04,
    shiftHours: 8.5,
    shiftStart: 7,
    shiftType: "day",
    shiftsPerMonth: 17,
    seed: 6,
    rentBurden: "severe rent burden",
    household: "2 people · no dependents",
    card: { balance: 1890, apr: 19.99, payment: 120, limit: 2500 },
    monthly: {
      rent: 2056,
      childcare: 0,
      groceries: 300,
      transit: 160,
      utilities: 220,
      foodOut: 120,
      pastPurchases: 120,
      interest: 31,
    },
  },
  {
    id: "W-0097",
    name: "Priya S.",
    initials: "PS",
    occupation: "Gig delivery driver",
    city: "Edmonton, AB",
    payType: "gig",
    netRate: 29.27,
    shiftHours: 7.4,
    shiftStart: 11,
    shiftType: "split",
    shiftsPerMonth: 19,
    seed: 11,
    rentBurden: "high rent burden",
    household: "1 person",
    card: { balance: 640, apr: 21.5, payment: 200, limit: 4000 },
    monthly: {
      rent: 1579,
      childcare: 0,
      groceries: 340,
      transit: 180,
      utilities: 191,
      foodOut: 160,
      pastPurchases: 90,
      interest: 11,
    },
  },
];

const CATEGORY_ORDER: CategoryKey[] = [
  "rent",
  "childcare",
  "groceries",
  "transit",
  "utilities",
  "foodOut",
  "pastPurchases",
  "interest",
];

/* ---------- formatting ---------- */

function formatHours(hours: number): string {
  const total = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function formatClock(decimalHours: number): string {
  const wrapped = ((decimalHours % 24) + 24) % 24;
  let h = Math.floor(wrapped);
  const m = Math.round((wrapped - h) * 60);
  let mm = m;
  if (mm === 60) {
    h += 1;
    mm = 0;
  }
  const suffix = h >= 12 ? "PM" : "AM";
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:${String(mm).padStart(2, "0")} ${suffix}`;
}

function money(value: number): string {
  return `$${value.toLocaleString("en-CA", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/* ---------- deterministic month pattern ---------- */

function worksOn(worker: Worker, day: number): boolean {
  return (day * 7 + worker.seed) % 10 < 6;
}

function hoursOn(worker: Worker, day: number): number {
  if (!worksOn(worker, day)) return 0;
  if (day === DEMO_TODAY.day) return worker.shiftHours;
  const variance = ((day * 3 + worker.seed) % 5) * 0.5;
  return Math.round((6.5 + variance) * 10) / 10;
}

function startOn(worker: Worker, day: number): number {
  const drift = ((day * 5 + worker.seed) % 3) * 0.5;
  return worker.shiftStart + drift;
}

/* ---------- allocation model ---------- */

type AddedExpense = { id: number; amount: number; category: CategoryKey; description: string };

type Segment = { key: CategoryKey; label: string; color: string; hours: number; dollars: number; essential: boolean };

function useAllocation(
  worker: Worker,
  added: AddedExpense[],
  cardBalance: number,
  cardApr: number,
  cardPayment: number,
  monthlyShifts: number,
) {
  return useMemo(() => {
    const rate = worker.netRate;
    const interestMonthly = (cardBalance * (cardApr / 100)) / 12;
    const principalMonthly = Math.max(0, cardPayment - interestMonthly);

    const monthly: Record<CategoryKey, number> = {
      ...worker.monthly,
      interest: interestMonthly,
      pastPurchases: principalMonthly,
    };

    const shiftBase: Segment[] = CATEGORY_ORDER.filter((k) => monthly[k] > 0).map((k) => {
      const dollars = monthly[k] / monthlyShifts;
      return {
        key: k,
        label: CATEGORIES[k].label,
        color: CATEGORIES[k].color,
        essential: CATEGORIES[k].essential,
        dollars,
        hours: dollars / rate,
      };
    });

    // Today's added expenses land entirely on today's shift.
    const segments = shiftBase.map((s) => ({ ...s }));
    for (const exp of added) {
      const existing = segments.find((s) => s.key === exp.category);
      if (existing) {
        existing.dollars += exp.amount;
        existing.hours += exp.amount / rate;
      } else {
        segments.push({
          key: exp.category,
          label: CATEGORIES[exp.category].label,
          color: CATEGORIES[exp.category].color,
          essential: CATEGORIES[exp.category].essential,
          dollars: exp.amount,
          hours: exp.amount / rate,
        });
      }
    }
    segments.sort((a, b) => CATEGORY_ORDER.indexOf(a.key) - CATEGORY_ORDER.indexOf(b.key));

    const baseCommitted = shiftBase.reduce((sum, s) => sum + s.hours, 0);
    const committed = segments.reduce((sum, s) => sum + s.hours, 0);
    const shiftHours = worker.shiftHours;
    const stillYours = Math.max(0, shiftHours - committed);
    const overflow = Math.max(0, committed - shiftHours);
    const timeStarts = worker.shiftStart + Math.min(committed, shiftHours);
    const baseTimeStarts = worker.shiftStart + Math.min(baseCommitted, shiftHours);

    const monthlyHours = monthlyShifts * shiftHours;
    const monthlyRequiredDollars = CATEGORY_ORDER.reduce((sum, k) => sum + monthly[k], 0);
    const monthlyRequiredHours = monthlyRequiredDollars / rate;
    const monthlyStillYours = monthlyHours - monthlyRequiredHours;
    const essentialDollars = CATEGORY_ORDER.filter((k) => CATEGORIES[k].essential).reduce(
      (sum, k) => sum + monthly[k],
      0,
    );

    // Date at which cumulative net pay covers essential obligations.
    let cumulative = 0;
    let coveredDay: number | null = null;
    for (let d = 1; d <= DAYS_IN_MONTH; d += 1) {
      cumulative += hoursOn(worker, d) * rate;
      if (cumulative >= essentialDollars) {
        coveredDay = d;
        break;
      }
    }

    return {
      segments,
      committed,
      baseCommitted,
      stillYours,
      overflow,
      timeStarts,
      baseTimeStarts,
      shiftHours,
      netPay: shiftHours * rate,
      monthlyHours,
      monthlyRequiredHours,
      monthlyStillYours,
      monthlyRequiredDollars,
      essentialDollars,
      coveredDay,
      interestMonthly,
      principalMonthly,
      perShiftFraction: (h: number) => h / shiftHours,
    };
  }, [worker, added, cardBalance, cardApr, cardPayment, monthlyShifts]);
}

/* ---------- decorative brand shapes ---------- */

function BrandShapes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute -right-16 -top-10 h-72 w-72 opacity-25" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="98" fill="none" stroke="#73e2d6" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="66" fill="#73e2d6" fillOpacity="0.14" />
        <path d="M60 130 L100 60 L140 130 Z" fill="#f9cc60" fillOpacity="0.18" />
      </svg>
      <svg className="absolute -left-10 top-24 h-44 w-44 opacity-20" viewBox="0 0 120 120">
        <path d="M10 90 L60 10 L110 90 Z" fill="none" stroke="#f9a361" strokeWidth="1.5" />
        <circle cx="60" cy="70" r="26" fill="#afecef" fillOpacity="0.35" />
      </svg>
    </div>
  );
}

/* ---------- small building blocks ---------- */

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[6px] border border-[#e3e9f0] bg-white px-4 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">{label}</div>
      <div className="mt-1 font-[var(--font-urbanist)] text-xl font-bold text-[#1b2630]">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-[#6b7a88]">{hint}</div> : null}
    </div>
  );
}

function ProportionalBar({
  segments,
  stillYours,
  shiftHours,
  height = 10,
}: {
  segments: Segment[];
  stillYours: number;
  shiftHours: number;
  height?: number;
}) {
  const total = Math.max(shiftHours, segments.reduce((s, x) => s + x.hours, 0));
  return (
    <div className="flex w-full overflow-hidden rounded-full bg-[#eef2f6]" style={{ height }}>
      {segments.map((s) => (
        <div
          key={s.key}
          style={{ width: `${(s.hours / total) * 100}%`, backgroundColor: s.color }}
          title={`${s.label} · ${formatHours(s.hours)}`}
        />
      ))}
      {stillYours > 0 ? (
        <div
          style={{ width: `${(stillYours / total) * 100}%`, backgroundColor: STILL_YOURS_COLOR }}
          title={`Still yours · ${formatHours(stillYours)}`}
        />
      ) : null}
    </div>
  );
}

/* ---------- Day view ---------- */

function DayView({
  worker,
  alloc,
  added,
  onRemove,
  lastChange,
}: {
  worker: Worker;
  alloc: ReturnType<typeof useAllocation>;
  added: AddedExpense[];
  onRemove: (id: number) => void;
  lastChange: { hours: number; before: number; after: number; amount: number } | null;
}) {
  const PX_PER_HOUR = 62;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        {/* Hero */}
        <div className="relative overflow-hidden rounded-[6px] bg-[#005174] px-7 py-8 text-white">
          <BrandShapes />
          <div className="relative">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7af1dc]">
              Wednesday, June 17 · {worker.shiftType} shift
            </div>
            <h2 className="mt-3 max-w-xl font-[var(--font-urbanist)] text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Your time starts at{" "}
              <span className="text-[#7af1dc]">{formatClock(alloc.timeStarts)}</span> today.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#d5f5f6]">
              You work {formatHours(alloc.shiftHours)} today, from{" "}
              {formatClock(worker.shiftStart)} to {formatClock(worker.shiftStart + alloc.shiftHours)}.{" "}
              {formatHours(alloc.committed)} of it is already promised to the life you are living.{" "}
              {alloc.stillYours > 0
                ? `${formatHours(alloc.stillYours)} is still yours.`
                : "Today's work is fully committed."}
            </p>
            {lastChange ? (
              <div className="mt-5 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full bg-white/12 px-4 py-2 text-sm">
                <span className="font-semibold text-white">
                  That {money(lastChange.amount)} costs {formatHours(lastChange.hours)}.
                </span>
                <span className="text-[#d5f5f6]">
                  Your time moved from {formatClock(lastChange.before)} to{" "}
                  {formatClock(lastChange.after)}.
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Proportional shift */}
        <div className="mt-6 rounded-[6px] border border-[#e3e9f0] bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-[var(--font-urbanist)] text-xl font-bold text-[#1b2630]">
              Work — {formatHours(alloc.shiftHours)}
            </h3>
            <div className="text-sm text-[#6b7a88]">
              {money(alloc.netPay)} net · {money(worker.netRate)}/hour effective
            </div>
          </div>

          <div className="mt-5 flex gap-4">
            {/* clock rail */}
            <div className="w-16 shrink-0 text-right">
              {Array.from({ length: Math.ceil(alloc.shiftHours) + 1 }).map((_, i) => (
                <div
                  key={i}
                  className="text-[11px] leading-none text-[#93a2b0]"
                  style={{ height: i === Math.ceil(alloc.shiftHours) ? 0 : PX_PER_HOUR }}
                >
                  {formatClock(worker.shiftStart + i)}
                </div>
              ))}
            </div>

            {/* proportional stack */}
            <div className="min-w-0 flex-1">
              <div className="overflow-hidden rounded-[6px] border border-[#e3e9f0]">
                {alloc.segments.map((s) => {
                  const h = Math.min(s.hours, alloc.shiftHours);
                  const px = h * PX_PER_HOUR;
                  return (
                    <div
                      key={s.key}
                      className="relative flex items-center justify-between gap-3 px-4 text-white transition-[height] duration-300"
                      style={{ height: px, backgroundColor: s.color, minHeight: 22 }}
                      title={`${s.label} · ${money(s.dollars)} · ${formatHours(s.hours)} · ${Math.round(
                        (s.hours / alloc.shiftHours) * 100,
                      )}% of today`}
                    >
                      <span
                        className={`truncate font-semibold ${
                          px < 34 ? "text-[11px]" : "text-sm"
                        } ${s.key === "utilities" ? "text-[#12414d]" : ""}`}
                      >
                        {s.label}
                      </span>
                      <span
                        className={`shrink-0 tabular-nums ${px < 34 ? "text-[11px]" : "text-sm"} ${
                          s.key === "utilities" ? "text-[#12414d]" : "text-white/90"
                        }`}
                      >
                        {formatHours(s.hours)}
                      </span>
                    </div>
                  );
                })}
                {alloc.stillYours > 0 ? (
                  <div
                    className="flex items-center justify-between gap-3 px-4 transition-[height] duration-300"
                    style={{
                      height: alloc.stillYours * PX_PER_HOUR,
                      backgroundColor: STILL_YOURS_COLOR,
                      minHeight: 26,
                    }}
                  >
                    <span className="truncate text-sm font-bold text-white">Still yours</span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-white">
                      {formatHours(alloc.stillYours)}
                    </span>
                  </div>
                ) : null}
              </div>

              {alloc.overflow > 0 ? (
                <div className="mt-3 rounded-[6px] border border-dashed border-[#f9a361] bg-[#fcf8ed] p-4">
                  <div className="text-sm font-bold text-[#8a5a20]">
                    {formatHours(alloc.overflow)} of tomorrow&apos;s shift is already claimed.
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#f7e4b5]">
                    <div
                      className="h-full rounded-full bg-[#f9a361] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (alloc.overflow / alloc.shiftHours) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#8a5a20]">
                    Today&apos;s commitments run past the end of today&apos;s shift. Tomorrow starts
                    already spoken for.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Right rail */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Shift" value={`${formatClock(worker.shiftStart)}`} hint={`to ${formatClock(worker.shiftStart + alloc.shiftHours)}`} />
          <Stat label="Net today" value={money(alloc.netPay)} hint={`${money(worker.netRate)}/hr net`} />
          <Stat label="Committed" value={formatHours(alloc.committed)} hint="Already promised" />
          <Stat
            label="Still yours"
            value={formatHours(alloc.stillYours)}
            hint={alloc.stillYours > 0 ? `from ${formatClock(alloc.timeStarts)}` : "fully committed"}
          />
        </div>

        <div className="rounded-[6px] border border-[#e3e9f0] bg-white p-5">
          <h4 className="font-[var(--font-urbanist)] text-base font-bold text-[#1b2630]">
            What today is working for
          </h4>
          <ul className="mt-3 space-y-2.5">
            {alloc.segments.map((s) => (
              <li key={s.key} className="flex items-center gap-3">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm text-[#2f3a45]">
                  {s.label}
                  {!s.essential ? (
                    <span className="ml-1.5 text-[10px] uppercase tracking-wide text-[#93a2b0]">
                      choice
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-[#6b7a88]">{money(s.dollars)}</span>
                <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums text-[#1b2630]">
                  {formatHours(s.hours)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-[#eef2f6] pt-3 text-xs leading-relaxed text-[#6b7a88]">
            Essentials are not failures. They are the cost of a life that works.
          </p>
        </div>

        {added.length > 0 ? (
          <div className="rounded-[6px] border border-[#e3e9f0] bg-white p-5">
            <h4 className="font-[var(--font-urbanist)] text-base font-bold text-[#1b2630]">
              Today&apos;s added expenses
            </h4>
            <ul className="mt-3 space-y-2">
              {added.map((e) => (
                <li key={e.id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate text-[#2f3a45]">
                    {e.description || CATEGORIES[e.category].label}
                  </span>
                  <span className="tabular-nums text-[#6b7a88]">{money(e.amount)}</span>
                  <span className="w-16 text-right font-semibold tabular-nums text-[#1b2630]">
                    {formatHours(e.amount / worker.netRate)}
                  </span>
                  <button
                    onClick={() => onRemove(e.id)}
                    className="ml-1 rounded-full px-2 py-0.5 text-xs text-[#93a2b0] hover:bg-[#f4f6fa] hover:text-[#2f3a45]"
                    aria-label="Remove expense"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Week view ---------- */

function WeekView({ worker, alloc }: { worker: Worker; alloc: ReturnType<typeof useAllocation> }) {
  const days = [14, 15, 16, 17, 18, 19, 20];
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const START = 6;
  const END = 24;
  const PX = 30;

  return (
    <div className="rounded-[6px] border border-[#e3e9f0] bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-[var(--font-urbanist)] text-xl font-bold text-[#1b2630]">
          June 14 – 20, 2026
        </h3>
        <p className="text-sm text-[#6b7a88]">
          Block height is real duration. Colours are the same claims as Day and Month.
        </p>
      </div>

      <div className="mt-4 overflow-x-auto">
        <div className="flex min-w-[720px] gap-2">
          <div className="w-14 shrink-0 pt-7">
            {Array.from({ length: END - START }).map((_, i) => (
              <div key={i} className="text-[11px] text-[#93a2b0]" style={{ height: PX }}>
                {formatClock(START + i)}
              </div>
            ))}
          </div>

          {days.map((day, idx) => {
            const isToday = day === DEMO_TODAY.day;
            const isPast = day < DEMO_TODAY.day;
            const hours = isToday ? alloc.shiftHours : hoursOn(worker, day);
            const start = startOn(worker, day);
            const worked = hours > 0;
            const scale = worked ? hours / alloc.shiftHours : 0;

            return (
              <div key={day} className="min-w-0 flex-1">
                <div
                  className={`mb-1 rounded-[6px] px-2 py-1 text-center text-xs font-semibold ${
                    isToday ? "bg-[#005174] text-white" : "text-[#6b7a88]"
                  }`}
                >
                  {labels[idx]} {day}
                </div>
                <div
                  className="relative rounded-[6px] border border-[#eef2f6] bg-[#fafbfd]"
                  style={{ height: (END - START) * PX }}
                >
                  {Array.from({ length: END - START }).map((_, i) => (
                    <div
                      key={i}
                      className="absolute left-0 right-0 border-t border-[#eef2f6]"
                      style={{ top: i * PX }}
                    />
                  ))}

                  {worked ? (
                    <div
                      className={`absolute left-1 right-1 overflow-hidden rounded-[6px] ${
                        isPast ? "" : "ring-1 ring-dashed ring-[#73e2d6]"
                      }`}
                      style={{ top: (start - START) * PX, height: hours * PX }}
                      title={`${formatHours(hours)} · ${formatClock(start)}–${formatClock(start + hours)}`}
                    >
                      {alloc.segments.map((s) => (
                        <div
                          key={s.key}
                          style={{
                            height: `${(s.hours * scale * PX * 100) / (hours * PX)}%`,
                            backgroundColor: s.color,
                            opacity: isPast ? 1 : 0.82,
                          }}
                          title={`${s.label} · ${formatHours(s.hours * scale)}`}
                        />
                      ))}
                      <div
                        style={{
                          height: `${Math.max(0, (alloc.stillYours * scale * 100) / hours)}%`,
                          backgroundColor: STILL_YOURS_COLOR,
                          opacity: isPast ? 1 : 0.82,
                        }}
                        title={`Still yours · ${formatHours(alloc.stillYours * scale)}`}
                      />
                    </div>
                  ) : (
                    <div className="absolute inset-x-1 top-1/2 -translate-y-1/2 rounded-[6px] bg-[#f4f6fa] py-2 text-center text-[11px] text-[#93a2b0]">
                      Off
                    </div>
                  )}

                  {isToday ? (
                    <div
                      className="absolute left-0 right-0 border-t-2 border-[#f9a361]"
                      style={{ top: (11.33 - START) * PX }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-xs text-[#93a2b0]">
        Solid blocks are worked shifts. Dashed outline means projected. The amber line is now.
      </p>
    </div>
  );
}

/* ---------- Month view ---------- */

function MonthView({ worker, alloc }: { worker: Worker; alloc: ReturnType<typeof useAllocation> }) {
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const leading = FIRST_WEEKDAY;
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const committedFraction = alloc.committed / alloc.shiftHours;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Expected this month" value={formatHours(alloc.monthlyHours)} hint={`${worker.shiftsPerMonth} shifts`} />
        <Stat label="Already claimed" value={formatHours(alloc.monthlyRequiredHours)} hint={money(alloc.monthlyRequiredDollars)} />
        <Stat
          label="Still yours"
          value={formatHours(Math.abs(alloc.monthlyStillYours))}
          hint={alloc.monthlyStillYours >= 0 ? "projected surplus" : "projected shortfall"}
        />
        <Stat
          label="Essentials covered"
          value={alloc.coveredDay ? `June ${alloc.coveredDay}` : "not this month"}
          hint="when essential obligations are earned"
        />
      </div>

      <div className="rounded-[6px] border border-[#e3e9f0] bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-[var(--font-urbanist)] text-xl font-bold text-[#1b2630]">June 2026</h3>
          <p className="text-sm text-[#6b7a88]">
            Each bar is one workday, split into what it is working for.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {labels.map((l) => (
            <div
              key={l}
              className="pb-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[#93a2b0]"
            >
              {l}
            </div>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <div key={`b${i}`} />;
            const isToday = day === DEMO_TODAY.day;
            const isPast = day < DEMO_TODAY.day;
            const hours = isToday ? alloc.shiftHours : hoursOn(worker, day);
            const worked = hours > 0;
            const start = startOn(worker, day);
            const dayCommitted = Math.min(hours, committedFraction * hours);
            const dayYours = Math.max(0, hours - dayCommitted);
            const deficit = worked && dayYours <= 0.01;

            return (
              <div
                key={day}
                className={`min-h-[92px] rounded-[6px] border p-2 ${
                  isToday
                    ? "border-[#005174] bg-[#e8f5ff] ring-1 ring-[#005174]"
                    : worked
                      ? isPast
                        ? "border-[#e3e9f0] bg-white"
                        : "border-dashed border-[#c9dbe6] bg-[#fafbfd]"
                      : "border-[#eef2f6] bg-[#f7f9fb]"
                }`}
                title={
                  worked
                    ? `June ${day} · ${formatHours(hours)} · ${formatClock(start)}–${formatClock(
                        start + hours,
                      )} · ${formatHours(dayCommitted)} committed · ${formatHours(dayYours)} yours`
                    : `June ${day} · off day`
                }
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className={`text-xs font-bold ${isToday ? "text-[#005174]" : "text-[#2f3a45]"}`}
                  >
                    {day}
                  </span>
                  {worked ? (
                    <span className="text-[10px] tabular-nums text-[#6b7a88]">
                      {formatHours(hours)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#93a2b0]">off</span>
                  )}
                </div>

                {worked ? (
                  <>
                    <div className="mt-1 text-[9px] leading-tight text-[#93a2b0]">
                      {formatClock(start)}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      <ProportionalBar
                        segments={alloc.segments.map((s) => ({
                          ...s,
                          hours: s.hours * (hours / alloc.shiftHours),
                        }))}
                        stillYours={dayYours}
                        shiftHours={hours}
                        height={8}
                      />
                      <div className="text-[9px] leading-tight text-[#6b7a88]">
                        {dayYours > 0.01 ? `${formatHours(dayYours)} yours` : "fully claimed"}
                      </div>
                    </div>
                    {deficit ? (
                      <div className="mt-1 text-[9px] font-semibold text-[#8a5a20]">
                        needs tomorrow
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#eef2f6] pt-3">
          {alloc.segments.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-[11px] text-[#6b7a88]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#2f3a45]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STILL_YOURS_COLOR }} />
            Still yours
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default function Home() {
  const [workerId, setWorkerId] = useState(WORKERS[0].id);
  const [scale, setScale] = useState<"month" | "week" | "day">("day");
  const [added, setAdded] = useState<AddedExpense[]>([]);
  const [lastChange, setLastChange] = useState<{
    hours: number;
    before: number;
    after: number;
    amount: number;
  } | null>(null);

  const [amount, setAmount] = useState("48");
  const [category, setCategory] = useState<CategoryKey>("foodOut");
  const [description, setDescription] = useState("");

  const worker = WORKERS.find((w) => w.id === workerId) ?? WORKERS[0];

  const [cardBalance, setCardBalance] = useState(worker.card.balance);
  const [cardApr, setCardApr] = useState(worker.card.apr);
  const [cardPayment, setCardPayment] = useState(worker.card.payment);
  const [monthlyShifts, setMonthlyShifts] = useState(worker.shiftsPerMonth);

  const alloc = useAllocation(worker, added, cardBalance, cardApr, cardPayment, monthlyShifts);

  function selectWorker(id: string) {
    const next = WORKERS.find((w) => w.id === id);
    if (!next) return;
    setWorkerId(id);
    setAdded([]);
    setLastChange(null);
    setCardBalance(next.card.balance);
    setCardApr(next.card.apr);
    setCardPayment(next.card.payment);
    setMonthlyShifts(next.shiftsPerMonth);
  }

  function addExpense() {
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    const before = alloc.timeStarts;
    const hours = value / worker.netRate;
    setAdded((prev) => [...prev, { id: Date.now(), amount: value, category, description }]);
    setLastChange({
      hours,
      amount: value,
      before,
      after: worker.shiftStart + Math.min(alloc.committed + hours, alloc.shiftHours),
    });
    setDescription("");
  }

  const interestHours = alloc.interestMonthly / worker.netRate;
  const balanceHours = cardBalance / worker.netRate;
  const extraPayment = 200;
  // Hours reclaimed = a year of avoided interest on the extra principal, in working time.
  const reclaimedHours = (extraPayment * (cardApr / 100)) / worker.netRate;

  return (
    <div className="min-h-screen bg-[#fafbfd] font-[var(--font-inter)] text-[#2f3a45]">
      {/* Top bar */}
      <header className="relative overflow-hidden bg-[#0d5f57]">
        <div className="mx-auto max-w-[1200px] px-5 py-3 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
                <path d="M3 17 L12 3 L21 17 Z" fill="#7af1dc" fillOpacity="0.9" />
                <circle cx="12" cy="17" r="4" fill="#f9cc60" />
              </svg>
              <span className="font-[var(--font-urbanist)] text-lg font-bold tracking-tight text-white">
                LifePiece
              </span>
            </div>
            <p className="text-xs text-[#afecef]">
              What is each hour of this workday working for?
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-5 pb-16 pt-6 sm:px-10">
        {/* Worker switcher + scale tabs */}
        <div className="flex flex-col gap-4 rounded-[6px] border border-[#e3e9f0] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {WORKERS.map((w) => {
              const active = w.id === workerId;
              return (
                <button
                  key={w.id}
                  onClick={() => selectWorker(w.id)}
                  className={`flex items-center gap-2.5 rounded-full border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-[#17a08f] bg-[#d0f6f2]"
                      : "border-[#e3e9f0] bg-white hover:bg-[#f4f6fa]"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      active ? "bg-[#17a08f] text-white" : "bg-[#eef2f6] text-[#6b7a88]"
                    }`}
                  >
                    {w.initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight text-[#1b2630]">
                      {w.name}
                    </span>
                    <span className="block text-[11px] leading-tight text-[#6b7a88]">
                      {w.occupation} · {w.id}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 rounded-full bg-[#eef2f6] p-1">
            {(["month", "week", "day"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScale(s)}
                className={`rounded-full px-5 py-1.5 text-sm font-semibold capitalize transition-colors ${
                  scale === s ? "bg-[#005174] text-white" : "text-[#6b7a88] hover:text-[#1b2630]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Worker context strip */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-[#6b7a88]">
          <span>
            <strong className="font-semibold text-[#2f3a45]">{worker.name}</strong> · {worker.id}
          </span>
          <span>{worker.city}</span>
          <span>paid {worker.payType}</span>
          <span>{money(worker.netRate)}/hr net effective</span>
          <span>{worker.household}</span>
          <span>{worker.rentBurden}</span>
        </div>

        <div className="mt-6">
          {scale === "day" ? (
            <DayView
              worker={worker}
              alloc={alloc}
              added={added}
              onRemove={(id) => {
                setAdded((prev) => prev.filter((e) => e.id !== id));
                setLastChange(null);
              }}
              lastChange={lastChange}
            />
          ) : null}
          {scale === "week" ? <WeekView worker={worker} alloc={alloc} /> : null}
          {scale === "month" ? <MonthView worker={worker} alloc={alloc} /> : null}
        </div>

        {/* Controls */}
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {/* Add expense */}
          <div className="rounded-[6px] border border-[#e3e9f0] bg-[#fcf8ed] p-5">
            <h4 className="font-[var(--font-urbanist)] text-lg font-bold text-[#1b2630]">
              Add today&apos;s expense
            </h4>
            <p className="mt-1 text-sm text-[#6b7a88]">
              See what it costs in the time you are working right now.
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  Amount
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-28 rounded-[3px] border border-[#d7e0e8] bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-[#17a08f]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  Category
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryKey)}
                  className="rounded-[3px] border border-[#d7e0e8] bg-white px-3 py-2 text-sm outline-none focus:border-[#17a08f]"
                >
                  {CATEGORY_ORDER.filter((k) => k !== "interest").map((k) => (
                    <option key={k} value={k}>
                      {CATEGORIES[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-[140px] flex-1 flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  Description
                </span>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="optional"
                  className="w-full rounded-[3px] border border-[#d7e0e8] bg-white px-3 py-2 text-sm outline-none focus:border-[#17a08f]"
                />
              </label>
              <button
                onClick={addExpense}
                className="rounded-full bg-[#17a08f] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#005174]"
              >
                Add to today
              </button>
            </div>
            <p className="mt-3 text-xs text-[#93a2b0]">
              {money(parseFloat(amount) || 0)} ≈{" "}
              <strong className="text-[#2f3a45]">
                {formatHours((parseFloat(amount) || 0) / worker.netRate)}
              </strong>{" "}
              of work at {money(worker.netRate)}/hour net.
            </p>
          </div>

          {/* Card assumptions */}
          <div className="rounded-[6px] border border-[#e3e9f0] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <h4 className="font-[var(--font-urbanist)] text-lg font-bold text-[#1b2630]">
                Credit card
              </h4>
              <span className="rounded-full bg-[#e2d3ee] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#5c2f88]">
                synthetic demo data
              </span>
            </div>
            <p className="mt-1 text-sm text-[#6b7a88]">
              The hackathon datasets contain no card accounts. These values are invented and editable.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  Balance
                </span>
                <input
                  type="number"
                  value={cardBalance}
                  onChange={(e) => setCardBalance(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="rounded-[3px] border border-[#d7e0e8] px-3 py-2 text-sm tabular-nums outline-none focus:border-[#17a08f]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  APR %
                </span>
                <input
                  type="number"
                  step="0.1"
                  value={cardApr}
                  onChange={(e) => setCardApr(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="rounded-[3px] border border-[#d7e0e8] px-3 py-2 text-sm tabular-nums outline-none focus:border-[#17a08f]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                  Payment
                </span>
                <input
                  type="number"
                  value={cardPayment}
                  onChange={(e) => setCardPayment(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="rounded-[3px] border border-[#d7e0e8] px-3 py-2 text-sm tabular-nums outline-none focus:border-[#17a08f]"
                />
              </label>
            </div>

            <label className="mt-4 flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7a88]">
                Expected shifts this month · {monthlyShifts}
              </span>
              <input
                type="range"
                min="10"
                max="26"
                value={monthlyShifts}
                onChange={(e) => setMonthlyShifts(parseInt(e.target.value, 10))}
                className="accent-[#17a08f]"
              />
            </label>

            <dl className="mt-4 space-y-2 border-t border-[#eef2f6] pt-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#6b7a88]">Balance in working time</dt>
                <dd className="font-semibold tabular-nums text-[#1b2630]">
                  {money(cardBalance)} · {formatHours(balanceHours)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#6b7a88]">Interest this month</dt>
                <dd className="font-semibold tabular-nums text-[#8043b1]">
                  {money(Math.round(alloc.interestMonthly * 100) / 100)} · {formatHours(interestHours)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#6b7a88]">Utilization</dt>
                <dd className="font-semibold tabular-nums text-[#1b2630]">
                  {Math.round((cardBalance / worker.card.limit) * 100)}% of {money(worker.card.limit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#6b7a88]">Paying {money(extraPayment)} more</dt>
                <dd className="font-semibold tabular-nums text-[#0f7d70]">
                  reclaims {formatHours(reclaimedHours)} of your future
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <footer className="mt-8 border-t border-[#e3e9f0] pt-5 text-xs leading-relaxed text-[#93a2b0]">
          <p>
            <strong className="text-[#6b7a88]">Data provenance.</strong> Worker profiles, pay rates,
            shift lengths and recurring obligations are approximated from the hackathon datasets
            (workers.csv, daily_earnings.csv, recurring_obligations.csv, transactions.csv). Shift
            start times are a demo assumption derived from shift type — the datasets contain no clock
            times. &ldquo;Today&rdquo; is pinned to June 17, 2026 because the data covers April–June
            2026. All credit-card values are synthetic. Effective net hourly rate = historical net
            earnings ÷ historical hours worked.
          </p>
          <p className="mt-2">
            Independent hackathon prototype. Not affiliated with ZayZoon.
          </p>
        </footer>
      </main>
    </div>
  );
}
