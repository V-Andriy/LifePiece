Traditional budgets tell workers where their money goes. LifePiece shows how much of their working life their lifestyle, obligations, and debt already require.

# LifePiece

> What is each hour of this workday working for?

LifePiece is an interface-first financial-awareness prototype that translates Canadian-dollar balances, purchases, recurring obligations, fees, and debt into a worker's own net working hours. Instead of another category chart, it makes a finite shift visible: some time pays for essentials, some serves past choices and interest, some protects a buffer, and the rest is finally the worker's.

## The problem

Money becomes abstract at exactly the moments when its consequences matter most. A card makes a purchase instantaneous; debt moves it into future work; and a monthly budget hides the effect of volatile hours and pay. Dollar totals answer *what was spent*, but not *how much life will it take to earn back?*

LifePiece restores that missing unit without blame. Essentials are not failures, debt does not define a person, and the interface explains every allocation so a worker can decide whether a tradeoff is worth their time.

## One loop, three horizons

1. **Month — see the promise.** Recurring obligations and historical spending establish how much of a typical month's working capacity is already claimed.
2. **Week — face the change.** Scheduled shifts, purchases, obligations, and remaining buffer reveal whether the month is moving toward time owned or time overcommitted.
3. **Day — feel the cost.** A custom shift allocation turns those claims into hours and minutes, including overflow beyond the current shift.

A purchase or extra-payment scenario then closes the loop: LifePiece shows where that choice begins in the shift, how long it takes to earn, what spills into future work, or how many hours it reclaims.

## Why it is different

| Judge lens | LifePiece's answer |
| --- | --- |
| Human impact | Makes financial tradeoffs tangible in a unit workers already feel: their own time. |
| Innovation | Reframes the workday itself as a living budget instead of placing another chart beside dollar totals. |
| Technical execution | Uses deterministic, inspectable formulas over granular earnings, transaction, obligation, and advance records. |
| Demo clarity | Connects a high-level month to a changing week and one finite day, then makes a scenario visible immediately. |
| Responsible design | Separates facts from assumptions, avoids moral judgment, and measures success in hours reclaimed. |

## Explainable calculation model

For the selected completed period, the core conversion is:

```text
effective net hourly rate = sum(net_pay_cad) / sum(hours_worked)
expense hours             = amount_cad / effective net hourly rate
required hours            = sum(projected amounts) / effective net hourly rate
signed remaining hours    = projected work hours - required hours
```

Projected monthly work capacity is the deterministic average of completed calendar months. Category spending uses average monthly debit totals and excludes transactions tagged to a recurring `obligation_id` when the corresponding obligation is represented separately, preventing double counting. The day view distributes the same claims proportionally across a shift while retaining the exact underlying amounts.

The purchase model returns the purchase's work duration, its start point in the shift, and any overflow. The credit-card scenario uses:

```text
monthly interest          = balance * (APR / 100 / 12)
payment principal         = max(0, payment - monthly interest)
hours reclaimed           = extra payment / effective rate
                            + one-month interest avoided / effective rate
```

These outputs are transparent estimates for reflection, not financial advice or a claim that one person's time has a market value.

## Demo profiles

The prototype uses three purposefully contrasting profiles from completed April–June 2026 records. They demonstrate range; they are not population statistics.

| Worker | Selection reason | Net pay / hours | Effective rate | Avg. work hours/month | Avg. debits/month |
| --- | --- | ---: | ---: | ---: | ---: |
| `W-0035` | Lowest observed effective rate | $4,958.47 / 399.1 h | $12.42/h | 133.03 h | $1,701.55 |
| `W-0068` | Highest normalized recurring-obligation load | $11,620.99 / 415.5 h | $27.97/h | 138.50 h | $3,948.52 |
| `W-0157` | Highest observed effective rate | $17,428.41 / 498.5 h | $34.96/h | 166.17 h | $4,069.72 |

## Data and provenance

All inputs are local mock hackathon data in `data/`; no bank connection, credentials, or real personal financial records are used. The bundle covers 220 synthetic worker IDs (`W-0001`–`W-0220`).

| Dataset | Rows | Coverage | Role |
| --- | ---: | --- | --- |
| `workers.csv` | 220 | 220 worker profiles | Pay pattern, household, occupation, commute, and burden context |
| `daily_earnings.csv` | 12,204 | Apr 1–Jun 30, 2026 | Hours, gross pay, tips, deductions, net pay, and payout method |
| `transactions.csv` | 31,726 | Apr 1–Jul 5, 2026 | Credits/debits, essential flags, categories, balances, and obligation links |
| `recurring_obligations.csv` | 849 | 220 workers | Monthly/biweekly commitments, due dates, autopay, and essential flags |
| `earned_wage_advances.csv` | 535 | Apr 1–Jun 30, 2026; 128 workers | Advance amount, fee, status, repayment source, and reason code |
| `weekly_cashflow_summary.csv` | 3,072 | Week starts Mar 30–Jun 29, 2026 | Weekly income, expense, advances, buffer estimate, and balance signal |

> **Synthetic credit-card disclosure:** the bundled CSVs contain no credit-card balance, APR, minimum-payment, or statement data. Any such values in the demo are explicit synthetic scenario inputs—not facts inferred about a worker—and remain separate from earned-wage advances.

## Architecture

```text
local mock CSVs -> deterministic TypeScript calculations -> typed view model
                                                         -> Next.js interface
                                                         -> custom shift allocation
```

- `app/` — Next.js App Router, React, and TypeScript application
- `app/src/components/ui/` — small shadcn/Radix primitive layer
- Tailwind CSS — responsive styling and visual tokens
- `data/` — immutable local mock inputs

The prototype is intentionally local-first: no backend, database, authentication, analytics, banking connection, or AI chatbot is required. Calculation logic is kept separate from presentation so every displayed hour can be traced to an input and formula.

## Run locally

From the repository root:

```bash
cd app
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Verify the project with:

```bash
pnpm lint
pnpm build
```

## Limits and responsible next steps

This is a hackathon prototype built from mock data and selected scenarios. Monthly averages flatten seasonality and irregular shocks; the debt model does not reproduce every statement rule, grace period, fee, or full payoff schedule; and results are neither financial advice nor a measure of human worth.

Future work could add consent-based payroll and transaction import, configurable schedules and pay rules, full statement-aware debt projections, saved scenarios, broader accessibility testing, and validation with workers—while preserving local explanations and a clear distinction between observed facts and assumptions.

Most importantly, **LifePiece is not designed to make people work more.** It never treats another shift as the default solution. Progress means fewer future hours claimed by avoidable spending, fees, and interest: more of life reclaimed.
