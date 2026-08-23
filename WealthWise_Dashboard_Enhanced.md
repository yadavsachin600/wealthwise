# WealthWise — Enhanced Dashboard

## Overview
Rebuild the Dashboard page to match the reference layout described below.
Install Recharts for all charts. Read the entire instruction before writing any code.

---

## Install dependency
```bash
npm install recharts
```

---

## Layout — 5 rows top to bottom

```
Row 1: [Net Worth card] [Monthly Savings Rate] [FIRE Progress] [Quick Update button]
Row 2: [Net Worth Trend chart — 60% width] [Income vs Expense donut — 40% width]
Row 3: [Goals Progress — 50% width] [Investments Overview — 50% width]
Row 4: [Safety Net — 33%] [Upcoming Payments — 33%] [top Goal Projection summary — 33%]
Row 5: [Retirement Projection chart — full width]
```

All rows use CSS grid. Gap between cards: 16px. Card border-radius: 12px.

---

## Row 1 — Hero stat cards

### Net Worth card
- Large number: net worth in display currency
- Sub-line: change vs last month from UpdateLog
  - Query: latest UpdateLog entries grouped by entity, compute net worth at
    (today) minus net worth at (30 days ago)
  - Show: `▲ ₹1.25L (3.4%) vs last month` in green, or red if negative
- Small sparkline (last 6 months of net worth from UpdateLog)
  - Use Recharts `<AreaChart>` with no axes, no tooltip, just the line shape
  - Height: 48px

### Monthly Savings Rate card
- Large %: `(totalIncome - totalExpenses) / totalIncome * 100`
- Sub: `₹X.XL saved of ₹X.XL income`
- Progress bar at bottom

### FIRE Progress card
- Find the goal with `goal_type === 'Retirement'`
- FIRE % = `currentINR / target_amount * 100`
- Show: `21%` large, `₹X.XL / ₹X.XL Target Corpus` below
- Progress bar at bottom
- If no Retirement goal exists, show "Set a Retirement goal →" link

### Quick Update button
- Prominent button, top right of header row
- Opens existing QuickUpdateModal

---

## Row 2 — Net Worth Trend + Income vs Expense

### Net Worth Trend (Recharts AreaChart)
- Data source: UpdateLog
- Query all UpdateLog rows, group by month, compute net worth snapshot
  for each month by summing the latest value of each entity up to that month
- X axis: month labels (Jan, Feb, Mar…)
- Y axis: net worth in lakhs (₹L)
- Single green area line
- Tooltip showing exact net worth on hover
- Period toggle: `This Year | Last Year | All Time` — filter UpdateLog accordingly
- Height: 220px

**UpdateLog query pattern:**
```javascript
// Get net worth history
const getNetWorthHistory = async (walletId) => {
  const logs = await db.updateLog
    .where('wallet_id').equals(walletId)
    .sortBy('created_at');

  // Group by month, for each month compute the net worth
  // by taking the latest value of each entity up to that month end
  // Returns: [{ month: 'Jan 2026', netWorth: 3840000 }, ...]
};
```

If UpdateLog is empty (new user, no Quick Updates done yet), show:
"Update your values monthly to see your net worth trend here."

### Income vs Expense (Recharts PieChart / donut)
- Center text: `Savings ₹X.XL (XX%)`
- Two segments only: Income (green) and Expense (red/orange)
- Right side legend:
  - Needs (Fixed expenses): amount + %
  - Wants (Variable + Discretionary expenses): amount + %
  - Investments (SIP amounts from investments): amount + %
  - Others (remaining): amount + %
- Map expense categories:
  - Needs = Fixed expenses + EMIs
  - Wants = Variable + Discretionary expenses
  - Investments = sum of `sip_amount` across all active investments
  - Others = any expense not categorised above

---

## Row 3 — Goals Progress + Investments Overview

### Goals Progress
- Header: "Goals Progress" + "View all →" link to /goals
- List top 4 goals by priority, sorted by `priority` field
- Each row:
  - Icon (emoji) + goal name + target year
  - Progress bar (currentINR / target_amount)
  - `₹X.XL / ₹X.XL` below bar
  - % on the right

### Investments Overview (Recharts PieChart / donut)
- Header: "Investments Overview"
- Top left: Total Value in large text
- Top right: `XIRR (All)` — aggregate XIRR across ALL investments
  - Build cash flows: all transactions from all investments (outflows negative)
  - Terminal value: sum of all current_value
  - Run single XIRR over the combined set
  - Show as `13.4%` in green
- Donut: segment by `investment_type`
- Legend on right: type name, value (₹X.XL), percentage
- "View all investments →" link

---

## Row 4 — Safety Net + Upcoming Payments + Goal Projection Summary

### Safety Net card
Show three items:

**Emergency Fund**
- Find goal with `goal_type === 'EmergencyFund'`
- Find accounts tagged for emergency (or just use total liquid accounts: Savings + Checking + Cash)
- Months covered = total liquid balance / monthly expenses (normalised)
- Status: Healthy (≥6 months, green), Moderate (3–6, amber), Low (<3, red)

**Term Insurance**
- Sum cover_amount of all insurance with `insurance_type === 'Life'` or `=== 'Term'`
- Show total cover, status "Covered" in green

**Health Insurance**
- Sum cover_amount of all insurance with `insurance_type === 'Health'`
- Show total cover, list insured_members
- "View all insurance →" link

### Upcoming Payments card
- Header: "Upcoming Payments" + "View all →"
- Show next 4–5 upcoming financial obligations, sorted by days until due
- Sources:
  - Liabilities: EMI due — use a fixed due day (1st of next month) since we
    don't store EMI due day; label as "Home Loan EMI", "Car Loan EMI" etc.
  - Insurance: `premium_due_date` field — show policies due within 60 days
  - Non-monthly expenses: estimate next due date from frequency
    (Annual → same month next year, Quarterly → 3 months from created_at, etc.)
- Each row: icon (🏠/🛡/📋/📈) + label + "Due in X days" + amount

**Days-until logic:**
```javascript
const daysUntil = (dateStr) => {
  const due = new Date(dateStr);
  const today = new Date();
  return Math.ceil((due - today) / (1000 * 60 * 60 * 24));
};
```

### Goal Projection Summary card (top Retirement goal)
- Find `goal_type === 'Retirement'`
- Show:
  - Target Corpus: `₹X.XCr`
  - Projected Corpus: `₹X.XCr` (from `computeGoals` projectedINR)
  - Gap: `₹X.XL` in red if deficit
  - Additional SIP needed: back-calculate from deficit
    ```javascript
    // Solve for PMT in FV_SIP equation:
    // deficit = PMT × ((1+r/12)^(n×12) - 1) / (r/12)
    // PMT = deficit × (r/12) / ((1+r/12)^(n×12) - 1)
    const additionalSIP = (deficit, rPct, years) => {
      const r = rPct / 100 / 12;
      const n = years * 12;
      if (r === 0) return deficit / n;
      return deficit * r / (Math.pow(1 + r, n) - 1);
    };
    ```
  - Show: "Increase SIP by ₹X,XXX/month to stay on track"

---

## Row 5 — Retirement Projection Chart (Recharts LineChart)

- Full width card
- Header: "Retirement Projection (Age XX)" — compute age from a birth year
  stored in the User record (add `birth_year` field to users table if not present,
  default to 1990 for seed data, make it editable in a future Settings page)
- Two lines:
  - **Projected** (solid blue): year-by-year projected corpus
    - For each year from today to target_year, compute:
      `projectInvestment` for all retirement-linked investments accumulated to that year
  - **Target** (dashed green): straight line from 0 to target_amount at target_year
- X axis: Age (Today 35 → Retirement 55) — derived from birth_year
- Y axis: Corpus in Cr
- Tooltip: show both projected and target values on hover
- Right panel: Gap summary + "Increase SIP by ₹X,XXX/month" call to action
- Height: 260px

**Year-by-year projection data:**
```javascript
const buildRetirementProjection = (retirementGoal, linkedInvestments, currentYear) => {
  const years = retirementGoal.target_year - currentYear;
  return Array.from({ length: years + 1 }, (_, i) => {
    const year = currentYear + i;
    const projected = linkedInvestments.reduce((sum, inv) => {
      return sum + projectInvestment(inv, inv.allocationPct, year, currentYear, exchangeRate);
    }, 0);
    const target = (retirementGoal.target_amount / years) * i; // linear ramp
    return { year, age: birthYear ? (year - birthYear) : null, projected, target };
  });
};
```

---

## What NOT to build in this pass
- Financial Health Score gauge (scoring rubric not defined)
- Insights & Recommendations engine (rules not defined)
- Dark mode toggle (Phase 2)
- Notifications bell
- These can all be added later without touching the rest of the dashboard

---

## Files to modify
- `src/pages/Dashboard.jsx` — full rewrite
- `src/utils/finance.js` — add `additionalSIP` function
- `src/db/db.js` — add `birth_year` to users schema if not present

## Files to create
- `src/utils/updateLogQueries.js` — net worth history query logic

---

## Chart colour palette (consistent with app design tokens)
```javascript
const CHART_COLORS = {
  primary:  '#2563EB',
  accent:   '#0EA472',
  warn:     '#D97706',
  danger:   '#DC2626',
  indigo:   '#4F46E5',
  purple:   '#7C3AED',
  pink:     '#DB2777',
  gray:     '#94A3B8',
};
// Investment type colours for donut:
'Mutual Fund':    '#2563EB',
'ETF':            '#0EA472',
'Equity':         '#4F46E5',
'Fixed Income':   '#D97706',
'Fixed Deposit':  '#2563EB',
'Pension':        '#7C3AED',
'Bonds':          '#94A3B8',
'REIT':           '#DB2777',
```

---

## Graceful empty states
Every chart and computed section must handle missing data gracefully:
- No UpdateLog entries → show placeholder text, no crash
- No Retirement goal → show "Set a retirement goal to see projection"
- No transactions → XIRR shows `—`
- No insurance → Safety Net shows "No policies added"

Never let a missing or null value break the dashboard render.
