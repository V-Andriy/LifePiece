import type { AllocationGroup } from "../mock/categories";
import type { PayType, ShiftType, SpendCategory } from "./dataset";

export * from "./dataset";

/** Where a number came from. Surfaced in the UI so demo data is never mistaken for fact. */
export type Provenance = "dataset" | "demo-assumption" | "synthetic";

export type Scale = "month" | "week" | "day";

export interface AddedExpense {
  id: string;
  dateKey: string;
  amountCad: number;
  category: SpendCategory;
  description: string;
}

export interface Assumptions {
  /** Expected paid hours for the anchor month. */
  monthlyWorkHours: number;
  cardBalanceCad: number;
  aprPercent: number;
  plannedCardPaymentCad: number;
  extraCardPaymentCad: number;
  whatIfPurchaseCad: number;
  whatIfCategory: SpendCategory;
}

export interface LifePieceAdapterInput {
  workerId: string;
  scale: Scale;
  anchorDate: string;
  now: string;
  assumptions: Assumptions;
  addedExpenses: AddedExpense[];
}

/**
 * A single claim on working time, ordered along the shift's cumulative-hours axis.
 * `fromHours`/`toHours` are cumulative worked hours, which is what makes every
 * block proportional at every scale.
 */
export interface AllocationSlice {
  key: string;
  /** Present when the slice can open a dataset spending-category drill-down. */
  categoryKey?: SpendCategory;
  label: string;
  color: string;
  group: AllocationGroup;
  hours: number;
  amountCad: number;
  fromHours: number;
  toHours: number;
  provenance: Provenance;
  addedExpenseId?: string;
}

/** A contiguous stretch of clock time on one calendar date. */
export interface ShiftPiece {
  dateKey: string;
  startMinuteOfDay: number;
  endMinuteOfDay: number;
  workedFromHours: number;
  workedToHours: number;
  /** True when the piece is the tail of an overnight shift drawn on the next date. */
  isContinuation: boolean;
}

export interface ShiftViewModel {
  id: string;
  dateKey: string;
  shiftType: ShiftType;
  hours: number;
  netPayCad: number;
  startMinuteOfDay: number;
  endMinuteOfDay: number;
  /** Non-worked minutes inside a split shift. */
  breakMinutes: number;
  pieces: ShiftPiece[];
  slices: AllocationSlice[];
  committedHours: number;
  stillYoursHours: number;
  /** Hours of commitment that did not fit in this shift. */
  overflowHours: number;
  timeStartsAtMinute: number | null;
  isHistorical: boolean;
  isToday: boolean;
}

export interface MonthDayViewModel {
  dateKey: string;
  dayOfMonth: number;
  inMonth: boolean;
  isToday: boolean;
  isHistorical: boolean;
  shift: ShiftViewModel | null;
}

export interface MonthViewModel {
  monthStart: string;
  monthLabel: string;
  /** Leading blanks + real days, Monday-first. */
  leadingBlanks: number;
  days: MonthDayViewModel[];
  expectedHours: number;
  claimedHours: number;
  stillYoursHours: number;
  surplusHours: number;
  pastPurchaseHours: number;
  interestHours: number;
  essentialsCoveredDateKey: string | null;
  essentialsHours: number;
}

export interface WeekViewModel {
  weekStart: string;
  dayKeys: string[];
  shifts: ShiftViewModel[];
  /** Minute of day for the "now" line, or null when today is outside the week. */
  nowMinute: number | null;
  todayKey: string | null;
  earliestMinute: number;
  latestMinute: number;
  totalHours: number;
  stillYoursHours: number;
}

export interface DayViewModel {
  dateKey: string;
  dateLabel: string;
  shift: ShiftViewModel | null;
  nextShift: { dateKey: string; startMinuteOfDay: number; hours: number } | null;
  netHourlyRate: number;
  todayExpensesCad: number;
  addedExpenseHours: number;
}

export interface CategoryRowViewModel {
  key: SpendCategory;
  label: string;
  color: string;
  icon: string;
  group: AllocationGroup;
  essential: boolean;
  monthlyAmountCad: number;
  monthlyHours: number;
  previousMonthHours: number;
  threeMonthAverageHours: number;
  trend: { label: string; hours: number; amountCad: number }[];
  transactions: {
    id: string;
    dateKey: string;
    label: string;
    amountCad: number;
    hours: number;
  }[];
  provenance: Provenance;
}

export interface CardViewModel {
  cardId: string;
  providerLabel: string;
  lastFour: string;
  balanceCad: number;
  creditLimitCad: number;
  utilizationPercent: number;
  aprPercent: number;
  statementBalanceCad: number;
  minimumPaymentCad: number;
  plannedPaymentCad: number;
  monthlyInterestCad: number;
  paymentDueDate: string;
  principalHours: number;
  interestHours: number;
  reclaimedHours: number;
  extraPaymentCad: number;
  provenance: Provenance;
}

export interface WorkerOption {
  workerId: string;
  displayName: string;
  initials: string;
  accent: string;
  occupation: string;
  payType: PayType;
  city: string;
  blurb: string;
}

export interface LifePieceViewModel {
  worker: WorkerOption & {
    householdSize: number;
    dependents: number;
    tenureMonths: number;
    rentBurdenBand: string;
    netHourlyRate: number;
  };
  workers: WorkerOption[];
  scale: Scale;
  anchorDate: string;
  todayKey: string;
  month: MonthViewModel;
  week: WeekViewModel;
  day: DayViewModel;
  categories: CategoryRowViewModel[];
  card: CardViewModel;
  requiredMonthlyHours: number;
  projectedMonthlyHours: number;
  whatIfHours: number;
  notes: { label: string; provenance: Provenance }[];
}

/**
 * The boundary the real calculation engine replaces.
 *
 * Components never import fixtures and never do financial math: they only read a
 * `LifePieceViewModel`. Swapping the mock adapter for the production engine means
 * providing another implementation of this interface.
 */
export interface LifePieceEngine {
  buildViewModel(input: LifePieceAdapterInput): LifePieceViewModel;
}
