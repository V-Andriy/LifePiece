import {
  calculateExpenseTime,
  calculateRequiredAndRemaining,
  simulateCreditCard,
  type CategorySpend,
  type CreditCardAccount,
  type CreditCardStatement,
  type CreditCardTransaction,
} from "@/lib/domain/lifepiece";

export const syntheticCreditCardAccounts: readonly CreditCardAccount[] = [
  { cardId: "CC-0035", workerId: "W-0035", providerLabel: "Prairie Demo Visa", accountLastFour: "1035", creditLimitCad: 2500, currentBalanceCad: 1840, statementBalanceCad: 1789.42, aprPercent: 22.99, minimumPaymentCad: 58, plannedPaymentCad: 90, statementDate: "2026-06-30", paymentDueDate: "2026-07-21", lastPaymentAmountCad: 75, lastPaymentDate: "2026-06-21", interestChargedCad: 34.26, accountStatus: "open", dataSource: "synthetic_demo" },
  { cardId: "CC-0068", workerId: "W-0068", providerLabel: "Prairie Demo Mastercard", accountLastFour: "1068", creditLimitCad: 5000, currentBalanceCad: 3260, statementBalanceCad: 3184.18, aprPercent: 20.99, minimumPaymentCad: 104, plannedPaymentCad: 180, statementDate: "2026-06-30", paymentDueDate: "2026-07-21", lastPaymentAmountCad: 150, lastPaymentDate: "2026-06-20", interestChargedCad: 56.99, accountStatus: "open", dataSource: "synthetic_demo" },
  { cardId: "CC-0157", workerId: "W-0157", providerLabel: "Prairie Demo Visa", accountLastFour: "1157", creditLimitCad: 6000, currentBalanceCad: 1260, statementBalanceCad: 1198.74, aprPercent: 19.99, minimumPaymentCad: 42, plannedPaymentCad: 250, statementDate: "2026-06-30", paymentDueDate: "2026-07-21", lastPaymentAmountCad: 225, lastPaymentDate: "2026-06-18", interestChargedCad: 20.99, accountStatus: "open", dataSource: "synthetic_demo" },
];

export const syntheticCreditCardTransactions: readonly CreditCardTransaction[] = syntheticCreditCardAccounts.map((account, index) => ({
  cardTransactionId: `CCTX-${index + 1}`,
  cardId: account.cardId,
  transactionTimestamp: "2026-06-18T12:00:00",
  postedTimestamp: "2026-06-19T08:00:00",
  merchantLabel: "Demo grocery purchase",
  category: "groceries",
  amountCad: [84.25, 126.4, 92.1][index],
  essential: true,
  transactionStatus: "posted",
  statementId: `CCST-${index + 1}`,
  dataSource: "synthetic_demo",
}));

export const syntheticCreditCardStatements: readonly CreditCardStatement[] = syntheticCreditCardAccounts.map((account, index) => ({
  statementId: `CCST-${index + 1}`,
  cardId: account.cardId,
  periodStart: "2026-06-01",
  periodEnd: "2026-06-30",
  openingBalanceCad: account.currentBalanceCad - syntheticCreditCardTransactions[index].amountCad,
  purchasesCad: syntheticCreditCardTransactions[index].amountCad,
  interestCad: account.currentBalanceCad * account.aprPercent / 100 / 12,
  paymentsCad: 0,
  feesCad: 0,
  closingBalanceCad: account.currentBalanceCad,
  minimumPaymentCad: account.minimumPaymentCad,
  dueDate: account.paymentDueDate,
  dataSource: "synthetic_demo",
}));

export const selectedWorkerDemoInputs = [
  { workerId: "W-0035", persona: "The squeezed gig worker", occupation: "Gig delivery driver", effectiveNetHourlyRate: 4958.47 / 399.1, projectedMonthlyWorkHours: 399.1 / 3, monthlySpendCad: 1701.55 },
  { workerId: "W-0068", persona: "The high-obligation caregiver", occupation: "Care aide / support worker", effectiveNetHourlyRate: 11620.99 / 415.5, projectedMonthlyWorkHours: 415.5 / 3, monthlySpendCad: 3948.52 },
  { workerId: "W-0157", persona: "The higher-rate labourer", occupation: "Construction labourer", effectiveNetHourlyRate: 17428.41 / 498.5, projectedMonthlyWorkHours: 498.5 / 3, monthlySpendCad: 4069.72 },
] as const;

const demoCategorySpend: readonly CategorySpend[] = [
  { category: "housing", amountCad: 1451, share: 1451 / 1701.55 },
  { category: "utilities", amountCad: 84, share: 84 / 1701.55 },
  { category: "debt_payment", amountCad: 66, share: 66 / 1701.55 },
  { category: "other", amountCad: 100.55, share: 100.55 / 1701.55 },
];

export const demoCategoryAllocations = calculateExpenseTime(demoCategorySpend, selectedWorkerDemoInputs[0].effectiveNetHourlyRate);
export const demoRequiredAndRemaining = calculateRequiredAndRemaining(demoCategoryAllocations, selectedWorkerDemoInputs[0].projectedMonthlyWorkHours);
export const demoCreditCardSimulation = simulateCreditCard({
  account: syntheticCreditCardAccounts[0],
  effectiveNetHourlyRate: selectedWorkerDemoInputs[0].effectiveNetHourlyRate,
  additionalPaymentCad: 25,
});
