# WealthWise — Investment Transactions & XIRR Refactor

## Context
The app is already built. This instruction refactors the Investment entity to support
transaction-level tracking and XIRR-based return calculation. Read the entire instruction
before writing any code. Make all changes in one coherent pass.

---

## What needs to change

### 1. New database table: `investmentTransactions`

Add to `src/db/db.js`:

```javascript
investmentTransactions: '++id, investment_id, date, type'
```

Full schema for each row:
```
id              string UUID
investment_id   string — references investments.id
date            string ISO date 'YYYY-MM-DD' — exact transaction date
type            enum: 'Buy' | 'Sell' | 'Dividend' | 'Bonus' | 'InterestCredit' | 'Contribution' | 'Withdrawal'
amount          number — always positive, in the investment's currency
units           number | null — for unit-based investments (stocks, MFs, ETFs); null for PPF/FD/401k
price_per_unit  number | null — for unit-based; null otherwise
notes           string
created_at      string ISO datetime
```

**Transaction type guide:**
- `Buy` — purchasing units/shares (equity, MF, ETF)
- `Sell` — selling units/shares (negative cash flow back to investor)
- `Contribution` — depositing money without units (PPF, EPF, 401k, FD)
- `Withdrawal` — taking money out (partial redemption)
- `Dividend` — dividend received (positive cash flow, money in)
- `Bonus` — bonus units received (units only, no cash)
- `InterestCredit` — interest added to balance (PPF annual interest, FD interest)

---

### 2. Remove `invested_amount` from the Investment entity

Remove the `invested_amount` field from:
- The Dexie schema
- The investment form
- All components that display it
- The seed data

Replace all usages of `invested_amount` with computed values derived from transactions
(see XIRR section below).

Keep these fields on the Investment record — they are still needed:
- `current_value` — manually updated monthly, used as terminal value in XIRR
- `current_units` — add this new field; total units currently held (computed from transactions
  but also stored for quick display without recalculating every time)
- `expected_return` — unchanged, used for goal projection
- `goalAllocations` / goalLinks — unchanged

---

### 3. New hook: `useInvestmentTransactions`

Create `src/hooks/useInvestmentTransactions.js`:

```javascript
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useInvestmentTransactions(investmentId) {
  const transactions = useLiveQuery(
    () => investmentId
      ? db.investmentTransactions
          .where('investment_id').equals(investmentId)
          .sortBy('date')
      : Promise.resolve([]),
    [investmentId]
  );

  const addTransaction = async (data) => {
    const tx = {
      ...data,
      id: uid(),
      investment_id: investmentId,
      created_at: new Date().toISOString(),
    };
    await db.investmentTransactions.add(tx);

    // Recompute and update current_units on the parent investment
    // (only for unit-based investments)
    if (data.units != null) {
      const allTx = await db.investmentTransactions
        .where('investment_id').equals(investmentId).toArray();
      const units = allTx.reduce((sum, t) => {
        if (['Buy', 'Bonus'].includes(t.type))  return sum + (t.units || 0);
        if (['Sell'].includes(t.type))           return sum - (t.units || 0);
        return sum;
      }, 0);
      await db.investments.update(investmentId, { current_units: units });
    }
  };

  const deleteTransaction = async (id) => {
    await db.investmentTransactions.delete(id);
  };

  return {
    transactions: transactions ?? [],
    addTransaction,
    deleteTransaction,
  };
}
```

---

### 4. XIRR implementation

Add to `src/utils/finance.js`:

```javascript
/**
 * XIRR — Extended Internal Rate of Return
 * Calculates the annualised return for a series of cash flows at irregular intervals.
 *
 * @param {Array<{date: Date, amount: number}>} cashFlows
 *   Outflows (money you pay in) must be NEGATIVE.
 *   Inflows (money you receive, or current value as terminal) must be POSITIVE.
 * @returns {number|null} annualised rate as a decimal (e.g. 0.12 for 12%), or null if no solution
 */
export function xirr(cashFlows, guess = 0.1) {
  if (!cashFlows || cashFlows.length < 2) return null;

  // Ensure there is at least one negative and one positive cash flow
  const hasNegative = cashFlows.some(cf => cf.amount < 0);
  const hasPositive = cashFlows.some(cf => cf.amount > 0);
  if (!hasNegative || !hasPositive) return null;

  const firstDate = cashFlows[0].date;

  // Days between first date and each cash flow date (fractional years)
  const years = cashFlows.map(cf =>
    (cf.date - firstDate) / (365.25 * 24 * 3600 * 1000)
  );

  // NPV at rate r
  const npv = (r) =>
    cashFlows.reduce((sum, cf, i) => sum + cf.amount / Math.pow(1 + r, years[i]), 0);

  // Derivative of NPV
  const dnpv = (r) =>
    cashFlows.reduce((sum, cf, i) =>
      sum - years[i] * cf.amount / Math.pow(1 + r, years[i] + 1), 0);

  // Newton-Raphson iteration
  let rate = guess;
  for (let i = 0; i < 100; i++) {
    const n = npv(rate);
    const d = dnpv(rate);
    if (Math.abs(d) < 1e-12) break;
    const newRate = rate - n / d;
    if (Math.abs(newRate - rate) < 1e-8) return newRate;
    rate = newRate;
    if (rate <= -1) rate = -0.999; // Prevent going below -100%
  }
  return null; // Did not converge
}

/**
 * Build XIRR cash flows from investment transactions + current value.
 * Call this to get the inputs for xirr().
 */
export function buildXirrCashFlows(transactions, currentValue, currentDate = new Date()) {
  if (!transactions || transactions.length === 0) return null;

  const flows = transactions
    .filter(t => t.type !== 'Bonus') // Bonus units have no cash value at time of grant
    .map(t => {
      const isOutflow = ['Buy', 'Contribution'].includes(t.type);
      const isInflow  = ['Sell', 'Dividend', 'Withdrawal'].includes(t.type);
      // InterestCredit: not a cash flow (money stays in), skip for XIRR
      if (t.type === 'InterestCredit') return null;
      return {
        date:   new Date(t.date),
        amount: isOutflow ? -t.amount : isInflow ? +t.amount : null,
      };
    })
    .filter(f => f !== null && f.amount !== null);

  if (flows.length === 0) return null;

  // Terminal value: current market value (what you'd receive if you sold today)
  flows.push({ date: currentDate, amount: currentValue });

  return flows;
}

/**
 * Convenience: compute XIRR % for an investment.
 * Returns null if insufficient data, a percentage number otherwise (e.g. 12.4 for 12.4%).
 */
export function calcXirr(transactions, currentValue) {
  const flows = buildXirrCashFlows(transactions, currentValue);
  if (!flows) return null;
  const rate = xirr(flows);
  if (rate === null) return null;
  return parseFloat((rate * 100).toFixed(2));
}

/**
 * Total amount invested (sum of all Buy/Contribution transactions).
 * Used for display alongside XIRR.
 */
export function totalInvested(transactions) {
  return (transactions || [])
    .filter(t => ['Buy', 'Contribution'].includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Absolute return % — simple (current - invested) / invested.
 * Shown alongside XIRR for context.
 */
export function absoluteReturn(transactions, currentValue) {
  const invested = totalInvested(transactions);
  if (!invested || invested === 0) return null;
  return parseFloat((((currentValue - invested) / invested) * 100).toFixed(2));
}
```

---

### 5. New component: TransactionForm

Create `src/components/forms/TransactionForm.jsx`:

```jsx
// Form to add a single transaction to an investment.
// Props: investmentType (string), onSave (fn), onClose (fn)
```

Fields:
- **Date** — date picker, required, defaults to today
- **Type** — Select dropdown. Options depend on `investmentType`:
  - Unit-based (Mutual Fund, ETF, Equity): `Buy | Sell | Dividend | Bonus`
  - Non-unit (PPF, EPF, Fixed Deposit, 401k, Fixed Income): `Contribution | Withdrawal | InterestCredit`
  - Pension: `Contribution | Withdrawal | InterestCredit`
- **Amount** — number, required, always positive
- **Units** — number, shown only for unit-based types and only for Buy/Sell/Bonus transactions
- **Price per unit** — number, shown only when Units is shown; auto-calculates if Amount and Units both filled
- **Notes** — text, optional

Validation:
- For Buy/Sell: if units entered, price_per_unit must also be entered (or auto-compute from amount/units)
- Amount must be > 0

---

### 6. Update InvestmentForm

Remove `invested_amount` field entirely.

Add one new field: **Current Units** (optional, number) — shown only for unit-based investment types (Mutual Fund, ETF, Equity). Pre-filled from `current_units` on the investment record if editing. Hint text: "Total units currently held — auto-updated when you add transactions."

---

### 7. Update Investment detail Drawer

Replace the current return display with:

```
Total Invested    ₹X,XX,XXX     (sum of all Buy/Contribution transactions)
Current Value     ₹X,XX,XXX     (manually updated)
Absolute Return   +XX.X%        (current - invested / invested)
XIRR              +XX.X% p.a.   (time-weighted, shown in a slightly larger font, primary metric)
Transactions      N entries      (link/button to open transaction history)
```

Show XIRR prominently. If there are no transactions yet, show "Add transactions to calculate XIRR" with a button.

---

### 8. New component: TransactionHistory

Create `src/components/shared/TransactionHistory.jsx`.

Renders inside the Investment Drawer (or as a sub-section below the detail rows) when the user clicks "View Transactions".

Display as a table:
```
Date        | Type           | Amount      | Units  | Price/Unit | Notes
2024-01-05  | Buy            | ₹25,000     | 820    | ₹30.49     |
2024-02-05  | Buy            | ₹25,000     | 791    | ₹31.60     | Monthly SIP
2024-03-01  | Contribution   | ₹12,500     | —      | —          | PPF deposit
```

Actions per row: Delete (with confirm). No edit — delete and re-add if wrong.

Below the table, show a "+ Add Transaction" button that opens the TransactionForm.

---

### 9. Update Investments page table

Replace the current "Invested" and "Return" columns with:

```
Investment | Type | Current Value | Invested | XIRR | Exp. Return | Goals
```

Where:
- **Invested** = `totalInvested(transactions)` — computed from transaction hook
- **XIRR** = `calcXirr(transactions, current_value)` — shown as `+12.4% p.a.` in green, or `—` if no transactions yet

For performance, pre-load all transactions for all investments in one query at the page level:
```javascript
const allTransactions = useLiveQuery(() => db.investmentTransactions.toArray());
// Then group by investment_id in a Map for O(1) lookup per investment
```

---

### 10. Update seed data

For each existing seed investment, add a few representative transactions to
`src/db/seeds.js` so XIRR works on first run. Use realistic historical dates.

**Example for Mirae Asset Flexi Cap (SIP since Jan 2019):**
```javascript
// ~18 transactions, monthly SIP of ₹25,000
// Use approximate NAV values for each date
{ investment_id: 'inv1', date: '2019-01-05', type: 'Buy', amount: 25000, units: 1205, price_per_unit: 20.75, notes: 'SIP' },
{ investment_id: 'inv1', date: '2019-02-05', type: 'Buy', amount: 25000, units: 1189, price_per_unit: 21.02, notes: 'SIP' },
// ... continue quarterly through to 2026
```

You don't need exact historical NAVs — approximate values that trend upward at ~13% p.a. are fine for demonstration. The XIRR will compute correctly from whatever dates and amounts you use.

**For PPF (annual contribution):**
```javascript
{ investment_id: 'inv4', date: '2017-04-05', type: 'Contribution', amount: 150000, units: null, price_per_unit: null, notes: 'FY 2017-18' },
{ investment_id: 'inv4', date: '2018-04-05', type: 'Contribution', amount: 150000, units: null, price_per_unit: null, notes: 'FY 2018-19' },
// ... through 2026
```

**For VOO ETF (lump sum + occasional buys):**
```javascript
{ investment_id: 'inv3', date: '2021-06-15', type: 'Buy', amount: 6000,  units: 20,  price_per_unit: 300,  notes: 'Initial' },
{ investment_id: 'inv3', date: '2022-03-10', type: 'Buy', amount: 3500,  units: 10,  price_per_unit: 350,  notes: '' },
{ investment_id: 'inv3', date: '2023-08-20', type: 'Buy', amount: 2500,  units: 8,   price_per_unit: 312,  notes: '' },
```

---

### 11. Update Quick Update modal

The Investments tab in Quick Update already updates `current_value`. No change needed there.

Optionally add a note below each investment row: "X transactions · XIRR: +12.4% p.a." so the user can see the return while updating values.

---

### 12. Migration note for existing data

If the database already has investment records with `invested_amount` populated:

```javascript
// In db.js, add a version upgrade:
db.version(2).stores({
  // same as version 1 plus:
  investmentTransactions: 'id, investment_id, date, type',
}).upgrade(async tx => {
  // For any investment that has invested_amount but no transactions,
  // create a single synthetic "Buy" transaction dated at start_date
  const investments = await tx.table('investments').toArray();
  for (const inv of investments) {
    if (inv.invested_amount && inv.invested_amount > 0) {
      const txCount = await tx.table('investmentTransactions')
        .where('investment_id').equals(inv.id).count();
      if (txCount === 0) {
        await tx.table('investmentTransactions').add({
          id: uid(),
          investment_id: inv.id,
          date: inv.start_date || '2020-01-01',
          type: ['Mutual Fund','ETF','Equity'].includes(inv.investment_type) ? 'Buy' : 'Contribution',
          amount: inv.invested_amount,
          units: inv.current_units || null,
          price_per_unit: null,
          notes: 'Migrated from invested_amount',
          created_at: new Date().toISOString(),
        });
      }
    }
  }
});
```

---

## Summary of files to create or modify

**Create:**
- `src/hooks/useInvestmentTransactions.js`
- `src/components/forms/TransactionForm.jsx`
- `src/components/shared/TransactionHistory.jsx`

**Modify:**
- `src/db/db.js` — add `investmentTransactions` table, add version 2 migration
- `src/utils/finance.js` — add `xirr`, `buildXirrCashFlows`, `calcXirr`, `totalInvested`, `absoluteReturn`
- `src/hooks/useInvestments.js` — remove `invested_amount` handling, add `current_units`
- `src/components/forms/InvestmentForm.jsx` — remove `invested_amount`, add `current_units`
- `src/pages/Investments.jsx` — update table columns, pre-load all transactions, show XIRR
- `src/db/seeds.js` — add transaction seed rows for all investments
- `src/components/shared/QuickUpdateModal.jsx` — optionally show XIRR in investment rows

**Do not change:**
- Goal projection logic — it uses `current_value` and `expected_return`, both of which remain
- Quick Update flow — still updates `current_value` monthly
- Any other section (Assets, Accounts, Goals, Insurance, Liabilities)

---

## Verification checklist

After implementing, verify:
- [ ] Adding a Buy transaction updates `current_units` on the investment
- [ ] XIRR displays correctly on the Investments page for seed investments
- [ ] XIRR shows `—` gracefully when no transactions exist yet
- [ ] Transaction history table shows all transactions sorted by date ascending
- [ ] Deleting a transaction recalculates `current_units` correctly
- [ ] Existing investment records without transactions still display (gracefully, with `—` for XIRR)
- [ ] Version 2 migration runs cleanly on an existing database
- [ ] Goal projections are unaffected (still use `current_value` + `expected_return`)
