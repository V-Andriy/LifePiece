"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
} from "lucide-react";

import { buildLifePieceViewModel } from "../adapters/mockEngine";
import { CATEGORY_ORDER, CATEGORY_REGISTRY } from "../mock/categories";
import {
  DEFAULT_WORKER_ID,
  DEMO_NOW,
  getDemoWorker,
} from "../mock/dataset";
import type {
  AddedExpense,
  AllocationSlice,
  Assumptions,
  CategoryRowViewModel,
  Scale,
  SpendCategory,
} from "../types";
import {
  addDays,
  addMonths,
  formatClock,
  formatMoney,
  formatShortDate,
  formatWorkTime,
  startOfWeek,
} from "../utils/format";
import { BrandShapes, ProvenanceDot, SectionTitle } from "./shared";
import { DayView, MonthView, WeekView } from "./views";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const TODAY_KEY = DEMO_NOW.slice(0, 10);

function defaultAssumptions(workerId: string): Assumptions {
  const worker = getDemoWorker(workerId);
  const monthHours = worker.shifts
    .filter((s) => s.work_date.startsWith("2026-06"))
    .reduce((sum, s) => sum + s.hours_worked, 0);
  return {
    monthlyWorkHours: Math.round(monthHours * 10) / 10,
    cardBalanceCad: worker.card.current_balance_cad,
    aprPercent: worker.card.apr_percent,
    plannedCardPaymentCad: worker.card.planned_payment_cad,
    extraCardPaymentCad: 0,
    whatIfPurchaseCad: 48,
    whatIfCategory: "food_out",
  };
}

interface AddSnapshot {
  label: string;
  amountCad: number;
  hours: number;
  beforeMinute: number | null;
  beforeStillYours: number;
}

export function LifePieceApp() {
  const [workerId, setWorkerId] = useState(DEFAULT_WORKER_ID);
  const [scale, setScale] = useState<Scale>("day");
  const [anchorDate, setAnchorDate] = useState(TODAY_KEY);
  const [assumptions, setAssumptions] = useState<Assumptions>(() =>
    defaultAssumptions(DEFAULT_WORKER_ID)
  );
  const [addedExpenses, setAddedExpenses] = useState<AddedExpense[]>([]);
  const [drillKey, setDrillKey] = useState<SpendCategory | null>(null);
  const [lastAdd, setLastAdd] = useState<AddSnapshot | null>(null);

  const [amountInput, setAmountInput] = useState("48");
  const [categoryInput, setCategoryInput] = useState<SpendCategory>("food_out");
  const [descriptionInput, setDescriptionInput] = useState("");

  const vm = useMemo(
    () =>
      buildLifePieceViewModel({
        workerId,
        scale,
        anchorDate,
        now: DEMO_NOW,
        assumptions,
        addedExpenses,
      }),
    [workerId, scale, anchorDate, assumptions, addedExpenses]
  );

  function switchWorker(id: string) {
    setWorkerId(id);
    setAssumptions(defaultAssumptions(id));
    setAddedExpenses([]);
    setLastAdd(null);
    setDrillKey(null);
  }

  function step(direction: 1 | -1) {
    if (scale === "month") setAnchorDate(addMonths(anchorDate, direction));
    else if (scale === "week") setAnchorDate(addDays(anchorDate, 7 * direction));
    else setAnchorDate(addDays(anchorDate, direction));
  }

  function handleAddExpense() {
    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const shift = vm.day.shift;
    setLastAdd({
      label: descriptionInput.trim() || CATEGORY_REGISTRY[categoryInput].label,
      amountCad: amount,
      hours: amount / vm.worker.netHourlyRate,
      beforeMinute: shift?.timeStartsAtMinute ?? null,
      beforeStillYours: shift?.stillYoursHours ?? 0,
    });
    setAddedExpenses((prev) => [
      ...prev,
      {
        id: `add-${Date.now()}`,
        dateKey: vm.day.dateKey,
        amountCad: amount,
        category: categoryInput,
        description: descriptionInput,
      },
    ]);
    setDescriptionInput("");
  }

  function removeAdded(id: string) {
    setAddedExpenses((prev) => prev.filter((e) => e.id !== id));
    setLastAdd(null);
  }

  const drillRow = drillKey
    ? (vm.categories.find((c) => c.key === drillKey) ?? null)
    : null;

  function onSelectSlice(slice: AllocationSlice) {
    if (slice.key === "still-yours" || slice.key === "interest") return;
    const key = slice.categoryKey ?? (slice.key as SpendCategory);
    if (key && vm.categories.some((c) => c.key === key)) setDrillKey(key);
  }

  const periodLabel =
    scale === "month"
      ? vm.month.monthLabel
      : scale === "week"
        ? `Week of ${formatShortDate(startOfWeek(anchorDate))}`
        : vm.day.dateLabel;

  return (
    <div className="flex min-h-full flex-col">
      {/* Top bar */}
      <header className="bg-[var(--brand-ink)] text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-3 lg:px-10">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-full bg-[var(--brand-teal)]"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none">
                <path d="M4 5 L13 12 L4 19 Z" fill="#fafbfd" fillOpacity="0.9" />
                <path d="M13 5 L20 12 L13 19 Z" fill="#7af1dc" fillOpacity="0.7" />
              </svg>
            </span>
            <div>
              <div className="font-heading text-[18px] leading-none font-bold">
                LifePiece
              </div>
              <div className="text-[11px] text-white/60">
                What is each hour of this workday working for?
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="lp-pill bg-white/10 text-[11px] text-white">
              Demo date {formatShortDate(TODAY_KEY)}, {formatClock(11 * 60 + 20)}
            </Badge>
          </div>
        </div>
      </header>

      {/* Worker switcher */}
      <section className="relative overflow-hidden bg-[var(--brand-cream)]">
        <BrandShapes className="top-[-80px] right-[-40px] h-[320px] w-[320px]" />
        <div className="relative mx-auto max-w-[1200px] px-5 py-5 lg:px-10">
          <div className="flex flex-wrap items-center gap-2">
            {vm.workers.map((w) => {
              const active = w.workerId === vm.worker.workerId;
              return (
                <button
                  key={w.workerId}
                  type="button"
                  onClick={() => switchWorker(w.workerId)}
                  className={cn(
                    "lp-pill flex items-center gap-2 border py-1.5 pr-4 pl-1.5 text-left transition-colors",
                    active
                      ? "border-transparent bg-[var(--brand-deep)] text-white"
                      : "border-black/12 bg-white/70 hover:bg-white"
                  )}
                >
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white"
                    style={{ background: w.accent }}
                  >
                    {w.initials}
                  </span>
                  <span>
                    <span className="block text-[13px] leading-tight font-semibold">
                      {w.displayName}
                    </span>
                    <span
                      className={cn(
                        "block text-[11px] leading-tight",
                        active ? "text-white/70" : "text-black/50"
                      )}
                    >
                      {w.occupation} · {w.workerId}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 max-w-3xl text-[13px] text-black/65">
            <strong className="text-[var(--brand-ink)]">
              {vm.worker.displayName}
            </strong>{" "}
            — {vm.worker.occupation}, {vm.worker.city} · paid{" "}
            {vm.worker.payType} · household of {vm.worker.householdSize} with{" "}
            {vm.worker.dependents} dependent
            {vm.worker.dependents === 1 ? "" : "s"} · {vm.worker.tenureMonths}{" "}
            months tenure · {vm.worker.rentBurdenBand} rent burden · worker ID{" "}
            {vm.worker.workerId}. {vm.worker.blurb}
          </p>
        </div>
      </section>

      {/* Controls */}
      <div className="sticky top-0 z-30 border-y border-black/10 bg-[var(--brand-page)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-2.5 lg:px-10">
          <div className="flex items-center gap-1 rounded-full bg-white p-1 ring-1 ring-black/10">
            {(["month", "week", "day"] as Scale[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                className={cn(
                  "lp-pill px-4 py-1.5 text-[13px] font-semibold capitalize transition-colors",
                  scale === s
                    ? "bg-[var(--brand-teal)] text-white"
                    : "text-black/60 hover:bg-[var(--brand-hover)]"
                )}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              className="lp-pill"
              aria-label="Previous period"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </Button>
            <span className="font-heading min-w-[190px] text-center text-[15px] font-bold text-[var(--brand-ink)]">
              {periodLabel}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              className="lp-pill"
              aria-label="Next period"
              onClick={() => step(1)}
            >
              <ChevronRight />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="lp-pill"
              onClick={() => setAnchorDate(TODAY_KEY)}
            >
              <CalendarDays /> Today
            </Button>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-6 lg:px-10 lg:py-8">
        {scale === "day" && (
          <DayView
            vm={vm}
            onSelectSlice={onSelectSlice}
            onRemoveAdded={removeAdded}
          />
        )}
        {scale === "week" && (
          <WeekView
            vm={vm}
            onSelectSlice={onSelectSlice}
            onOpenDay={(key) => {
              setAnchorDate(key);
              setScale("day");
            }}
          />
        )}
        {scale === "month" && (
          <MonthView
            vm={vm}
            onSelectSlice={onSelectSlice}
            onOpenDay={(key) => {
              setAnchorDate(key);
              setScale("day");
            }}
          />
        )}

        {/* Add expense + before/after */}
        <section
          id="expense-demo"
          className="mt-8 grid scroll-mt-24 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        >
          <div className="lp-surface bg-white p-5 ring-1 ring-black/10">
            <SectionTitle hint="Lands on the day you are viewing">
              {vm.day.dateKey === TODAY_KEY
                ? "Add today's expense"
                : `Add an expense to ${formatShortDate(vm.day.dateKey)}`}
            </SectionTitle>
            <div className="grid gap-3 sm:grid-cols-[110px_1fr]">
              <div>
                <Label htmlFor="lp-amount" className="text-[12px]">
                  Amount (CAD)
                </Label>
                <Input
                  id="lp-amount"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="lp-desc" className="text-[12px]">
                  Description (optional)
                </Label>
                <Input
                  id="lp-desc"
                  value={descriptionInput}
                  placeholder="Groceries at FreshCo"
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="mt-3">
              <Label className="text-[12px]">Category</Label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CATEGORY_ORDER.map((key) => {
                  const meta = CATEGORY_REGISTRY[key];
                  const active = categoryInput === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategoryInput(key)}
                      className={cn(
                        "lp-pill flex items-center gap-1.5 border px-2.5 py-1 text-[12px] transition-colors",
                        active
                          ? "border-[var(--brand-ink)] bg-[var(--brand-ink)] text-white"
                          : "border-black/12 hover:bg-[var(--brand-hover)]"
                      )}
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{ background: meta.color }}
                      />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                className="lp-pill bg-[var(--brand-mint)] text-[var(--brand-ink)] hover:bg-[#5fd8c9]"
                size="lg"
                onClick={handleAddExpense}
              >
                <Plus /> Add to {formatShortDate(vm.day.dateKey)}
              </Button>
              <span className="text-[13px] text-black/60">
                {Number(amountInput) > 0
                  ? `${formatMoney(Number(amountInput))} costs ${formatWorkTime(
                      Number(amountInput) / vm.worker.netHourlyRate
                    )} of your work.`
                  : "Enter an amount to see its cost in time."}
              </span>
            </div>
          </div>

          <div
            className={cn(
              "lp-surface p-5 ring-1",
              lastAdd
                ? "bg-[var(--brand-cream)] ring-[#f7d991]"
                : "bg-white ring-black/10"
            )}
          >
            <SectionTitle>Before and after</SectionTitle>
            {lastAdd ? (
              <div className="space-y-3">
                <p className="text-[15px]">
                  <strong>{lastAdd.label}</strong> —{" "}
                  {formatMoney(lastAdd.amountCad)}. This purchase costs{" "}
                  <strong>{formatWorkTime(lastAdd.hours)}</strong>.
                </p>
                <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                  <BeforeAfterCard
                    caption="Before"
                    time={
                      lastAdd.beforeMinute !== null
                        ? formatClock(lastAdd.beforeMinute)
                        : "Fully claimed"
                    }
                    still={formatWorkTime(lastAdd.beforeStillYours)}
                  />
                  <ArrowRight className="mx-auto size-5 text-black/40" />
                  <BeforeAfterCard
                    caption="After"
                    highlight
                    time={
                      vm.day.shift?.timeStartsAtMinute != null
                        ? formatClock(vm.day.shift.timeStartsAtMinute)
                        : "Fully claimed"
                    }
                    still={formatWorkTime(vm.day.shift?.stillYoursHours ?? 0)}
                  />
                </div>
                {(vm.day.shift?.overflowHours ?? 0) > 0 && vm.day.nextShift && (
                  <p className="text-[13px] text-[var(--brand-purple)]">
                    {formatWorkTime(vm.day.shift!.overflowHours)} of your next
                    shift on {formatShortDate(vm.day.nextShift.dateKey)} is
                    already claimed.
                  </p>
                )}
                <p className="text-[12px] text-black/55">
                  Is it worth {formatWorkTime(lastAdd.hours)} of your life to
                  you? The decision stays yours.
                </p>
              </div>
            ) : (
              <p className="text-[14px] text-black/60">
                Add an expense to see exactly how much of today&apos;s shift it
                claims and how your &ldquo;time starts at&rdquo; moment moves.
              </p>
            )}
          </div>
        </section>

        {/* Categories */}
        <section className="mt-8 lp-surface bg-white p-5 ring-1 ring-black/10">
          <SectionTitle hint="Click any row for its history in hours">
            Where this month&apos;s hours go
          </SectionTitle>
          <ul className="space-y-1.5">
            {vm.categories.map((row) => {
              const pct =
                vm.projectedMonthlyHours > 0
                  ? (row.monthlyHours / vm.projectedMonthlyHours) * 100
                  : 0;
              return (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => setDrillKey(row.key)}
                    className="lp-surface flex w-full items-center gap-3 px-2 py-2 text-left transition-colors hover:bg-[var(--brand-hover)]"
                  >
                    <span
                      className="size-3.5 shrink-0 rounded-[3px]"
                      style={{ background: row.color }}
                    />
                    <span className="w-[150px] shrink-0 truncate text-[13px] font-semibold">
                      {row.label}
                    </span>
                    <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-[3px] bg-black/5">
                      <span
                        className="block h-full rounded-[3px]"
                        style={{
                          width: `${Math.min(pct, 100)}%`,
                          background: row.color,
                        }}
                      />
                    </span>
                    <span className="w-[86px] shrink-0 text-right font-mono text-[12px] tabular-nums">
                      {formatWorkTime(row.monthlyHours)}
                    </span>
                    <span className="hidden w-[80px] shrink-0 text-right font-mono text-[12px] tabular-nums text-black/55 sm:block">
                      {formatMoney(row.monthlyAmountCad, false)}
                    </span>
                    <ProvenanceDot provenance={row.provenance} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Card + assumptions */}
        <section className="mt-8 grid gap-5 lg:grid-cols-2">
          <CardSimulator vm={vm} assumptions={assumptions} setAssumptions={setAssumptions} />
          <AssumptionsEditor
            vm={vm}
            assumptions={assumptions}
            setAssumptions={setAssumptions}
            onReset={() => setAssumptions(defaultAssumptions(workerId))}
            onCommitPurchase={() => {
              setAmountInput(String(assumptions.whatIfPurchaseCad));
              setCategoryInput(assumptions.whatIfCategory);
              setLastAdd({
                label: CATEGORY_REGISTRY[assumptions.whatIfCategory].label,
                amountCad: assumptions.whatIfPurchaseCad,
                hours: vm.whatIfHours,
                beforeMinute: vm.day.shift?.timeStartsAtMinute ?? null,
                beforeStillYours: vm.day.shift?.stillYoursHours ?? 0,
              });
              setAddedExpenses((prev) => [
                ...prev,
                {
                  id: `add-${Date.now()}`,
                  dateKey: vm.day.dateKey,
                  amountCad: assumptions.whatIfPurchaseCad,
                  category: assumptions.whatIfCategory,
                  description: "",
                },
              ]);
            }}
          />
        </section>

        {/* Provenance */}
        <section className="lp-surface mt-8 bg-[var(--brand-hover)] p-5 ring-1 ring-black/10">
          <SectionTitle>How this is calculated</SectionTitle>
          <ul className="grid gap-2 text-[13px] sm:grid-cols-2">
            {vm.notes.map((n) => (
              <li key={n.label} className="flex items-center gap-2">
                <ProvenanceDot provenance={n.provenance} />
                <span>{n.label}</span>
                <span className="text-black/45">— {n.provenance}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-black/55">
            Every hour figure is the dollar amount divided by this worker&apos;s
            effective net hourly rate ({formatMoney(vm.worker.netHourlyRate)}/h
            = net earnings ÷ hours worked). Shift start times are derived from
            shift type because the dataset records no clock times. Credit-card
            records are synthetic.
          </p>
        </section>
      </main>

      <footer className="mt-6 bg-[var(--brand-ink)] py-6 text-white/60">
        <div className="mx-auto max-w-[1200px] px-5 text-[12px] lg:px-10">
          LifePiece — every dollar costs a piece of someone&apos;s life.
          Independent hackathon prototype. Not affiliated with ZayZoon.
          Anonymized and synthetic demo data only.
        </div>
      </footer>

      <CategoryDrillDown
        row={drillRow}
        rate={vm.worker.netHourlyRate}
        onClose={() => setDrillKey(null)}
      />
    </div>
  );
}

function BeforeAfterCard({
  caption,
  time,
  still,
  highlight,
}: {
  caption: string;
  time: string;
  still: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "lp-surface px-3 py-2 ring-1",
        highlight
          ? "bg-[var(--brand-deep)] text-white ring-transparent"
          : "bg-white ring-black/10"
      )}
    >
      <div className="text-[11px] tracking-[0.06em] uppercase opacity-70">
        {caption}
      </div>
      <div className="font-heading text-[20px] leading-tight font-bold">
        {time}
      </div>
      <div className="text-[12px] opacity-80">{still} still yours</div>
    </div>
  );
}

function CardSimulator({
  vm,
  assumptions,
  setAssumptions,
}: {
  vm: ReturnType<typeof buildLifePieceViewModel>;
  assumptions: Assumptions;
  setAssumptions: (next: Assumptions) => void;
}) {
  const { card } = vm;
  return (
    <div className="lp-surface bg-white p-5 ring-1 ring-black/10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-heading text-[18px] font-bold text-[var(--brand-ink)]">
          Credit card in working time
        </h3>
        <Badge className="lp-pill bg-[#f1e6f8] text-[11px] text-[var(--brand-purple)]">
          Synthetic demo data
        </Badge>
      </div>
      <p className="text-[12px] text-black/55">
        {card.providerLabel} ···· {card.lastFour} · limit{" "}
        {formatMoney(card.creditLimitCad, false)} · utilization{" "}
        {card.utilizationPercent.toFixed(0)}% · statement{" "}
        {formatMoney(card.statementBalanceCad)} · minimum{" "}
        {formatMoney(card.minimumPaymentCad)} · due {card.paymentDueDate}
      </p>

      <div className="mt-4 space-y-2.5">
        <ClaimRow
          label="Balance"
          money={formatMoney(card.balanceCad)}
          time={formatWorkTime(card.principalHours)}
          color="#8043b1"
        />
        <ClaimRow
          label="Estimated monthly interest"
          money={formatMoney(card.monthlyInterestCad)}
          time={formatWorkTime(card.interestHours)}
          color="#e47267"
        />
        <ClaimRow
          label="Planned payment this month"
          money={formatMoney(card.plannedPaymentCad)}
          time={formatWorkTime(card.plannedPaymentCad / vm.worker.netHourlyRate)}
          color="#005174"
        />
      </div>

      <div className="lp-surface mt-4 bg-[#d0f6f2] p-4 ring-1 ring-[#49d4c4]/60">
        <Label className="text-[12px]">
          Additional payment: {formatMoney(assumptions.extraCardPaymentCad, false)}
        </Label>
        <Slider
          className="mt-3"
          min={0}
          max={Math.max(500, Math.round(card.balanceCad))}
          step={10}
          value={[assumptions.extraCardPaymentCad]}
          onValueChange={([v]) =>
            setAssumptions({ ...assumptions, extraCardPaymentCad: v })
          }
        />
        <p className="font-heading mt-3 text-[17px] font-bold text-[var(--brand-teal-deep)]">
          Reclaims {formatWorkTime(card.reclaimedHours)} from your future
        </p>
        <p className="text-[12px] text-black/60">
          Interest over the next twelve months that you would no longer work
          for.
        </p>
      </div>
    </div>
  );
}

function ClaimRow({
  label,
  money,
  time,
  color,
}: {
  label: string;
  money: string;
  time: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="size-3 shrink-0 rounded-[3px]"
        style={{ background: color }}
      />
      <span className="min-w-0 flex-1 truncate text-[13px]">{label}</span>
      <span className="font-mono text-[13px] tabular-nums">{money}</span>
      <span className="font-heading w-[92px] text-right text-[14px] font-bold text-[var(--brand-ink)]">
        {time}
      </span>
    </div>
  );
}

function AssumptionsEditor({
  vm,
  assumptions,
  setAssumptions,
  onReset,
  onCommitPurchase,
}: {
  vm: ReturnType<typeof buildLifePieceViewModel>;
  assumptions: Assumptions;
  setAssumptions: (next: Assumptions) => void;
  onReset: () => void;
  onCommitPurchase: () => void;
}) {
  return (
    <div className="lp-surface bg-white p-5 ring-1 ring-black/10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-heading text-[18px] font-bold text-[var(--brand-ink)]">
          Demo assumptions
        </h3>
        <Button variant="outline" size="sm" className="lp-pill" onClick={onReset}>
          <RotateCcw /> Reset to dataset
        </Button>
      </div>

      <SliderRow
        label="Expected work hours this month"
        value={formatWorkTime(assumptions.monthlyWorkHours)}
        min={60}
        max={260}
        step={1}
        current={assumptions.monthlyWorkHours}
        onChange={(v) => setAssumptions({ ...assumptions, monthlyWorkHours: v })}
      />
      <SliderRow
        label="Card balance"
        value={formatMoney(assumptions.cardBalanceCad, false)}
        min={0}
        max={8000}
        step={20}
        current={assumptions.cardBalanceCad}
        onChange={(v) => setAssumptions({ ...assumptions, cardBalanceCad: v })}
      />
      <SliderRow
        label="APR"
        value={`${assumptions.aprPercent.toFixed(2)}%`}
        min={0}
        max={36}
        step={0.25}
        current={assumptions.aprPercent}
        onChange={(v) => setAssumptions({ ...assumptions, aprPercent: v })}
      />
      <SliderRow
        label="Planned card payment"
        value={formatMoney(assumptions.plannedCardPaymentCad, false)}
        min={0}
        max={1200}
        step={10}
        current={assumptions.plannedCardPaymentCad}
        onChange={(v) =>
          setAssumptions({ ...assumptions, plannedCardPaymentCad: v })
        }
      />
      <SliderRow
        label="What-if purchase"
        value={formatMoney(assumptions.whatIfPurchaseCad, false)}
        min={5}
        max={800}
        step={1}
        current={assumptions.whatIfPurchaseCad}
        onChange={(v) => setAssumptions({ ...assumptions, whatIfPurchaseCad: v })}
      />
      <div className="mt-2">
        <Label className="text-[12px]">What-if category</Label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {(["food_out", "groceries", "transit", "entertainment", "clothing", "misc"] as SpendCategory[]).map(
            (key) => {
              const meta = CATEGORY_REGISTRY[key];
              const active = assumptions.whatIfCategory === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setAssumptions({ ...assumptions, whatIfCategory: key })
                  }
                  className={cn(
                    "lp-pill border px-2.5 py-1 text-[12px]",
                    active
                      ? "border-[var(--brand-ink)] bg-[var(--brand-ink)] text-white"
                      : "border-black/12 hover:bg-[var(--brand-hover)]"
                  )}
                >
                  {meta.label}
                </button>
              );
            }
          )}
        </div>
      </div>

      <div className="lp-surface mt-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--brand-cream)] p-4 ring-1 ring-[#f7d991]">
        <div>
          <div className="font-heading text-[17px] font-bold text-[var(--brand-ink)]">
            {formatMoney(assumptions.whatIfPurchaseCad, false)} ={" "}
            {formatWorkTime(vm.whatIfHours)} of work
          </div>
          <div className="text-[12px] text-black/60">
            At {formatMoney(vm.worker.netHourlyRate)} net per hour.
          </div>
        </div>
        <Button className="lp-pill" size="lg" onClick={onCommitPurchase}>
          Add to {formatShortDate(vm.day.dateKey)}
        </Button>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  current,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  current: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-[12px]">{label}</Label>
        <span className="font-mono text-[12px] tabular-nums text-black/70">
          {value}
        </span>
      </div>
      <Slider
        className="mt-2"
        min={min}
        max={max}
        step={step}
        value={[current]}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  );
}

function CategoryDrillDown({
  row,
  rate,
  onClose,
}: {
  row: CategoryRowViewModel | null;
  rate: number;
  onClose: () => void;
}) {
  const maxTrend = row
    ? Math.max(...row.trend.map((t) => t.hours), row.monthlyHours, 1)
    : 1;
  return (
    <Sheet open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {row && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2 text-[18px]">
                <span
                  className="size-3.5 rounded-[3px]"
                  style={{ background: row.color }}
                />
                {row.label}
              </SheetTitle>
              <SheetDescription>
                This month: {formatWorkTime(row.monthlyHours)} · Previous month:{" "}
                {formatWorkTime(row.previousMonthHours)} · Three-month average:{" "}
                {formatWorkTime(row.threeMonthAverageHours)}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-5 px-4 pb-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  className="lp-pill text-[11px]"
                  style={{
                    background: row.essential ? "#d0f6f2" : "#f8edd3",
                    color: "#1b2630",
                  }}
                >
                  {row.essential ? "Essential" : "Discretionary"}
                </Badge>
                <Badge className="lp-pill bg-white text-[11px] text-black/60 ring-1 ring-black/10">
                  {formatMoney(row.monthlyAmountCad)} this month
                </Badge>
                <span className="flex items-center gap-1.5 text-[11px] text-black/55">
                  <ProvenanceDot provenance={row.provenance} /> {row.provenance}
                </span>
              </div>

              <div>
                <div className="mb-2 text-[12px] font-semibold tracking-[0.06em] uppercase text-black/55">
                  Working hours by month
                </div>
                <div className="space-y-2">
                  {row.trend.map((t) => (
                    <div key={t.label} className="flex items-center gap-2">
                      <span className="w-[46px] shrink-0 text-[12px]">
                        {t.label}
                      </span>
                      <span className="h-6 min-w-0 flex-1 overflow-hidden rounded-[3px] bg-black/5">
                        <span
                          className="block h-full rounded-[3px]"
                          style={{
                            width: `${(t.hours / maxTrend) * 100}%`,
                            background: row.color,
                          }}
                        />
                      </span>
                      <span className="w-[76px] shrink-0 text-right font-mono text-[12px] tabular-nums">
                        {formatWorkTime(t.hours)}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-black/55">
                  Change vs previous month:{" "}
                  {formatWorkTime(row.monthlyHours - row.previousMonthHours)}
                </p>
              </div>

              <div>
                <div className="mb-2 text-[12px] font-semibold tracking-[0.06em] uppercase text-black/55">
                  Transactions this month
                </div>
                {row.transactions.length === 0 ? (
                  <p className="text-[13px] text-black/55">
                    No individual transactions recorded in this category this
                    month. The monthly figure comes from this worker&apos;s
                    recurring obligations and projected average.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {row.transactions.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-baseline justify-between gap-2 border-b border-black/[0.06] pb-1.5 text-[13px]"
                      >
                        <span className="min-w-0 truncate">
                          {t.label}
                          <span className="text-black/45">
                            {" "}
                            · {formatShortDate(t.dateKey)}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[12px] tabular-nums">
                          {formatMoney(t.amountCad)} ·{" "}
                          <strong>{formatWorkTime(t.hours)}</strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="text-[12px] text-black/55">
                Hours are dollars ÷ {formatMoney(rate)} net per hour. No
                judgment here — just the time each choice asked of you.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
