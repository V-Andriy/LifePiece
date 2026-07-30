export type DataSource =
  | "hackathon_dataset"
  | "derived_from_hackathon_dataset"
  | "synthetic_demo"
  | "user_demo_input";

export interface Provenance {
  dataSource: DataSource;
  source?: string;
  period?: string;
  formula?: string;
  note?: string;
}

export interface CompletedWorkPeriod {
  id: string;
  completedOn: string;
  hoursWorked: number;
  netPayCad: number;
}

export interface HistoricalPeriodSummary {
  startDate: string;
  endDate: string;
  completedMonthCount: number;
  completedWorkPeriods: number;
  totalHoursWorked: number;
  totalNetPayCad: number;
}

export interface Transaction {
  id: string;
  workerId: string;
  occurredAt: string;
  direction: "debit" | "credit";
  amountCad: number;
  category: string;
  merchant?: string;
  essential?: boolean;
}

export interface CategorySpend {
  category: string;
  amountCad: number;
  share: number;
}

export interface CategoryAllocation extends CategorySpend {
  label: string;
  hours: number;
  essential?: boolean;
}

export interface RequiredAndRemaining {
  requiredMonthlyHours: number;
  remainingOrShortfallHours: number;
  remainingHours: number;
  shortfallHours: number;
}

export interface ShiftSegment {
  id: string;
  category: string;
  label: string;
  kind: "expense" | "yours";
  hours: number;
  startHour: number;
  endHour: number;
}

export interface DayAllocation {
  shiftHours: number;
  segments: ShiftSegment[];
  yourTimeStartsAt: string | null;
  yoursHours: number;
  overflowHours: number;
}

export interface CreditCardAccount {
  cardId: string;
  workerId: string;
  providerLabel: string;
  accountLastFour: string;
  creditLimitCad: number;
  currentBalanceCad: number;
  statementBalanceCad: number;
  aprPercent: number;
  minimumPaymentCad: number;
  plannedPaymentCad: number;
  statementDate: string;
  paymentDueDate: string;
  lastPaymentAmountCad: number;
  lastPaymentDate: string;
  interestChargedCad: number;
  accountStatus: "open" | "closed";
  dataSource: "synthetic_demo";
}

export interface CreditCardTransaction {
  cardTransactionId: string;
  cardId: string;
  transactionTimestamp: string;
  postedTimestamp: string;
  merchantLabel: string;
  category: string;
  amountCad: number;
  essential: boolean;
  transactionStatus: "pending" | "posted";
  statementId: string;
  dataSource: "synthetic_demo";
}

export interface CreditCardStatement {
  statementId: string;
  cardId: string;
  periodStart: string;
  periodEnd: string;
  openingBalanceCad: number;
  purchasesCad: number;
  paymentsCad: number;
  interestCad: number;
  feesCad: number;
  closingBalanceCad: number;
  minimumPaymentCad: number;
  dueDate: string;
  dataSource: "synthetic_demo";
}

export interface CreditCardSimulation {
  principalHours: number;
  estimatedMonthlyInterestCad: number;
  estimatedMonthlyInterestHours: number;
  paymentCad: number;
  paymentHours: number;
  remainingBalanceCad: number;
  remainingBalanceHours: number;
  additionalPaymentCad: number;
  hoursReclaimedByAdditionalPayment: number;
}

export interface PurchaseSimulation {
  formattedCost: string;
  purchaseHours: number;
  formattedPurchaseTime: string;
  categoryUpdate: {
    category: string;
    beforeCad: number;
    afterCad: number;
    beforeHours: number;
    afterHours: number;
  };
  remainingUpdate: {
    beforeHours: number;
    afterHours: number;
    shortfallAfterHours: number;
  };
  yourTimeStartsAt: string | null;
  nextShiftOverflowHours: number;
  formattedNextShiftOverflow: string;
}

export interface LifePieceViewModel {
  persona: string;
  workerId: string;
  occupation: string;
  effectiveNetHourlyRate: number;
  historicalPeriodSummary: HistoricalPeriodSummary;
  projectedMonthlyWorkHours: number;
  requiredMonthlyHours: number;
  remainingOrShortfallHours: number;
  categoryAllocations: CategoryAllocation[];
  monthDaySummaries: Array<{ day: number; requiredHours: number; yoursHours: number; shortfallHours: number }>;
  weekShiftSummaries: Array<{ week: number; requiredHours: number; yoursHours: number; shortfallHours: number }>;
  dayShiftSegments: ShiftSegment[];
  yourTimeStartsAt: string | null;
  transactionHistory: Array<Transaction & { workHours: number; formattedWorkTime: string }>;
  syntheticCreditCardSummary: CreditCardSimulation & { account: CreditCardAccount };
  provenance: readonly Provenance[];
  assumptions: readonly string[];
}

const assertFinite = (value: number, name: string) => {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite.`);
};

const assertNonNegative = (value: number, name: string) => {
  assertFinite(value, name);
  if (value < 0) throw new RangeError(`${name} cannot be negative.`);
};

export function calculateEffectiveNetHourlyRate(periods: readonly CompletedWorkPeriod[]): number {
  const hours = periods.reduce((sum, period) => sum + period.hoursWorked, 0);
  const net = periods.reduce((sum, period) => sum + period.netPayCad, 0);
  periods.forEach((period) => {
    assertNonNegative(period.hoursWorked, "hoursWorked");
    assertNonNegative(period.netPayCad, "netPayCad");
  });
  if (hours <= 0) throw new RangeError("A positive number of completed work hours is required.");
  return net / hours;
}

export function projectMonthlyWorkHours(
  periods: readonly Pick<CompletedWorkPeriod, "hoursWorked">[],
  completedMonthCount: number,
): number {
  if (!Number.isInteger(completedMonthCount) || completedMonthCount <= 0) {
    throw new RangeError("completedMonthCount must be a positive integer.");
  }
  periods.forEach((period) => assertNonNegative(period.hoursWorked, "hoursWorked"));
  return periods.reduce((sum, period) => sum + period.hoursWorked, 0) / completedMonthCount;
}

export function aggregateCategorySpend(
  transactions: readonly Transaction[],
  completedMonthCount = 1,
): CategorySpend[] {
  if (!Number.isInteger(completedMonthCount) || completedMonthCount <= 0) {
    throw new RangeError("completedMonthCount must be a positive integer.");
  }
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    assertNonNegative(transaction.amountCad, "transaction amountCad");
    if (transaction.direction === "debit") {
      totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + transaction.amountCad);
    }
  }
  const monthly = [...totals].map(([category, total]) => ({ category, amountCad: total / completedMonthCount }));
  const total = monthly.reduce((sum, item) => sum + item.amountCad, 0);
  return monthly
    .map((item) => ({ ...item, share: total > 0 ? item.amountCad / total : 0 }))
    .sort((a, b) => b.amountCad - a.amountCad || a.category.localeCompare(b.category));
}

export function moneyToWorkHours(amountCad: number, effectiveNetHourlyRate: number): number {
  assertNonNegative(amountCad, "amountCad");
  assertFinite(effectiveNetHourlyRate, "effectiveNetHourlyRate");
  if (effectiveNetHourlyRate <= 0) throw new RangeError("effectiveNetHourlyRate must be greater than zero.");
  return amountCad / effectiveNetHourlyRate;
}

export function calculateExpenseTime(
  categorySpend: readonly CategorySpend[],
  effectiveNetHourlyRate: number,
): CategoryAllocation[] {
  return categorySpend.map((item) => ({
    ...item,
    label: humanizeCategory(item.category),
    hours: moneyToWorkHours(item.amountCad, effectiveNetHourlyRate),
  }));
}

export function calculateRequiredAndRemaining(
  categoryAllocations: readonly Pick<CategoryAllocation, "hours">[],
  projectedMonthlyWorkHours: number,
): RequiredAndRemaining {
  assertNonNegative(projectedMonthlyWorkHours, "projectedMonthlyWorkHours");
  const requiredMonthlyHours = categoryAllocations.reduce((sum, item) => sum + item.hours, 0);
  const remainingOrShortfallHours = projectedMonthlyWorkHours - requiredMonthlyHours;
  return {
    requiredMonthlyHours,
    remainingOrShortfallHours,
    remainingHours: Math.max(0, remainingOrShortfallHours),
    shortfallHours: Math.max(0, -remainingOrShortfallHours),
  };
}

export function allocateDayProportionally(input: {
  categoryAllocations: readonly CategoryAllocation[];
  projectedMonthlyWorkHours: number;
  shiftHours: number;
  shiftStartHour?: number;
}): DayAllocation {
  const { categoryAllocations, projectedMonthlyWorkHours, shiftHours, shiftStartHour = 9 } = input;
  assertNonNegative(projectedMonthlyWorkHours, "projectedMonthlyWorkHours");
  assertNonNegative(shiftHours, "shiftHours");
  if (projectedMonthlyWorkHours <= 0) throw new RangeError("projectedMonthlyWorkHours must be greater than zero.");
  const requested = categoryAllocations.map((item) => ({ item, hours: item.hours * shiftHours / projectedMonthlyWorkHours }));
  const requestedTotal = requested.reduce((sum, item) => sum + item.hours, 0);
  const scale = requestedTotal > shiftHours && requestedTotal > 0 ? shiftHours / requestedTotal : 1;
  let cursor = shiftStartHour;
  const segments: ShiftSegment[] = requested.filter(({ hours }) => hours > 0).map(({ item, hours }) => {
    const allocatedHours = hours * scale;
    const startHour = cursor;
    cursor += allocatedHours;
    return { id: `expense-${item.category}`, category: item.category, label: item.label, kind: "expense", hours: allocatedHours, startHour, endHour: cursor };
  });
  const yoursHours = Math.max(0, shiftHours - (cursor - shiftStartHour));
  const yourTimeStartsAt = yoursHours > 0 ? formatClockTime(cursor) : null;
  if (yoursHours > 0) {
    segments.push({ id: "yours", category: "yours", label: "Your time", kind: "yours", hours: yoursHours, startHour: cursor, endHour: shiftStartHour + shiftHours });
  }
  return { shiftHours, segments, yourTimeStartsAt, yoursHours, overflowHours: Math.max(0, requestedTotal - shiftHours) };
}

export function simulatePurchase(input: {
  amountCad: number;
  category: string;
  categoryAllocations: readonly CategoryAllocation[];
  effectiveNetHourlyRate: number;
  projectedMonthlyWorkHours: number;
  shiftHours: number;
  shiftStartHour?: number;
}): PurchaseSimulation {
  const purchaseHours = moneyToWorkHours(input.amountCad, input.effectiveNetHourlyRate);
  const before = input.categoryAllocations.find((item) => item.category === input.category);
  const updated = input.categoryAllocations.map((item) => item.category === input.category
    ? { ...item, amountCad: item.amountCad + input.amountCad, hours: item.hours + purchaseHours }
    : item);
  if (!before) updated.push({ category: input.category, label: humanizeCategory(input.category), amountCad: input.amountCad, hours: purchaseHours, share: 0 });
  const beforeRemaining = calculateRequiredAndRemaining(input.categoryAllocations, input.projectedMonthlyWorkHours);
  const afterRemaining = calculateRequiredAndRemaining(updated, input.projectedMonthlyWorkHours);
  const day = allocateDayProportionally({ ...input, categoryAllocations: updated });
  return {
    formattedCost: formatCad(input.amountCad),
    purchaseHours,
    formattedPurchaseTime: formatDuration(purchaseHours),
    categoryUpdate: { category: input.category, beforeCad: before?.amountCad ?? 0, afterCad: (before?.amountCad ?? 0) + input.amountCad, beforeHours: before?.hours ?? 0, afterHours: (before?.hours ?? 0) + purchaseHours },
    remainingUpdate: { beforeHours: beforeRemaining.remainingOrShortfallHours, afterHours: afterRemaining.remainingOrShortfallHours, shortfallAfterHours: afterRemaining.shortfallHours },
    yourTimeStartsAt: day.yourTimeStartsAt,
    nextShiftOverflowHours: day.overflowHours,
    formattedNextShiftOverflow: formatDuration(day.overflowHours),
  };
}

export function simulateCreditCard(input: {
  account: CreditCardAccount;
  effectiveNetHourlyRate: number;
  paymentCad?: number;
  additionalPaymentCad?: number;
}): CreditCardSimulation {
  const { account, effectiveNetHourlyRate } = input;
  const paymentCad = input.paymentCad ?? account.plannedPaymentCad;
  const additionalPaymentCad = input.additionalPaymentCad ?? 0;
  assertNonNegative(paymentCad, "paymentCad");
  assertNonNegative(additionalPaymentCad, "additionalPaymentCad");
  const estimatedMonthlyInterestCad = account.currentBalanceCad * (account.aprPercent / 100 / 12);
  const totalPayment = paymentCad + additionalPaymentCad;
  const additionalPrincipalCad = Math.min(additionalPaymentCad, account.currentBalanceCad);
  const oneMonthInterestAvoidedCad = additionalPrincipalCad * (account.aprPercent / 100 / 12);
  return {
    principalHours: moneyToWorkHours(account.currentBalanceCad, effectiveNetHourlyRate),
    estimatedMonthlyInterestCad,
    estimatedMonthlyInterestHours: moneyToWorkHours(estimatedMonthlyInterestCad, effectiveNetHourlyRate),
    paymentCad: totalPayment,
    paymentHours: moneyToWorkHours(totalPayment, effectiveNetHourlyRate),
    remainingBalanceCad: Math.max(0, account.currentBalanceCad + estimatedMonthlyInterestCad - totalPayment),
    remainingBalanceHours: moneyToWorkHours(Math.max(0, account.currentBalanceCad + estimatedMonthlyInterestCad - totalPayment), effectiveNetHourlyRate),
    additionalPaymentCad,
    hoursReclaimedByAdditionalPayment: moneyToWorkHours(additionalPrincipalCad + oneMonthInterestAvoidedCad, effectiveNetHourlyRate),
  };
}

export function formatDuration(hours: number): string {
  assertFinite(hours, "hours");
  const sign = hours < 0 ? "−" : "";
  const minutes = Math.round(Math.abs(hours) * 60);
  const wholeHours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (wholeHours === 0) return `${sign}${remainder}m`;
  if (remainder === 0) return `${sign}${wholeHours}h`;
  return `${sign}${wholeHours}h ${String(remainder).padStart(2, "0")}m`;
}

export function formatCad(amountCad: number): string {
  assertFinite(amountCad, "amountCad");
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(amountCad);
}

export function formatClockTime(decimalHour: number): string {
  assertFinite(decimalHour, "decimalHour");
  const totalMinutes = Math.round(decimalHour * 60);
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function humanizeCategory(category: string): string {
  return category.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}
