import type {
  DailyEarningRecord,
  RecurringObligationRecord,
  ShiftType,
  SpendCategory,
  TransactionRecord,
  WorkerRecord,
} from "../types/dataset";

/**
 * Compact hackathon fixtures for four demo workers.
 *
 * Worker profiles, recurring obligations and the effective net hourly rates are
 * transcribed from the anonymized CSVs in `/data` (rate = total net pay / total
 * hours worked over the Apr 1 - Jun 30 2026 window).
 *
 * DEMO ASSUMPTION: the June shift calendar keeps each worker's real worked dates
 * from `daily_earnings.csv`, but hours and shift types are rounded / approximated
 * inline rather than parsed at runtime. Variable category spend is expressed as an
 * approximate monthly average per worker instead of being re-derived from the
 * 31,726-row transaction file.
 */

export const DEMO_NOW = "2026-06-10T11:20:00";
export const DEMO_MONTH_START = "2026-06-01";

export interface WorkerPersona {
  worker_id: string;
  display_name: string;
  initials: string;
  accent: string;
  blurb: string;
}

export interface DemoWorker {
  record: WorkerRecord;
  persona: WorkerPersona;
  /** dataset: net pay / hours worked, Apr 1 - Jun 30 2026. */
  netHourlyRate: number;
  obligations: RecurringObligationRecord[];
  /** DEMO ASSUMPTION: approximate monthly average for non-obligation spending. */
  variableMonthly: Partial<Record<SpendCategory, number>>;
  /** DEMO ASSUMPTION: approximate per-month totals used for drill-down trends. */
  monthlyHistory: Partial<Record<SpendCategory, [number, number, number]>>;
  shifts: DailyEarningRecord[];
  transactions: TransactionRecord[];
  card: SyntheticCard;
}

/** SYNTHETIC: the datasets contain no credit-card accounts at all. */
export interface SyntheticCard {
  card_id: string;
  worker_id: string;
  provider_label: string;
  account_last_four: string;
  credit_limit_cad: number;
  current_balance_cad: number;
  statement_balance_cad: number;
  apr_percent: number;
  minimum_payment_cad: number;
  planned_payment_cad: number;
  statement_date: string;
  payment_due_date: string;
  data_source: "synthetic";
}

type ShiftSpec = [day: number, type: ShiftType, hours: number];

function buildShifts(
  workerId: string,
  employerId: string,
  rate: number,
  tipShare: number,
  specs: ShiftSpec[]
): DailyEarningRecord[] {
  return specs.map(([day, type, hours], i) => {
    const net = Math.round(hours * rate * 100) / 100;
    const tips = Math.round(net * tipShare * 100) / 100;
    const gross = Math.round(net * 1.16 * 100) / 100;
    return {
      earnings_id: `${workerId}-JUN-${String(i + 1).padStart(2, "0")}`,
      worker_id: workerId,
      work_date: `2026-06-${String(day).padStart(2, "0")}`,
      employer_id: employerId,
      shift_type: type,
      hours_worked: hours,
      gross_pay_cad: gross,
      tips_cad: tips,
      deductions_cad: Math.round((gross - net) * 100) / 100,
      net_pay_cad: net,
      paid_same_day: true,
      pay_method: "payroll_card",
    };
  });
}

type TxnSpec = [
  day: number,
  time: string,
  category: SpendCategory,
  amount: number,
  merchant: string,
];

function buildTxns(workerId: string, specs: TxnSpec[]): TransactionRecord[] {
  return specs.map(([day, time, category, amount, merchant], i) => ({
    txn_id: `${workerId}-T-${String(i + 1).padStart(3, "0")}`,
    worker_id: workerId,
    txn_ts: `2026-06-${String(day).padStart(2, "0")}T${time}:00`,
    direction: "debit" as const,
    amount_cad: amount,
    category,
    merchant_type: merchant,
    channel: "debit",
    is_essential: category !== "food_out" && category !== "entertainment",
    running_balance_cad: 0,
    notes: merchant,
  }));
}

function obligation(
  id: string,
  workerId: string,
  name: string,
  category: SpendCategory,
  amount: number,
  dueDay: number,
  essential: boolean
): RecurringObligationRecord {
  return {
    obligation_id: id,
    worker_id: workerId,
    name,
    category,
    amount_cad: amount,
    frequency: "monthly",
    due_day_of_month: dueDay,
    autopay: true,
    essential,
  };
}

// ---------------------------------------------------------------------------
// W-0065 — heaviest burden
// ---------------------------------------------------------------------------
const w0065: DemoWorker = {
  record: {
    worker_id: "W-0065",
    city: "Edmonton",
    province: "AB",
    occupation: "Security guard",
    pay_type: "hourly",
    typical_daily_net_cad: 186.43,
    income_volatility: 0.2,
    tip_share: 0,
    household_size: 2,
    dependents: 1,
    has_bank_account: false,
    uses_prepaid_card: true,
    primary_employer_id: "EMP-006",
    tenure_months: 6,
    has_side_gig: false,
    commute_mode: "transit",
    rent_burden_band: "severe",
  },
  persona: {
    worker_id: "W-0065",
    display_name: "Maya Okonkwo",
    initials: "MO",
    accent: "#005174",
    blurb: "Six months in, one dependent, rent taking most of the month.",
  },
  netHourlyRate: 22.4662,
  obligations: [
    obligation("O-00244", "W-0065", "Rent", "housing", 1535, 1, true),
    obligation("O-00245", "W-0065", "Mobile phone", "phone", 56, 8, true),
    obligation("O-00246", "W-0065", "Utilities", "utilities", 89, 15, true),
    obligation("O-00247", "W-0065", "Childcare", "childcare", 635, 15, true),
  ],
  variableMonthly: {
    groceries: 380,
    transit: 96,
    food_out: 48,
    healthcare: 54,
    personal_care: 18,
    misc: 30,
    cash_withdrawal: 40,
  },
  monthlyHistory: {
    groceries: [418, 465, 452],
    transit: [104, 126, 118],
    food_out: [131, 88, 96],
    childcare: [635, 635, 635],
    housing: [1535, 1535, 1535],
  },
  shifts: buildShifts("W-0065", "EMP-006", 22.4662, 0, [
    [1, "evening", 8.0],
    [4, "day", 8.6],
    [5, "split", 9.2],
    [8, "day", 8.0],
    [9, "day", 7.4],
    [10, "evening", 8.0],
    [11, "night", 9.5],
    [12, "day", 8.2],
    [16, "night", 10.3],
    [17, "day", 10.0],
    [22, "split", 8.8],
    [23, "evening", 7.6],
    [24, "day", 9.0],
    [26, "evening", 8.6],
    [27, "night", 8.4],
    [29, "day", 8.1],
    [30, "evening", 7.9],
  ]),
  transactions: buildTxns("W-0065", [
    [1, "06:41", "housing", 1535, "Rent — Northgate Apartments"],
    [2, "18:12", "groceries", 96.4, "FreshCo"],
    [3, "08:05", "transit", 32, "ETS transit pass"],
    [4, "19:30", "food_out", 24.15, "Tim Hortons"],
    [5, "17:44", "groceries", 112.8, "No Frills"],
    [6, "12:10", "personal_care", 15.5, "Shoppers Drug Mart"],
    [7, "10:22", "misc", 28.9, "Dollarama"],
    [8, "09:00", "phone", 56, "Mobile phone bill"],
    [8, "16:48", "groceries", 74.25, "FreshCo"],
    [9, "07:15", "transit", 12, "Day pass"],
    [9, "13:05", "food_out", 18.4, "A&W"],
    [10, "18:20", "groceries", 88.6, "Superstore"],
    [12, "11:30", "healthcare", 54, "Walk-in clinic"],
    [15, "08:00", "utilities", 89, "EPCOR"],
    [15, "08:02", "childcare", 635, "Little Steps Daycare"],
    [17, "17:55", "groceries", 79.95, "FreshCo"],
    [20, "14:10", "cash_withdrawal", 80, "ATM withdrawal"],
    [24, "18:40", "groceries", 91.2, "No Frills"],
  ]),
  card: {
    card_id: "CARD-0065",
    worker_id: "W-0065",
    provider_label: "Prepaid-linked store card",
    account_last_four: "4417",
    credit_limit_cad: 3000,
    current_balance_cad: 2480,
    statement_balance_cad: 2412.6,
    apr_percent: 26.99,
    minimum_payment_cad: 74.4,
    planned_payment_cad: 120,
    statement_date: "2026-05-28",
    payment_due_date: "2026-06-22",
    data_source: "synthetic",
  },
};

// ---------------------------------------------------------------------------
// W-0001 — long consistent shifts, severe rent burden
// ---------------------------------------------------------------------------
const w0001: DemoWorker = {
  record: {
    worker_id: "W-0001",
    city: "Calgary",
    province: "AB",
    occupation: "Moving helper",
    pay_type: "daily",
    typical_daily_net_cad: 188.71,
    income_volatility: 0.48,
    tip_share: 0,
    household_size: 2,
    dependents: 0,
    has_bank_account: true,
    uses_prepaid_card: false,
    primary_employer_id: "EMP-012",
    tenure_months: 30,
    has_side_gig: false,
    commute_mode: "car",
    rent_burden_band: "severe",
  },
  persona: {
    worker_id: "W-0001",
    display_name: "Daniel Ferreira",
    initials: "DF",
    accent: "#20746a",
    blurb: "Long moving shifts, two and a half years in, rent above $2,000.",
  },
  netHourlyRate: 21.0407,
  obligations: [
    obligation("O-00001", "W-0001", "Rent", "housing", 2056, 1, true),
    obligation("O-00002", "W-0001", "Mobile phone", "phone", 66, 1, true),
    obligation("O-00003", "W-0001", "Utilities", "utilities", 154, 5, true),
    obligation(
      "O-00004",
      "W-0001",
      "Streaming / subscription",
      "entertainment",
      9.99,
      22,
      false
    ),
  ],
  variableMonthly: {
    groceries: 388,
    transit: 246,
    food_out: 142,
    misc: 74,
    clothing: 45,
    cash_withdrawal: 120,
  },
  monthlyHistory: {
    groceries: [402, 361, 388],
    transit: [231, 258, 246],
    food_out: [118, 165, 142],
    housing: [2056, 2056, 2056],
  },
  shifts: buildShifts("W-0001", "EMP-012", 21.0407, 0, [
    [1, "night", 8.5],
    [2, "evening", 9.0],
    [5, "night", 8.0],
    [9, "split", 10.0],
    [10, "night", 9.0],
    [11, "evening", 8.5],
    [12, "night", 8.0],
    [15, "split", 9.5],
    [16, "night", 8.5],
    [18, "evening", 8.0],
    [19, "night", 9.0],
    [20, "day", 8.0],
    [22, "night", 8.5],
    [23, "evening", 9.0],
    [24, "night", 8.0],
    [26, "split", 10.0],
    [29, "day", 8.5],
  ]),
  transactions: buildTxns("W-0001", [
    [1, "06:43", "housing", 2056, "Rent — Bridgeland"],
    [1, "09:10", "phone", 66, "Mobile phone bill"],
    [2, "19:02", "groceries", 104.3, "Real Canadian Superstore"],
    [3, "07:50", "transit", 68, "Fuel — Petro-Canada"],
    [4, "13:20", "food_out", 31.75, "Subway"],
    [5, "08:00", "utilities", 154, "Enmax"],
    [6, "17:35", "groceries", 92.1, "Safeway"],
    [8, "12:40", "misc", 39.99, "Canadian Tire"],
    [9, "07:05", "transit", 72, "Fuel — Shell"],
    [9, "12:15", "food_out", 22.5, "Tim Hortons"],
    [11, "18:25", "groceries", 87.4, "Superstore"],
    [14, "15:00", "clothing", 45, "Work boots"],
    [18, "18:10", "groceries", 104.2, "Safeway"],
    [22, "09:00", "entertainment", 9.99, "Streaming subscription"],
    [25, "14:30", "cash_withdrawal", 120, "ATM withdrawal"],
  ]),
  card: {
    card_id: "CARD-0001",
    worker_id: "W-0001",
    provider_label: "Bank card",
    account_last_four: "8103",
    credit_limit_cad: 4500,
    current_balance_cad: 1890,
    statement_balance_cad: 1845.2,
    apr_percent: 22.99,
    minimum_payment_cad: 56.7,
    planned_payment_cad: 200,
    statement_date: "2026-05-25",
    payment_due_date: "2026-06-19",
    data_source: "synthetic",
  },
};

// ---------------------------------------------------------------------------
// W-0097 — highest rate, most breathing room (positive contrast)
// ---------------------------------------------------------------------------
const w0097: DemoWorker = {
  record: {
    worker_id: "W-0097",
    city: "Edmonton",
    province: "AB",
    occupation: "Gig delivery driver",
    pay_type: "gig",
    typical_daily_net_cad: 211.37,
    income_volatility: 0.55,
    tip_share: 0.15,
    household_size: 1,
    dependents: 0,
    has_bank_account: true,
    uses_prepaid_card: false,
    primary_employer_id: "EMP-004",
    tenure_months: 16,
    has_side_gig: true,
    commute_mode: "rideshare",
    rent_burden_band: "high",
  },
  persona: {
    worker_id: "W-0097",
    display_name: "Priya Raman",
    initials: "PR",
    accent: "#17a08f",
    blurb: "Highest hourly rate of the four, living alone, real breathing room.",
  },
  netHourlyRate: 29.274,
  obligations: [
    obligation("O-00364", "W-0097", "Rent", "housing", 1579, 15, true),
    obligation("O-00365", "W-0097", "Mobile phone", "phone", 42, 25, true),
    obligation("O-00366", "W-0097", "Utilities", "utilities", 149, 10, true),
  ],
  variableMonthly: {
    groceries: 340,
    transit: 392,
    food_out: 188,
    entertainment: 84,
    personal_care: 42,
    misc: 66,
  },
  monthlyHistory: {
    groceries: [318, 355, 340],
    transit: [364, 410, 392],
    food_out: [204, 171, 188],
    housing: [1579, 1579, 1579],
  },
  shifts: buildShifts("W-0097", "EMP-004", 29.274, 0.15, [
    [1, "day", 7.2],
    [4, "evening", 6.8],
    [5, "night", 7.5],
    [6, "day", 8.0],
    [9, "night", 7.0],
    [10, "evening", 7.4],
    [11, "day", 6.6],
    [13, "night", 8.2],
    [14, "split", 7.0],
    [16, "night", 7.9],
    [20, "day", 7.2],
    [22, "evening", 6.8],
    [23, "night", 7.6],
    [24, "day", 7.0],
    [25, "evening", 6.4],
    [26, "night", 8.0],
    [27, "day", 7.8],
    [28, "split", 6.6],
    [30, "evening", 7.2],
  ]),
  transactions: buildTxns("W-0097", [
    [2, "18:30", "groceries", 82.4, "Save-On-Foods"],
    [3, "07:40", "transit", 96, "Fuel — Costco Gas"],
    [4, "13:10", "food_out", 26.8, "Chipotle"],
    [6, "19:15", "groceries", 71.2, "Superstore"],
    [7, "11:00", "personal_care", 42, "Barber"],
    [9, "08:20", "transit", 88, "Fuel — Shell"],
    [9, "20:45", "food_out", 34.6, "Sushi Kanda"],
    [10, "09:00", "utilities", 149, "EPCOR"],
    [12, "18:00", "groceries", 94.8, "Save-On-Foods"],
    [15, "08:00", "housing", 1579, "Rent — Oliver district"],
    [16, "21:30", "entertainment", 84, "Concert ticket"],
    [19, "17:50", "groceries", 91.6, "Superstore"],
    [21, "07:35", "transit", 104, "Fuel — Petro-Canada"],
    [25, "09:00", "phone", 42, "Mobile phone bill"],
    [27, "13:20", "misc", 66, "Car wash & supplies"],
  ]),
  card: {
    card_id: "CARD-0097",
    worker_id: "W-0097",
    provider_label: "Rewards card",
    account_last_four: "2290",
    credit_limit_cad: 7000,
    current_balance_cad: 640,
    statement_balance_cad: 612.4,
    apr_percent: 19.99,
    minimum_payment_cad: 25,
    planned_payment_cad: 320,
    statement_date: "2026-05-30",
    payment_due_date: "2026-06-24",
    data_source: "synthetic",
  },
};

// ---------------------------------------------------------------------------
// W-0034 — lowest rate, five-person household, cheap rent
// ---------------------------------------------------------------------------
const w0034: DemoWorker = {
  record: {
    worker_id: "W-0034",
    city: "Calgary",
    province: "AB",
    occupation: "Gig delivery driver",
    pay_type: "gig",
    typical_daily_net_cad: 114.4,
    income_volatility: 0.55,
    tip_share: 0.15,
    household_size: 5,
    dependents: 3,
    has_bank_account: true,
    uses_prepaid_card: false,
    primary_employer_id: "EMP-002",
    tenure_months: 70,
    has_side_gig: false,
    commute_mode: "rideshare",
    rent_burden_band: "low",
  },
  persona: {
    worker_id: "W-0034",
    display_name: "Samuel Adeyemi",
    initials: "SA",
    accent: "#8043b1",
    blurb: "Household of five, low rent, the lowest hourly rate of the four.",
  },
  netHourlyRate: 16.4094,
  obligations: [
    obligation("O-00126", "W-0034", "Rent", "housing", 697, 15, true),
    obligation("O-00127", "W-0034", "Mobile phone", "phone", 45, 11, true),
    obligation("O-00128", "W-0034", "Utilities", "utilities", 182, 20, true),
    obligation("O-00129", "W-0034", "Childcare", "childcare", 211, 15, true),
    obligation(
      "O-00130",
      "W-0034",
      "Streaming / subscription",
      "entertainment",
      14.99,
      26,
      false
    ),
  ],
  variableMonthly: {
    groceries: 612,
    transit: 268,
    food_out: 74,
    childcare: 96,
    healthcare: 48,
    remittance: 150,
    misc: 58,
  },
  monthlyHistory: {
    groceries: [578, 641, 612],
    transit: [252, 281, 268],
    food_out: [88, 61, 74],
    childcare: [307, 307, 307],
    housing: [697, 697, 697],
  },
  shifts: buildShifts("W-0034", "EMP-002", 16.4094, 0.15, [
    [2, "day", 7.0],
    [3, "split", 6.5],
    [4, "evening", 7.2],
    [6, "day", 8.0],
    [7, "split", 6.0],
    [9, "day", 7.3],
    [12, "evening", 7.5],
    [17, "evening", 8.5],
    [21, "day", 7.0],
    [25, "split", 6.8],
    [27, "day", 7.6],
    [28, "evening", 7.0],
  ]),
  transactions: buildTxns("W-0034", [
    [2, "18:45", "groceries", 148.6, "Superstore"],
    [3, "08:15", "transit", 74, "Fuel — Husky"],
    [5, "17:20", "groceries", 132.4, "Walmart"],
    [7, "12:30", "food_out", 22.8, "McDonald's"],
    [9, "07:50", "transit", 68, "Fuel — Shell"],
    [9, "18:10", "groceries", 156.2, "Superstore"],
    [10, "11:00", "healthcare", 48, "Pharmacy"],
    [11, "09:00", "phone", 45, "Mobile phone bill"],
    [13, "14:00", "remittance", 150, "Money transfer"],
    [15, "08:00", "housing", 697, "Rent — Forest Lawn"],
    [15, "08:05", "childcare", 211, "Bright Start Daycare"],
    [18, "17:40", "groceries", 174.8, "Walmart"],
    [20, "09:00", "utilities", 182, "Enmax"],
    [24, "13:15", "childcare", 96, "After-school program"],
    [26, "09:00", "entertainment", 14.99, "Streaming subscription"],
  ]),
  card: {
    card_id: "CARD-0034",
    worker_id: "W-0034",
    provider_label: "Store credit card",
    account_last_four: "6072",
    credit_limit_cad: 2200,
    current_balance_cad: 1985,
    statement_balance_cad: 1942.8,
    apr_percent: 29.99,
    minimum_payment_cad: 59.6,
    planned_payment_cad: 80,
    statement_date: "2026-05-27",
    payment_due_date: "2026-06-21",
    data_source: "synthetic",
  },
};

export const DEMO_WORKERS: DemoWorker[] = [w0065, w0001, w0097, w0034];

// Start with the worker who has visible breathing room so the first screen
// immediately demonstrates the product's defining “your time starts” moment.
export const DEFAULT_WORKER_ID = "W-0097";

export function getDemoWorker(workerId: string): DemoWorker {
  return DEMO_WORKERS.find((w) => w.record.worker_id === workerId) ?? w0065;
}
