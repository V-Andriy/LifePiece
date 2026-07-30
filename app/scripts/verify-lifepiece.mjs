import assert from "node:assert/strict";
import {
  calculateRequiredAndRemaining,
  formatDuration,
  moneyToWorkHours,
  simulateCreditCard,
  simulatePurchase,
} from "../src/lib/domain/lifepiece/engine.ts";

const closeTo = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 0.000_001, `${actual} != ${expected}`);

closeTo(moneyToWorkHours(30, 20), 1.5);
assert.equal(formatDuration(25 / 60), "25m");
assert.equal(formatDuration(1.5), "1h 30m");
assert.equal(formatDuration(12 + 5 / 60), "12h 05m");
assert.equal(formatDuration(110 + 43 / 60), "110h 43m");

assert.equal(calculateRequiredAndRemaining([{ hours: 120 }], 160).remainingOrShortfallHours, 40);
assert.equal(calculateRequiredAndRemaining([{ hours: 180 }], 160).remainingOrShortfallHours, -20);

const baseAllocation = [
  { category: "housing", label: "Housing", amountCad: 800, hours: 40, share: 1 },
];
const purchase = simulatePurchase({
  amountCad: 400,
  category: "groceries",
  categoryAllocations: baseAllocation,
  effectiveNetHourlyRate: 20,
  projectedMonthlyWorkHours: 160,
  shiftHours: 8,
  shiftStartHour: 9,
});
assert.equal(purchase.formattedPurchaseTime, "20h");
assert.equal(purchase.yourTimeStartsAt, "12:00 PM");

const overflow = simulatePurchase({
  amountCad: 8_000,
  category: "groceries",
  categoryAllocations: baseAllocation,
  effectiveNetHourlyRate: 20,
  projectedMonthlyWorkHours: 160,
  shiftHours: 8,
});
assert.ok(overflow.nextShiftOverflowHours > 0);

const card = {
  cardId: "CC-TEST",
  workerId: "W-TEST",
  providerLabel: "Synthetic Test Card",
  accountLastFour: "0000",
  creditLimitCad: 5_000,
  currentBalanceCad: 1_200,
  statementBalanceCad: 1_200,
  aprPercent: 24,
  minimumPaymentCad: 40,
  plannedPaymentCad: 100,
  statementDate: "2026-06-30",
  paymentDueDate: "2026-07-21",
  lastPaymentAmountCad: 100,
  lastPaymentDate: "2026-06-21",
  interestChargedCad: 24,
  accountStatus: "open",
  dataSource: "synthetic_demo",
};
const cardResult = simulateCreditCard({ account: card, effectiveNetHourlyRate: 20 });
closeTo(cardResult.estimatedMonthlyInterestCad, 24);
closeTo(cardResult.estimatedMonthlyInterestHours, 1.2);

assert.throws(() => moneyToWorkHours(10, 0), /greater than zero/);
assert.throws(() => moneyToWorkHours(10, Number.NaN), /finite/);

console.log("LifePiece calculation verification passed (12 assertions).");
