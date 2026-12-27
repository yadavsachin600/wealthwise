# WealthWise — Project Brief & Build Status
**Version 1.0 · December 2026 · Web Browser Build**

---

## 1. What Was Built

A personal finance management web app for a couple (Rahul & Sneha, one shared household) to track their complete financial picture — assets, bank accounts, investments, income, expenses, debts, goals, and insurance — entirely offline in the browser with no cloud dependency.

Built from a single-file prototype (`src/App.jsx`). The UI was not redesigned — it was extracted faithfully.

---

## 2. User Context

- Two users: **Rahul** (Self) and **Sneha** (Partner), one shared Wallet
- India-primary household with US financial exposure
- Dual currency: **INR (₹)** and **USD ($)**, with a manual exchange rate snapshot
- Assets and income split across India and US

### Core Principles
- **Offline-first**: all data lives in the browser via IndexedDB (Dexie.js). No backend, no API calls, no auth server.
- **No cloud sync in V1**: user owns their data entirely. JSON export/import is the only data portability.
- **Manual updates**: no live price feeds. User updates investment values, account balances, and asset values manually via the monthly Quick Update flow.
- **Dual currency throughout**: every monetary value stored in its original currency. Conversion to display currency happens at render time using the latest stored ExchangeRate.

---

## 3. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18 + Vite | Scaffolded with `npm create vite` |
| Language | JavaScript (JSX) | No TypeScript in V1 |
| Database | Dexie.js v3 (IndexedDB) | Offline, browser-native; `useLiveQuery` for reactivity |
| Routing | React Router v6 | `BrowserRouter` + nested layout via `Outlet` |
| State | React Context + useState | AppContext: walletId, currentUser, displayCurrency, exchangeRate, currentYear |
| Charts | Recharts | AreaChart, PieChart, LineChart on Dashboard |
| Styling | Inline styles only | Design tokens in `src/utils/constants.js` as `C` and `FONT` |
| Font | Plus Jakarta Sans (Google Fonts) | In `index.html` |
| Build | Vite | `npm run dev` / `npm run build` |
| Toast | Custom useToast hook + Toast component | No external library |

**Intentionally excluded:** Redux, Zustand, Tailwind, Prisma, any backend framework, any authentication library, any external API calls.

---

## 4. Actual File Structure

```
wealthwise/
├── index.html                        # Google Fonts link
├── vite.config.js
├── package.json
├── .claude/launch.json               # Dev server config (autoPort: true)
├── src/
│   ├── App.jsx                       # Original single-file prototype (reference only)
│   ├── main.jsx                      # Entry point — seeds DB on first run
│   ├── index.css                     # Global reset + scrollbar styles
│   ├── db/
│   │   ├── db.js                     # Dexie DB definition — v1, v2, v3 migrations
│   │   └── seeds.js                  # Seed data for first run
│   ├── context/
│   │   └── AppContext.jsx            # Global state provider
│   ├── hooks/
│   │   ├── useAssets.js
│   │   ├── useAccounts.js
│   │   ├── useInvestments.js         # Includes investmentTransactions sub-queries
│   │   ├── useGoals.js
│   │   ├── useIncome.js
│   │   ├── useExpenses.js
│   │   ├── useInsurance.js
│   │   ├── useLiabilities.js
│   │   ├── useUpdateLog.js
│   │   ├── useInvestmentTransactions.js
│   │   └── useToast.js
│   ├── utils/
│   │   ├── currency.js               # toINR, fmtFull, fmtShort, toMonthly, freqLabel
│   │   ├── finance.js                # fvLump, fvSIP, projectInvestment, computeGoals, xirr, additionalSIP
│   │   ├── uid.js                    # uid() UUID generator
│   │   ├── constants.js              # Design tokens: C (colors), FONT
│   │   ├── dataPortability.js        # JSON export/import logic
│   │   └── updateLogQueries.js       # buildNetWorthHistory, buildSparkline helpers
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.jsx          # Sidebar + topbar + router outlet
│   │   │   └── Sidebar.jsx           # Collapsible nav (56px icon-only mode)
│   │   ├── ui/
│   │   │   ├── Card.jsx
│   │   │   ├── Tag.jsx
│   │   │   ├── ProgressBar.jsx
│   │   │   ├── StatCard.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── Drawer.jsx
│   │   │   ├── Confirm.jsx
│   │   │   ├── Toast.jsx
│   │   │   ├── Button.jsx
│   │   │   ├── Toggle.jsx
│   │   │   ├── CurrencyToggle.jsx
│   │   │   └── ErrorBoundary.jsx
│   │   ├── forms/
│   │   │   ├── Field.jsx             # Label + input wrapper
│   │   │   ├── AssetForm.jsx
│   │   │   ├── AccountForm.jsx
│   │   │   ├── InvestmentForm.jsx    # Includes goal-link allocation UI
│   │   │   ├── GoalForm.jsx
│   │   │   ├── IncomeForm.jsx
│   │   │   ├── ExpenseForm.jsx
│   │   │   ├── InsuranceForm.jsx
│   │   │   ├── LiabilityForm.jsx
│   │   │   └── TransactionForm.jsx   # Investment transaction add/edit
│   │   └── shared/
│   │       ├── SectionHeader.jsx
│   │       ├── DetailRow.jsx
│   │       ├── QuickUpdateModal.jsx  # Tabbed: Investments/Assets/Accounts/Liabilities
│   │       ├── ExchangeRateModal.jsx
│   │       └── TransactionHistory.jsx # Expandable per-investment transaction log
│   └── pages/
│       ├── Dashboard.jsx             # Full enhanced dashboard with Recharts (see §8)
│       ├── Assets.jsx
│       ├── Accounts.jsx              # Sorted by type then amount desc
│       ├── Income.jsx
│       ├── Investments.jsx           # Card-based redesign with XIRR, type tabs
│       ├── Goals.jsx
│       ├── Insurance.jsx
│       └── Liabilities.jsx
```

---

## 5. Database Schema (Dexie.js)

Three versioned migrations:

```javascript
// v1 — base schema
db.version(1).stores({
  wallet:               'id, name',
  users:                'id, wallet_id, display_name',
  assets:               'id, wallet_id, asset_type, country, owner, is_active',
  accounts:             'id, wallet_id, account_type, country, owner, is_active',
  liabilities:          'id, wallet_id, liability_type, country, owner, is_active, linked_asset_id',
  income:               'id, wallet_id, income_type, owner, is_active',
  expenses:             'id, wallet_id, category, is_active',
  investments:          'id, wallet_id, investment_type, country, owner, is_active',
  goals:                'id, wallet_id, goal_type, is_achieved',
  goalLinks:            'id, goal_id, investment_id',
  insurance:            'id, wallet_id, insurance_type, country, status, linked_asset_id',
  exchangeRates:        'id, effective_date',
  updateLog:            'id, wallet_id, entity_type, entity_id, created_at',
});

// v2 — investment transactions
db.version(2).stores({
  investmentTransactions: 'id, investment_id, date, type',
});

// v3 — birth_year on users (for retirement projection)
db.version(3).stores({}).upgrade(async tx => {
  await tx.table('users').toCollection().modify(user => {
    if (!user.birth_year) user.birth_year = 1990;
  });
});
```

**Key schema rules:**
- All IDs are string UUIDs from `uid()` — not Dexie auto-increment
- `goalLinks` is a join table (never inline `goalAllocations` on investments)
- Soft deletes everywhere: `is_active: false`, never hard delete
- `updateLog` is append-only, never updated or deleted
- `current_amount` on Goals is never stored — always computed from GoalLinks + Investments

---

## 6. Entity Field Reference

### Asset
```
id, wallet_id, name, asset_type, currency, current_value,
purchase_value, purchase_date, country, owner, is_active,
include_in_net_worth, notes, last_updated, created_at, updated_at
```
`asset_type`: `Real Estate | Vehicle | Gold | Jewellery | Art | Business | Other`

### Account
```
id, wallet_id, name, institution, account_type, currency,
balance, interest_rate, country, owner, account_number,
is_active, notes, created_at, updated_at
```
`account_type`: `Savings | Current | Checking | NRE | NRO | Cash | Other`
Note: Fixed Deposits are tracked as Investments, not Accounts.

### Liability
```
id, wallet_id, name, liability_type, lender, currency,
principal, outstanding, interest_rate, emi_amount,
start_date, end_date, country, owner, linked_asset_id,
is_active, notes, last_updated, created_at, updated_at
```
`liability_type`: `Mortgage | Auto | Personal | Student | CreditCard | Business | Other`

### Income
```
id, wallet_id, label, income_type, owner, currency,
amount, frequency, is_active, country, notes, created_at, updated_at
```
`income_type`: `Salary | Rental | Freelance | Dividend | Pension | Business | Other`
`frequency`: `Monthly | Quarterly | Annual`

### Expense
```
id, wallet_id, label, category, currency,
budgeted_amount, actual_amount, frequency,
is_active, notes, created_at, updated_at
```
`category`: `Fixed | Variable | Discretionary | Debt`
`frequency`: `Monthly | Quarterly | Half-Yearly | Annual`
All expense totals normalised to monthly before summing.

### Investment
```
id, wallet_id, name, investment_type, currency,
invested_amount, current_value, expected_return,
country, owner, identifier, units, sip_amount,
is_active, start_date, notes, last_updated, created_at, updated_at
```
`investment_type`: `Mutual Fund | ETF | Equity | Fixed Income | Fixed Deposit | Pension | Bonds | REIT | Other`
`identifier`: ISIN for Indian securities, ticker for US

### InvestmentTransaction
```
id, investment_id, date, type, amount, units, price_per_unit, notes, created_at
```
`type`: `Buy | Sell | Dividend | SIP`

### GoalLink (join table)
```
id, goal_id, investment_id, pct
```
`pct`: integer 1–100. Sum of pct for one investment across all goal links ≤ 100.

### Goal
```
id, wallet_id, name, goal_type, icon, target_currency,
target_amount, target_year, target_month, start_date,
color, priority, is_achieved, notes, created_at, updated_at
```
`goal_type`: `Retirement | Education | HomePurchase | EmergencyFund | Travel | Wedding | Business | Other`

### Insurance
```
id, wallet_id, policy_name, insurer, policy_number,
insurance_type, currency, cover_amount, premium_amount,
frequency, premium_due_date, policy_start_date, policy_end_date,
insured_members, linked_asset_id, country, status,
notes, created_at, updated_at
```
`insurance_type`: `Life | Health | Vehicle | Property | Term | ULIP | Travel | Other`
`status`: `Active | Due Soon | Lapsed | Expired`

### ExchangeRate
```
id, from_currency, to_currency, rate, source, effective_date, created_at
```
V1 only tracks USD→INR. Default rate: 83.5.

### UpdateLog
```
id, wallet_id, entity_type, entity_id, field_name,
old_value, new_value, currency, exchange_rate,
updated_by, note, created_at
```
Append-only. Written automatically when `investment.current_value`, `asset.current_value`, `account.balance`, or `liability.outstanding` changes.

---

## 7. Financial Utilities (`src/utils/finance.js`)

```javascript
toINR(value, currency, rate)         // USD→INR conversion
toMonthly(amount, frequency)          // normalise to monthly
fvLump(pv, rPct, years)              // future value lump sum
fvSIP(pmt, rPct, years)              // future value monthly SIP
projectInvestment(inv, pct, targetYear, currentYear, rate)  // combined lump+SIP projection
computeGoals(goals, goalLinks, investments, currentYear, rate)  // enriched goal objects
xirr(cashflows)                       // Newton-Raphson XIRR solver
additionalSIP(deficit, rPct, years)  // SIP needed to close a funding gap
```

**XIRR convention:** outflows negative (buy/invest), inflows positive (sell/dividend + terminal value). Terminal value = current_value appended as a positive flow at today's date.

**Mixed-currency aggregate XIRR:** all flows converted to INR via `toINR()` before combining. Acceptable approximation confirmed by user.

**Per-investment XIRR/return %:** computed in original currency (no conversion) so the % is correct regardless of currency.

---

## 8. Dashboard Layout (Enhanced — Recharts)

The Dashboard was fully rewritten with charts. Layout is 5 rows:

**Row 1:** Net Worth Hero (blue gradient + sparkline AreaChart + month-over-month change) | Savings Rate (ProgressBar) | FIRE Progress (ProgressBar) | Quick Update shortcut

**Row 2:** Net Worth Trend (AreaChart, This Year/Last Year/All Time toggle) | Income vs Expense (donut PieChart: Needs/Wants/Investments/Others)

**Row 3:** Goals Progress (top 4 by priority) | Investments Overview (donut PieChart by type + portfolio XIRR)

**Row 4:** Safety Net (emergency fund months, life cover, health cover) | Upcoming Payments (EMIs + insurance + non-monthly expenses) | Retirement Goal Summary (additionalSIP calculator)

**Row 5:** Retirement Projection (LineChart — Projected solid blue vs Target dashed green, age X-axis)

**Key imports used:**
```javascript
import { AreaChart, Area, PieChart, Pie, Cell, LineChart, Line,
         XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { buildNetWorthHistory, buildSparkline } from '../utils/updateLogQueries';
import { additionalSIP, projectInvestment, xirr } from '../utils/finance';
```

---

## 9. Investments Page (Redesigned)

Card-based layout (not table). Features:
- Type tabs: All / Mutual Funds / Equity / ETF / Fixed Income / Fixed Deposit / Pension / Bonds / REIT / Other
- Country filter: All / India / USA
- Summary bar: total value, total invested, absolute return %, portfolio XIRR
- Sort controls: Name / Current Value / Abs Return / XIRR
- Group headers with subtotals when viewing "All" types
- Per-card: type tag, flag emoji, name, SIP badge, 5-column metrics (Current Value, Invested, Abs Return, XIRR, Identifier/Units), goal tags
- Expandable panel per row showing `<TransactionHistory>`
- Delete confirmation via `confirm` state (never on first click)

---

## 10. Net Worth History (`src/utils/updateLogQueries.js`)

Reconstructs historical net worth from the append-only `updateLog`:

- `valueAtDate(logs, entityId, fieldName, fallback, date)` — most recent log entry ≤ date; falls back to `old_value` of earliest entry if date is before first change
- `netWorthAt(...)` — sums all entity values at a given date
- `buildNetWorthHistory(...)` — returns `[{month, netWorth}]` for 'thisYear', 'lastYear', or 'allTime'
- `buildSparkline(...)` — last 6 months of net worth

**Fallback behavior:** entities with no log entry before a date fall back to their current value, which may slightly overstate historical net worth for entities that grew over time.

---

## 11. Data Flow

```
Dexie (IndexedDB)
      ↓  useLiveQuery (reactive)
  Custom hooks  (useAssets, useInvestments, etc.)
      ↓  return live arrays
  Page components  (Dashboard, Goals, etc.)
      ↓  pass down props
  Form / modal components
      ↓  on save → hook mutation
  Hook writes to Dexie + appends UpdateLog row
      ↓
  useLiveQuery re-renders affected pages automatically
```

**Rule:** pages never call `db` directly. All reads and writes go through hooks.

---

## 12. AppContext

```javascript
// Provided globally via src/context/AppContext.jsx
{
  walletId,         // 'wallet1' — hardcoded for V1
  currentUser,      // { id, display_name, avatar_color, birth_year }
  displayCurrency,  // 'INR' | 'USD'
  setDisplayCurrency,
  exchangeRate,     // latest rate from db.exchangeRates (number)
  currentYear,      // new Date().getFullYear()
}
```

---

## 13. UI Conventions

- Sidebar collapses to icon-only mode (56px) via ☰ toggle
- Currency toggle (₹ INR / $ USD) in topbar applies globally
- Click any table row or card → opens right-side Drawer with full detail
- Edit button on rows → opens Modal with form
- Every section has an "+ Add" button in the section header
- Delete requires a Confirm dialog — never on first click
- Toast notifications for all save / delete actions (3-second auto-dismiss)
- Escape key closes any open Modal or Drawer
- Click outside Modal or Drawer closes it
- Quick Update modal accessible from Dashboard — tabbed, saves all changes in one transaction and writes UpdateLog

**Design tokens** (`src/utils/constants.js`):
```javascript
const C = {
  bg: '#F7F8FA',       surface: '#FFFFFF',      surfaceAlt: '#F1F3F7',
  border: '#E5E8EF',   borderLight: '#F0F2F6',
  primary: '#2563EB',  primaryLight: '#EFF4FF',
  accent: '#0EA472',   accentLight: '#EAFAF3',
  warn: '#D97706',     warnLight: '#FEF9EC',
  danger: '#DC2626',   dangerLight: '#FEF2F2',
  text: '#0F172A',     textMid: '#475569',      textSoft: '#94A3B8',
  indigo: '#4F46E5',   indigoLight: '#EEF2FF',
  purple: '#7C3AED',
};
const FONT = "'Plus Jakarta Sans', -apple-system, sans-serif";
```

---

## 14. Build Status — V1 Complete

### Completed
- [x] **Foundation** — db.js (v1/v2/v3), seeds.js, utils (currency/finance/uid/constants), AppContext, main.jsx with first-run seed wiring
- [x] **UI primitives** — Card, Tag, ProgressBar, StatCard, Modal, Drawer, Confirm, Toast, Button, Toggle, CurrencyToggle, ErrorBoundary
- [x] **Layout** — AppShell, Sidebar (collapsible), routing for all 8 sections
- [x] **Entity hooks** — useAssets, useAccounts, useInvestments, useGoals, useIncome, useExpenses, useInsurance, useLiabilities, useUpdateLog, useInvestmentTransactions, useToast
- [x] **Forms** — AssetForm, AccountForm, InvestmentForm (with goal links), GoalForm, IncomeForm, ExpenseForm, InsuranceForm, LiabilityForm, TransactionForm
- [x] **All 8 pages** — Dashboard, Assets, Accounts, Income, Investments, Goals, Insurance, Liabilities
- [x] **Quick Update modal** — tabbed (Investments/Assets/Accounts/Liabilities), writes UpdateLog
- [x] **Exchange rate UI** — ExchangeRateModal, editable from topbar
- [x] **Data portability** — JSON export and import (`src/utils/dataPortability.js`)
- [x] **Error boundaries** — `ErrorBoundary` component wrapping each page
- [x] **Investment transactions** — per-investment XIRR via Newton-Raphson, transaction history drawer
- [x] **Enhanced Dashboard** — Recharts charts, net worth sparkline/trend, retirement projection, goals progress, safety net, upcoming payments
- [x] **Investments page redesign** — card layout, type tabs, country filter, sort, group headers, per-card XIRR
- [x] **Net worth history** — `updateLogQueries.js` reconstructs history from updateLog

### Not In Scope (V2)
- Tax report / taxable income calculation
- Tauri desktop wrapper
- Mobile (React Native)
- Cloud sync
- Bank statement CSV import
- Live price feeds (AMFI NAV, Yahoo Finance)
- Multi-wallet / multi-household support
- Notifications or reminders
- Budget vs actual variance alerts
- Expenses page (currently on Income page)

---

## 15. Seed Data

First run detected by `await db.wallet.count() === 0`.

**Wallet:** `{ id: 'wallet1', name: 'Rahul & Sneha Family' }`

**Users:**
```javascript
{ id: 'user1', wallet_id: 'wallet1', display_name: 'Rahul', avatar_color: '#2563EB', birth_year: 1990 }
{ id: 'user2', wallet_id: 'wallet1', display_name: 'Sneha', avatar_color: '#DB2777', birth_year: 1992 }
```

**Exchange Rate:** `{ from_currency: 'USD', to_currency: 'INR', rate: 83.5, source: 'Manual', effective_date: '2026-06-01' }`

All entity seed data is in `src/db/seeds.js`. Goal allocations are stored as `goalLinks` rows, never inline on investments.

---

## 16. Running the App

```bash
npm install
npm run dev
```

Dev server config is in `.claude/launch.json` with `autoPort: true` to avoid port conflicts.

Build for production:
```bash
npm run build
```

The app is fully offline after first load (only Google Fonts requires network on first visit).
