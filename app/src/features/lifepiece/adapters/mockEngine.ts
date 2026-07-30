/**
 * Mock LifePiece calculation adapter.
 *
 * This is the ONLY place financial math happens. Components consume the
 * `LifePieceViewModel` it returns and never touch fixtures. To drop in the real
 * engine, provide another `LifePieceEngine` implementation and swap
 * `buildLifePieceViewModel` below.
 *
 * Model:
 *   effectiveNetHourlyRate = historical net earnings / historical hours worked
 *   expenseWorkHours       = amount / effectiveNetHourlyRate
 *   requiredMonthlyHours   = sum of projected category work hours + card interest
 *   timeStillYours         = projectedMonthlyWorkHours - requiredMonthlyHours
 *   monthlyCardInterest    = balance * (apr / 100) / 12
 *
 * A shift's allocation is its proportional share of the month's requirement
 * (shiftHours / projectedMonthlyHours), so blocks stay comparable at every scale.
 */

import {
  CATEGORY_REGISTRY,
  INTEREST_COLOR,
  STILL_YOURS_COLOR,
  type CategoryMeta,
} from "../mock/categories";
import { DEMO_WORKERS, getDemoWorker, type DemoWorker } from "../mock/dataset";
import type {
  AddedExpense,
  AllocationSlice,
  CardViewModel,
  CategoryRowViewModel,
  DayViewModel,
  LifePieceAdapterInput,
  LifePieceEngine,
  LifePieceViewModel,
  MonthDayViewModel,
  MonthViewModel,
  ShiftPiece,
  ShiftType,
  ShiftViewModel,
  SpendCategory,
  WeekViewModel,
  WorkerOption,
} from "../types";
import {
  addDays,
  addMonths,
  daysInMonth,
  formatLongDate,
  formatMonthLabel,
  parseDateKey,
  startOfMonth,
  startOfWeek,
  toDateKey,
} from "../utils/format";

/**
 * DEMO ASSUMPTION: `daily_earnings.csv` has no shift start times, so start times
 * are derived from `shift_type`. A split shift is worked in two parts (60% / 40%)
 * separated by a 3-hour unpaid mid-day gap.
 */
const SHIFT_START_MINUTE: Record<ShiftType, number> = {
  day: 7 * 60 + 30,
  evening: 15 * 60,
  night: 22 * 60 + 30,
  split: 6 * 60 + 30,
};
const SPLIT_FIRST_SHARE = 0.6;
const SPLIT_GAP_MINUTES = 180;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

/** Clock pieces for a shift, handling split gaps and past-midnight overflow. */
function buildPieces(
  dateKey: string,
  shiftType: ShiftType,
  hours: number
): { pieces: ShiftPiece[]; endMinuteOfDay: number; breakMinutes: number } {
  const start = SHIFT_START_MINUTE[shiftType];
  const spans: { startMinute: number; minutes: number }[] = [];
  let breakMinutes = 0;

  if (shiftType === "split") {
    const firstMinutes = Math.round(hours * 60 * SPLIT_FIRST_SHARE);
    const secondMinutes = Math.round(hours * 60) - firstMinutes;
    spans.push({ startMinute: start, minutes: firstMinutes });
    spans.push({
      startMinute: start + firstMinutes + SPLIT_GAP_MINUTES,
      minutes: secondMinutes,
    });
    breakMinutes = SPLIT_GAP_MINUTES;
  } else {
    spans.push({ startMinute: start, minutes: Math.round(hours * 60) });
  }

  const pieces: ShiftPiece[] = [];
  let worked = 0;
  for (const span of spans) {
    let cursor = span.startMinute;
    let remaining = span.minutes;
    while (remaining > 0) {
      const dayIndex = Math.floor(cursor / 1440);
      const minuteInDay = cursor % 1440;
      const room = 1440 - minuteInDay;
      const chunk = Math.min(remaining, room);
      pieces.push({
        dateKey: addDays(dateKey, dayIndex),
        startMinuteOfDay: minuteInDay,
        endMinuteOfDay: minuteInDay + chunk,
        workedFromHours: worked / 60,
        workedToHours: (worked + chunk) / 60,
        isContinuation: dayIndex > 0,
      });
      worked += chunk;
      remaining -= chunk;
      cursor += chunk;
    }
  }

  const last = spans[spans.length - 1];
  return {
    pieces,
    endMinuteOfDay: last.startMinute + last.minutes,
    breakMinutes,
  };
}

/** Maps a number of worked hours onto the shift's real clock time. */
function workedHoursToClock(
  pieces: ShiftPiece[],
  workedHours: number
): number | null {
  for (const piece of pieces) {
    if (
      workedHours >= piece.workedFromHours - 1e-9 &&
      workedHours <= piece.workedToHours + 1e-9
    ) {
      const into = (workedHours - piece.workedFromHours) * 60;
      return piece.startMinuteOfDay + into;
    }
  }
  return null;
}

interface MonthlyPlan {
  categories: {
    meta: CategoryMeta;
    amountCad: number;
    hours: number;
    provenance: "dataset" | "demo-assumption" | "synthetic";
  }[];
  interestCad: number;
  interestHours: number;
  requiredHours: number;
  essentialsHours: number;
  pastPurchaseHours: number;
}

function buildMonthlyPlan(
  worker: DemoWorker,
  rate: number,
  interestCad: number,
  plannedCardPaymentCad: number
): MonthlyPlan {
  const amounts = new Map<
    SpendCategory,
    {
      amount: number;
      provenance: "dataset" | "demo-assumption" | "synthetic";
    }
  >();

  // Recurring obligations are dataset facts.
  for (const o of worker.obligations) {
    const prev = amounts.get(o.category);
    amounts.set(o.category, {
      amount: (prev?.amount ?? 0) + o.amount_cad,
      provenance: "dataset",
    });
  }
  // Variable spend is a projected monthly average (demo assumption).
  for (const [key, amount] of Object.entries(worker.variableMonthly)) {
    if (!amount) continue;
    const cat = key as SpendCategory;
    const prev = amounts.get(cat);
    amounts.set(cat, {
      amount: (prev?.amount ?? 0) + amount,
      provenance: prev?.provenance === "dataset" ? "dataset" : "demo-assumption",
    });
  }

  // The card account is synthetic, but a planned principal payment is still a
  // real claim on this month's work in the demo. Keeping it separate from
  // interest lets the UI show the two costs independently.
  if (plannedCardPaymentCad > 0) {
    const prev = amounts.get("debt_payment");
    amounts.set("debt_payment", {
      amount: (prev?.amount ?? 0) + plannedCardPaymentCad,
      provenance: "synthetic",
    });
  }

  const categories = Array.from(amounts.entries())
    .map(([key, value]) => ({
      meta: CATEGORY_REGISTRY[key],
      amountCad: round2(value.amount),
      hours: value.amount / rate,
      provenance: value.provenance,
    }))
    .sort((a, b) => a.meta.order - b.meta.order);

  const interestHours = interestCad / rate;
  const requiredHours =
    categories.reduce((sum, c) => sum + c.hours, 0) + interestHours;
  const essentialsHours = categories
    .filter((c) => c.meta.group === "housing" || c.meta.group === "essentials")
    .reduce((sum, c) => sum + c.hours, 0);
  const pastPurchaseHours = categories
    .filter((c) => c.meta.group === "past-purchases")
    .reduce((sum, c) => sum + c.hours, 0);

  return {
    categories,
    interestCad,
    interestHours,
    requiredHours,
    essentialsHours,
    pastPurchaseHours,
  };
}

function buildShift(
  worker: DemoWorker,
  dateKey: string,
  shiftType: ShiftType,
  hours: number,
  netPayCad: number,
  plan: MonthlyPlan,
  monthHours: number,
  rate: number,
  addedExpenses: AddedExpense[],
  todayKey: string
): ShiftViewModel {
  const { pieces, endMinuteOfDay, breakMinutes } = buildPieces(
    dateKey,
    shiftType,
    hours
  );
  const share = monthHours > 0 ? hours / monthHours : 0;

  const slices: AllocationSlice[] = [];
  let cursor = 0;
  const push = (
    key: string,
    categoryKey: SpendCategory | undefined,
    label: string,
    color: string,
    group: AllocationSlice["group"],
    sliceHours: number,
    amountCad: number,
    provenance: AllocationSlice["provenance"],
    addedExpenseId?: string
  ) => {
    if (sliceHours <= 0.0005) return;
    slices.push({
      key,
      categoryKey,
      label,
      color,
      group,
      hours: sliceHours,
      amountCad: round2(amountCad),
      fromHours: cursor,
      toHours: cursor + sliceHours,
      provenance,
      addedExpenseId,
    });
    cursor += sliceHours;
  };

  for (const c of plan.categories) {
    push(
      c.meta.key,
      c.meta.key,
      c.meta.label,
      c.meta.color,
      c.meta.group,
      c.hours * share,
      c.amountCad * share,
      c.provenance
    );
  }
  push(
    "interest",
    undefined,
    "Card interest",
    INTEREST_COLOR,
    "interest",
    plan.interestHours * share,
    plan.interestCad * share,
    "synthetic"
  );

  // Expenses added today land on today's shift in full, not spread over the month.
  const dayAdded = addedExpenses.filter((e) => e.dateKey === dateKey);
  for (const e of dayAdded) {
    const meta = CATEGORY_REGISTRY[e.category];
    push(
      `added-${e.id}`,
      e.category,
      e.description.trim() ? e.description.trim() : `${meta.label} (added)`,
      meta.color,
      meta.group,
      e.amountCad / rate,
      e.amountCad,
      "demo-assumption",
      e.id
    );
  }

  const committedHours = cursor;
  const overflowHours = Math.max(0, committedHours - hours);
  const stillYoursHours = Math.max(0, hours - committedHours);
  push(
    "still-yours",
    undefined,
    "Still yours",
    STILL_YOURS_COLOR,
    "still-yours",
    stillYoursHours,
    stillYoursHours * rate,
    "demo-assumption"
  );

  return {
    id: `${worker.record.worker_id}-${dateKey}`,
    dateKey,
    shiftType,
    hours,
    netPayCad,
    startMinuteOfDay: SHIFT_START_MINUTE[shiftType],
    endMinuteOfDay,
    breakMinutes,
    pieces,
    slices,
    committedHours,
    stillYoursHours,
    overflowHours,
    timeStartsAtMinute:
      stillYoursHours > 0 ? workedHoursToClock(pieces, committedHours) : null,
    isHistorical: dateKey < todayKey,
    isToday: dateKey === todayKey,
  };
}

function buildCard(
  worker: DemoWorker,
  rate: number,
  balance: number,
  apr: number,
  plannedPayment: number,
  extraPayment: number
): CardViewModel {
  const monthlyInterest = (balance * (apr / 100)) / 12;
  // Hours reclaimed = interest over the next 12 months you no longer work for.
  const reclaimedHours = (extraPayment * (apr / 100)) / rate;
  return {
    cardId: worker.card.card_id,
    providerLabel: worker.card.provider_label,
    lastFour: worker.card.account_last_four,
    balanceCad: round2(balance),
    creditLimitCad: worker.card.credit_limit_cad,
    utilizationPercent: Math.min(
      100,
      round2((balance / worker.card.credit_limit_cad) * 100)
    ),
    aprPercent: apr,
    statementBalanceCad: worker.card.statement_balance_cad,
    minimumPaymentCad: worker.card.minimum_payment_cad,
    plannedPaymentCad: round2(plannedPayment),
    monthlyInterestCad: round2(monthlyInterest),
    paymentDueDate: worker.card.payment_due_date,
    principalHours: balance / rate,
    interestHours: monthlyInterest / rate,
    reclaimedHours,
    extraPaymentCad: round2(extraPayment),
    provenance: "synthetic",
  };
}

function buildCategoryRows(
  worker: DemoWorker,
  plan: MonthlyPlan,
  rate: number,
  monthKey: string,
  addedExpenses: AddedExpense[]
): CategoryRowViewModel[] {
  const monthLabels = [-2, -1, 0].map((offset) =>
    formatMonthLabel(addMonths(`${monthKey}-01`, offset)).split(" ")[0].slice(0, 3)
  );
  const categories = [...plan.categories];
  for (const expense of addedExpenses) {
    if (
      monthKeyOf(expense.dateKey) === monthKey &&
      !categories.some((category) => category.meta.key === expense.category)
    ) {
      categories.push({
        meta: CATEGORY_REGISTRY[expense.category],
        amountCad: 0,
        hours: 0,
        provenance: "demo-assumption",
      });
    }
  }
  categories.sort((a, b) => a.meta.order - b.meta.order);

  return categories.map((c) => {
    const additions = addedExpenses.filter(
      (expense) =>
        expense.category === c.meta.key &&
        monthKeyOf(expense.dateKey) === monthKey
    );
    const addedAmount = additions.reduce(
      (sum, expense) => sum + expense.amountCad,
      0
    );
    const currentAmount = c.amountCad + addedAmount;
    const history = worker.monthlyHistory[c.meta.key];
    const trendAmounts: [number, number, number] = history
      ? [history[0], history[1], currentAmount]
      : [c.amountCad, c.amountCad, currentAmount];
    const trend = trendAmounts.map(
      (amount, i) => ({
        label: monthLabels[i],
        hours: amount / rate,
        amountCad: round2(amount),
      })
    );
    const previousMonthHours = trend[1].hours;
    const threeMonthAverageHours =
      trend.reduce((s, t) => s + t.hours, 0) / trend.length;
    const transactions = worker.transactions
      .filter(
        (t) => t.category === c.meta.key && monthKeyOf(t.txn_ts) === monthKey
      )
      .map((t) => ({
        id: t.txn_id,
        dateKey: t.txn_ts.slice(0, 10),
        label: t.notes,
        amountCad: t.amount_cad,
        hours: t.amount_cad / rate,
      }))
      .concat(
        additions.map((expense) => ({
          id: expense.id,
          dateKey: expense.dateKey,
          label:
            expense.description.trim() ||
            `${CATEGORY_REGISTRY[expense.category].label} (added in demo)`,
          amountCad: expense.amountCad,
          hours: expense.amountCad / rate,
        }))
      )
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    return {
      key: c.meta.key,
      label: c.meta.label,
      color: c.meta.color,
      icon: c.meta.icon,
      group: c.meta.group,
      essential: c.meta.essential,
      monthlyAmountCad: currentAmount,
      monthlyHours: currentAmount / rate,
      previousMonthHours,
      threeMonthAverageHours,
      trend,
      transactions,
      provenance: c.provenance,
    };
  });
}

/**
 * The compact fixture stores one real calendar month. Navigation outside that
 * month reuses its weekday-independent shift pattern as an explicit demo
 * assumption so previous/next controls remain useful without pretending that
 * invented dates came from the CSV.
 */
function recordsForMonth(worker: DemoWorker, monthStart: string) {
  const monthKey = monthKeyOf(monthStart);
  const direct = worker.shifts.filter(
    (shift) => monthKeyOf(shift.work_date) === monthKey
  );
  if (direct.length > 0) return direct;

  const dayCount = daysInMonth(monthStart);
  return worker.shifts
    .filter((shift) => Number(shift.work_date.slice(8, 10)) <= dayCount)
    .map((shift) => ({
      ...shift,
      earnings_id: `${shift.earnings_id}-${monthKey}`,
      work_date: `${monthKey}-${shift.work_date.slice(8, 10)}`,
    }));
}

function workerOption(w: DemoWorker): WorkerOption {
  return {
    workerId: w.record.worker_id,
    displayName: w.persona.display_name,
    initials: w.persona.initials,
    accent: w.persona.accent,
    occupation: w.record.occupation,
    payType: w.record.pay_type,
    city: w.record.city,
    blurb: w.persona.blurb,
  };
}

export function buildLifePieceViewModel(
  input: LifePieceAdapterInput
): LifePieceViewModel {
  const worker = getDemoWorker(input.workerId);
  const rate = worker.netHourlyRate;
  const todayKey = input.now.slice(0, 10);
  const nowMinuteOfDay =
    Number(input.now.slice(11, 13)) * 60 + Number(input.now.slice(14, 16));

  const monthStart = startOfMonth(input.anchorDate);
  const monthKey = monthKeyOf(monthStart);
  const monthDayCount = daysInMonth(monthStart);

  const monthShiftRecords = recordsForMonth(worker, monthStart);
  const datasetMonthHours = monthShiftRecords.reduce(
    (sum, s) => sum + s.hours_worked,
    0
  );
  const projectedMonthlyHours =
    input.assumptions.monthlyWorkHours > 0
      ? input.assumptions.monthlyWorkHours
      : datasetMonthHours;

  const card = buildCard(
    worker,
    rate,
    input.assumptions.cardBalanceCad,
    input.assumptions.aprPercent,
    input.assumptions.plannedCardPaymentCad,
    input.assumptions.extraCardPaymentCad
  );
  const plan = buildMonthlyPlan(
    worker,
    rate,
    card.monthlyInterestCad,
    card.plannedPaymentCad
  );
  const monthAddedExpenses = input.addedExpenses.filter(
    (expense) => monthKeyOf(expense.dateKey) === monthKey
  );
  const addedHours = monthAddedExpenses.reduce(
    (sum, expense) => sum + expense.amountCad / rate,
    0
  );
  const addedEssentialHours = monthAddedExpenses
    .filter((expense) => CATEGORY_REGISTRY[expense.category].essential)
    .reduce((sum, expense) => sum + expense.amountCad / rate, 0);
  const addedPastPurchaseHours = monthAddedExpenses
    .filter((expense) => !CATEGORY_REGISTRY[expense.category].essential)
    .reduce((sum, expense) => sum + expense.amountCad / rate, 0);
  const requiredHours = plan.requiredHours + addedHours;
  const essentialsHours = plan.essentialsHours + addedEssentialHours;

  const shiftsByDate = new Map<string, ShiftViewModel>();
  for (const rec of monthShiftRecords) {
    shiftsByDate.set(
      rec.work_date,
      buildShift(
        worker,
        rec.work_date,
        rec.shift_type,
        rec.hours_worked,
        rec.net_pay_cad,
        plan,
        projectedMonthlyHours,
        rate,
        input.addedExpenses,
        todayKey
      )
    );
  }

  // ----- Month -----
  const firstOfMonth = parseDateKey(monthStart);
  const leadingBlanks = (firstOfMonth.getDay() + 6) % 7;
  const days: MonthDayViewModel[] = [];
  for (let d = 1; d <= monthDayCount; d++) {
    const dateKey = toDateKey(
      new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), d)
    );
    days.push({
      dateKey,
      dayOfMonth: d,
      inMonth: true,
      isToday: dateKey === todayKey,
      isHistorical: dateKey < todayKey,
      shift: shiftsByDate.get(dateKey) ?? null,
    });
  }

  const claimedHours = Math.min(requiredHours, projectedMonthlyHours);
  const stillYoursHours = projectedMonthlyHours - requiredHours;

  // The date the month's housing + essentials hours are finally covered.
  let cumulative = 0;
  let essentialsCoveredDateKey: string | null = null;
  for (const day of days) {
    if (!day.shift) continue;
    cumulative += day.shift.hours;
    if (cumulative >= essentialsHours) {
      essentialsCoveredDateKey = day.dateKey;
      break;
    }
  }

  const month: MonthViewModel = {
    monthStart,
    monthLabel: formatMonthLabel(monthStart),
    leadingBlanks,
    days,
    expectedHours: projectedMonthlyHours,
    claimedHours,
    stillYoursHours,
    surplusHours: stillYoursHours,
    pastPurchaseHours: plan.pastPurchaseHours + addedPastPurchaseHours,
    interestHours: plan.interestHours,
    essentialsCoveredDateKey,
    essentialsHours,
  };

  // ----- Week -----
  const weekStart = startOfWeek(input.anchorDate);
  const dayKeys = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekShifts: ShiftViewModel[] = [];
  for (const key of dayKeys) {
    const existing = shiftsByDate.get(key);
    if (existing) {
      weekShifts.push(existing);
      continue;
    }
    // A shift from a neighbouring month can still fall inside this week.
    const rec = recordsForMonth(worker, startOfMonth(key)).find(
      (shift) => shift.work_date === key
    );
    if (rec) {
      weekShifts.push(
        buildShift(
          worker,
          rec.work_date,
          rec.shift_type,
          rec.hours_worked,
          rec.net_pay_cad,
          plan,
          projectedMonthlyHours,
          rate,
          input.addedExpenses,
          todayKey
        )
      );
    }
  }
  const week: WeekViewModel = {
    weekStart,
    dayKeys,
    shifts: weekShifts,
    nowMinute: dayKeys.includes(todayKey) ? nowMinuteOfDay : null,
    todayKey: dayKeys.includes(todayKey) ? todayKey : null,
    earliestMinute: 0,
    latestMinute: 1440,
    totalHours: weekShifts.reduce((s, sh) => s + sh.hours, 0),
    stillYoursHours: weekShifts.reduce((s, sh) => s + sh.stillYoursHours, 0),
  };

  // ----- Day -----
  const dayKey = input.scale === "day" ? input.anchorDate : input.anchorDate;
  const dayShift = shiftsByDate.get(dayKey) ?? null;
  const nextRecord = worker.shifts.find((s) => s.work_date > dayKey);
  const dayAdded = input.addedExpenses.filter((e) => e.dateKey === dayKey);
  const day: DayViewModel = {
    dateKey: dayKey,
    dateLabel: formatLongDate(dayKey),
    shift: dayShift,
    nextShift: nextRecord
      ? {
          dateKey: nextRecord.work_date,
          startMinuteOfDay: SHIFT_START_MINUTE[nextRecord.shift_type],
          hours: nextRecord.hours_worked,
        }
      : null,
    netHourlyRate: rate,
    todayExpensesCad:
      worker.transactions
        .filter((t) => t.txn_ts.slice(0, 10) === dayKey)
        .reduce((s, t) => s + t.amount_cad, 0) +
      dayAdded.reduce((s, e) => s + e.amountCad, 0),
    addedExpenseHours: dayAdded.reduce((s, e) => s + e.amountCad / rate, 0),
  };

  return {
    worker: {
      ...workerOption(worker),
      householdSize: worker.record.household_size,
      dependents: worker.record.dependents,
      tenureMonths: worker.record.tenure_months,
      rentBurdenBand: worker.record.rent_burden_band,
      netHourlyRate: rate,
    },
    workers: DEMO_WORKERS.map(workerOption),
    scale: input.scale,
    anchorDate: input.anchorDate,
    todayKey,
    month,
    week,
    day,
    categories: buildCategoryRows(
      worker,
      plan,
      rate,
      monthKey,
      input.addedExpenses
    ),
    card,
    requiredMonthlyHours: requiredHours,
    projectedMonthlyHours,
    whatIfHours: input.assumptions.whatIfPurchaseCad / rate,
    notes: [
      { label: "Worker profile, obligations and pay rate", provenance: "dataset" },
      { label: "Shift start times derived from shift type", provenance: "demo-assumption" },
      { label: "Projected monthly category spend", provenance: "demo-assumption" },
      { label: "Calendar pattern outside June 2026", provenance: "demo-assumption" },
      { label: "Credit-card account and interest", provenance: "synthetic" },
    ],
  };
}

export const mockLifePieceEngine: LifePieceEngine = {
  buildViewModel: buildLifePieceViewModel,
};
