/**
 * Dataset record types.
 *
 * These mirror, one-to-one, the column names of the anonymized hackathon CSVs in
 * `/data`. Field names are kept in the original snake_case so that the mapping
 * between a fixture row and its source row stays obvious and auditable.
 *
 * Booleans replace the 0/1 integers used in the CSVs; every other value keeps its
 * source semantics. Money is CAD. Hours are decimal hours.
 */

export type ShiftType = "day" | "evening" | "night" | "split";

export type PayType = "hourly" | "daily" | "gig";

export type ObligationFrequency = "monthly" | "biweekly";

export type TransactionDirection = "debit" | "credit";

/** Every category present in `transactions.csv` and `recurring_obligations.csv`. */
export type SpendCategory =
  | "housing"
  | "groceries"
  | "transit"
  | "utilities"
  | "phone"
  | "childcare"
  | "healthcare"
  | "personal_care"
  | "food_out"
  | "entertainment"
  | "clothing"
  | "misc"
  | "remittance"
  | "cash_withdrawal"
  | "debt_payment";

/** `transactions.csv` also uses `income` for inbound pay. */
export type TransactionCategory = SpendCategory | "income";

export interface WorkerRecord {
  worker_id: string;
  city: string;
  province: string;
  occupation: string;
  pay_type: PayType;
  typical_daily_net_cad: number;
  income_volatility: number;
  tip_share: number;
  household_size: number;
  dependents: number;
  has_bank_account: boolean;
  uses_prepaid_card: boolean;
  primary_employer_id: string;
  tenure_months: number;
  has_side_gig: boolean;
  commute_mode: string;
  rent_burden_band: string;
}

export interface DailyEarningRecord {
  earnings_id: string;
  worker_id: string;
  /** ISO calendar date, `YYYY-MM-DD`. */
  work_date: string;
  employer_id: string;
  shift_type: ShiftType;
  hours_worked: number;
  gross_pay_cad: number;
  tips_cad: number;
  deductions_cad: number;
  net_pay_cad: number;
  paid_same_day: boolean;
  pay_method: string;
}

export interface RecurringObligationRecord {
  obligation_id: string;
  worker_id: string;
  name: string;
  category: SpendCategory;
  amount_cad: number;
  frequency: ObligationFrequency;
  due_day_of_month: number;
  autopay: boolean;
  essential: boolean;
}

export interface TransactionRecord {
  txn_id: string;
  worker_id: string;
  /** Local timestamp without zone, `YYYY-MM-DDTHH:mm:ss`. */
  txn_ts: string;
  direction: TransactionDirection;
  amount_cad: number;
  category: TransactionCategory;
  merchant_type: string;
  channel: string;
  is_essential: boolean;
  running_balance_cad: number;
  notes: string;
}

export interface EarnedWageAdvanceRecord {
  advance_id: string;
  worker_id: string;
  requested_at: string;
  amount_cad: number;
  fee_cad: number;
  status: string;
  repaid_at: string;
  repayment_source: string;
  reason_code: string;
}

export interface WeeklyCashflowRecord {
  worker_id: string;
  /** Monday of the summarized week, `YYYY-MM-DD`. */
  week_start: string;
  income_cad: number;
  expense_cad: number;
  essential_expense_cad: number;
  net_cashflow_cad: number;
  advances_count: number;
  advances_amount_cad: number;
  advance_fees_cad: number;
  ending_balance_cad: number;
  buffer_days_estimate: number;
  negative_balance_flag: boolean;
}
