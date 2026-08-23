# WealthWise — Claude Code Project Brief
**Version 1.0 · June 2026 · Web Browser Build**

---

## 1. What We Are Building

A personal finance management web app for a couple (two users, one household) to track their complete financial picture — assets, bank accounts, investments, income, expenses, debts, goals, and insurance — entirely offline in the browser with no cloud dependency.

The UI prototype is already complete and tested. Your job is to build the production application from it. Do not redesign the UI. Implement it faithfully against the data model and architecture described in this brief.

---

## 2. Context You Must Understand

### Users
- Two users: Rahul (Self) and Sneha (Partner), one shared Wallet
- India-primary household with US financial exposure
- Dual currency: INR (₹) and USD ($), with a manual exchange rate snapshot
- Assets and income split across India and US

### Core Principles
- **Offline-first**: all data lives in the browser via IndexedDB (using Dexie.js). No backend, no API calls, no authentication server.
- **No cloud sync in V1**: user owns their data entirely. Export/import as JSON backup is the only data portability.
- **Manual updates**: no live price feeds. User updates investment values, account balances, and asset values manually (monthly Quick Update flow).
- **Dual currency throughout**: every monetary value is stored in its original currency. Conversion to display currency happens at render time using the latest stored ExchangeRate.

---

## 3. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18 + Vite | Already scaffolded |
| Language | JavaScript (JSX) | No TypeScript in V1 |
| Database | Dexie.js (IndexedDB wrapper) | Offline, browser-native |
| Routing | React Router v6 | Each section is a route |
| State | React Context + useReducer | Global app state on top of Dexie |
| Styling | Inline styles (as in prototype) | No CSS framework |
| Font | Plus Jakarta Sans (Google Fonts) | Already in index.html |
| Charts (Phase 2) | Recharts | Do not implement in V1 |
| Build | Vite | `npm run dev` / `npm run build` |

**Do not add:** Redux, Zustand, Tailwind, Prisma, any backend framework, any authentication library, or any external API call.

---

## 4. Project Structure

```
wealthwise/
├── index.html                  # Google Fonts link already here
├── vite.config.js
├── package.json
├── src/
│   ├── main.jsx                # Entry point
│   ├── index.css               # Global reset + scrollbar styles
│   ├── db/
│   │   ├── db.js               # Dexie database definition + schema
│   │   └── seeds.js            # Seed data for first run
│   ├── context/
│   │   └── AppContext.jsx      # Global state: currency toggle, active user, exchange rate
│   ├── hooks/
│   │   ├── useAssets.js
│   │   ├── useAccounts.js
│   │   ├── useInvestments.js
│   │   ├── useGoals.js
│   │   ├── useIncome.js
│   │   ├── useExpenses.js
│   │   ├── useInsurance.js
│   │   └── useLiabilities.js
│   ├── utils/
│   │   ├── currency.js         # toINR, fmtFull, fmtShort, toMonthly, freqLabel
│   │   ├── finance.js          # fvLump, fvSIP, projectInvestment, computeGoals
│   │   └── uid.js              # uid() generator
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.jsx    # Sidebar + topbar + main content area
│   │   │   └── Sidebar.jsx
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
│   │   │   └── CurrencyToggle.jsx
│   │   ├── forms/
│   │   │   ├── Field.jsx       # Label + input wrapper
│   │   │   ├── AssetForm.jsx
│   │   │   ├── AccountForm.jsx
│   │   │   ├── InvestmentForm.jsx
│   │   │   ├── GoalForm.jsx
│   │   │   ├── IncomeForm.jsx
│   │   │   ├── ExpenseForm.jsx
│   │   │   ├── InsuranceForm.jsx
│   │   │   └── LiabilityForm.jsx
│   │   └── shared/
│   │       ├── SectionHeader.jsx
│   │       ├── DetailRow.jsx
│   │       └── QuickUpdateModal.jsx
│   └── pages/
│       ├── Dashboard.jsx
│       ├── Assets.jsx
│       ├── Accounts.jsx
│       ├── Income.jsx
│       ├── Investments.jsx
│       ├── Goals.jsx
│       ├── Insurance.jsx
│       └── Liabilities.jsx
```

---

## 5. Database Schema (Dexie.js)

```javascript
// src/db/db.js
import Dexie from 'dexie';

export const db = new Dexie('WealthWiseDB');

db.version(1).stores({
  wallet:       '++id, name',
  users:        '++id, wallet_id, display_name',
  assets:       '++id, wallet_id, asset_type, country, owner, is_active',
  accounts:     '++id, wallet_id, account_type, country, owner, is_active',
  liabilities:  '++id, wallet_id, liability_type, country, owner, is_active, linked_asset_id',
  income:       '++id, wallet_id, income_type, owner, is_active',
  expenses:     '++id, wallet_id, category, is_active',
  investments:  '++id, wallet_id, investment_type, country, owner, is_active',
  goals:        '++id, wallet_id, goal_type, is_achieved',
  goalLinks:    '++id, goal_id, investment_id',  // join table with pct field
  insurance:    '++id, wallet_id, insurance_type, country, status, linked_asset_id',
  exchangeRates:'++id, effective_date',
  updateLog:    '++id, wallet_id, entity_type, entity_id, created_at',
});
```

**Important Dexie notes:**
- Use string UUIDs for all IDs (not Dexie's `++id` auto-increment). Change the schema to `'id, wallet_id, ...'` with `id` as the primary key set to a UUID generated by your `uid()` function.
- `goalLinks` replaces the `goalAllocations` array stored inline on investments in the prototype. In production, goal-investment links with their `pct` are rows in `goalLinks`, not embedded arrays.
- All queries go through the hooks in `src/hooks/`. Pages never call `db` directly.

---

## 6. Entity Field Reference

### Asset
```
id, wallet_id, name, asset_type, currency, current_value,
purchase_value, purchase_date, country, owner, is_active,
notes, last_updated, created_at, updated_at
```
`asset_type` enum: `Real Estate | Vehicle | Gold | Jewellery | Art | Business | Other`

### Account
```
id, wallet_id, name, institution, account_type, currency,
balance, interest_rate, country, owner, account_number,
is_active, notes, created_at, updated_at
```
`account_type` enum: `Savings | Current | Checking | NRE | NRO | Cash | Other`
Note: Fixed Deposits are tracked as Investments, not Accounts.

### Liability
```
id, wallet_id, name, liability_type, lender, currency,
principal, outstanding, interest_rate, emi_amount,
start_date, end_date, country, owner, linked_asset_id,
is_active, notes, last_updated, created_at, updated_at
```
`liability_type` enum: `Mortgage | Auto | Personal | Student | CreditCard | Business | Other`

### Income
```
id, wallet_id, label, income_type, owner, currency,
amount, frequency, is_active, country, notes, created_at, updated_at
```
`income_type` enum: `Salary | Rental | Freelance | Dividend | Pension | Business | Other`
`frequency` enum: `Monthly | Quarterly | Annual`

### Expense
```
id, wallet_id, label, category, currency,
budgeted_amount, actual_amount, frequency,
is_active, notes, created_at, updated_at
```
`category` enum: `Fixed | Variable | Discretionary | Debt`
`frequency` enum: `Monthly | Quarterly | Half-Yearly | Annual`
All expense totals must be normalised to monthly equivalent before summing.

### Investment
```
id, wallet_id, name, investment_type, currency,
invested_amount, current_value, expected_return,
country, owner, identifier, units, sip_amount,
is_active, start_date, notes, last_updated, created_at, updated_at
```
`investment_type` enum: `Mutual Fund | ETF | Equity | Fixed Income | Fixed Deposit | Pension | Bonds | REIT | Other`
`identifier`: ISIN for Indian securities (e.g. `INF204K01I28`), ticker for US (e.g. `VOO`)

### GoalLink (join table)
```
id, goal_id, investment_id, pct
```
`pct`: integer 1–100. Sum of all `pct` values for a single investment across all its goal links must not exceed 100.

### Goal
```
id, wallet_id, name, goal_type, icon, target_currency,
target_amount, target_year, target_month, start_date,
color, priority, is_achieved, notes, created_at, updated_at
```
`goal_type` enum: `Retirement | Education | HomePurchase | EmergencyFund | Travel | Wedding | Business | Other`
`current_amount` is NEVER stored — always computed at query time from GoalLinks + Investments.

### Insurance
```
id, wallet_id, policy_name, insurer, policy_number,
insurance_type, currency, cover_amount, premium_amount,
frequency, premium_due_date, policy_start_date, policy_end_date,
insured_members, linked_asset_id, country, status,
notes, created_at, updated_at
```
`insurance_type` enum: `Life | Health | Vehicle | Property | Term | ULIP | Travel | Other`
`status` enum: `Active | Due Soon | Lapsed | Expired`

### ExchangeRate
```
id, from_currency, to_currency, rate, source, effective_date, created_at
```
V1 only tracks USD→INR. Default rate: 83.5. User can update manually.

### UpdateLog
```
id, wallet_id, entity_type, entity_id, field_name,
old_value, new_value, currency, exchange_rate,
updated_by, note, created_at
```
Append-only. Never update or delete rows. Written automatically whenever:
- `investment.current_value` changes
- `asset.current_value` changes
- `account.balance` changes
- `liability.outstanding` changes

---

## 7. Financial Logic

All financial calculation utilities live in `src/utils/finance.js`. Never duplicate these in components.

```javascript
// Currency conversion
export const toINR = (value, currency, rate) =>
  currency === 'USD' ? value * rate : value;

// Monthly normalisation
export const toMonthly = (amount, frequency) => {
  if (frequency === 'Annual')      return amount / 12;
  if (frequency === 'Half-Yearly') return amount / 6;
  if (frequency === 'Quarterly')   return amount / 3;
  return amount;
};

// Future value — lump sum
export const fvLump = (pv, rPct, years) => {
  if (years <= 0 || rPct == null) return pv;
  return pv * Math.pow(1 + rPct / 100, years);
};

// Future value — monthly SIP
export const fvSIP = (pmt, rPct, years) => {
  if (!pmt || years <= 0 || !rPct) return 0;
  const r = rPct / 100 / 12;
  const n = years * 12;
  if (r === 0) return pmt * n;
  return pmt * ((Math.pow(1 + r, n) - 1) / r);
};

// Project one investment's allocated value to a future year
export const projectInvestment = (inv, allocationPct, targetYear, currentYear, rate) => {
  const years  = targetYear - currentYear;
  if (years <= 0) return toINR(inv.current_value, inv.currency, rate) * (allocationPct / 100);
  const expReturn = inv.expected_return ?? 10;
  const alloc     = allocationPct / 100;
  const curINR    = toINR(inv.current_value, inv.currency, rate) * alloc;
  const sipINR    = toINR(inv.sip_amount || 0, inv.currency, rate) * alloc;
  return fvLump(curINR, expReturn, years) + fvSIP(sipINR, expReturn, years);
};

// Net worth formula
export const calcNetWorth = (assets, accounts, investments, liabilities, rate) => {
  const totalAssets  = assets.reduce((s, a) => s + toINR(a.current_value, a.currency, rate), 0);
  const totalAccts   = accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0);
  const totalInv     = investments.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0);
  const totalLiab    = liabilities.reduce((s, l) => s + toINR(l.outstanding, l.currency, rate), 0);
  return { totalAssets, totalAccts, totalInv, totalLiab, netWorth: totalAssets + totalAccts + totalInv - totalLiab };
};

// Compute enriched goal objects (call this once per render, not per component)
export const computeGoals = (goals, goalLinks, investments, currentYear, rate) =>
  goals.map(g => {
    const links  = goalLinks.filter(l => l.goal_id === g.id);
    const linked = links.map(l => {
      const inv        = investments.find(i => i.id === l.investment_id);
      if (!inv) return null;
      const allocFrac  = l.pct / 100;
      const allocatedINR  = toINR(inv.current_value, inv.currency, rate) * allocFrac;
      const projectedINR  = projectInvestment(inv, l.pct, g.target_year, currentYear, rate);
      return { ...inv, allocationPct: l.pct, allocatedINR, projectedINR };
    }).filter(Boolean);
    const currentINR   = linked.reduce((s, i) => s + i.allocatedINR,  0);
    const projectedINR = linked.reduce((s, i) => s + i.projectedINR, 0);
    const onTrack      = projectedINR >= g.target_amount;
    const deficitINR   = Math.max(g.target_amount - projectedINR, 0);
    return { ...g, currentINR, projectedINR, onTrack, deficitINR, linkedInvestments: linked };
  });
```

---

## 8. UI Reference

The complete working prototype is in `src/App.jsx` (the single-file prototype you already have). When building the production app, extract the components from it exactly — do not redesign or re-style. The design tokens, spacing, font weights, and component patterns are all finalised there.

### Design tokens (from prototype)
```javascript
const C = {
  bg: '#F7F8FA',         surface: '#FFFFFF',      surfaceAlt: '#F1F3F7',
  border: '#E5E8EF',     borderLight: '#F0F2F6',
  primary: '#2563EB',    primaryLight: '#EFF4FF',
  accent: '#0EA472',     accentLight: '#EAFAF3',
  warn: '#D97706',       warnLight: '#FEF9EC',
  danger: '#DC2626',     dangerLight: '#FEF2F2',
  text: '#0F172A',       textMid: '#475569',       textSoft: '#94A3B8',
  indigo: '#4F46E5',     indigoLight: '#EEF2FF',
  purple: '#7C3AED',
};
const FONT = "'Plus Jakarta Sans', -apple-system, sans-serif";
```

### Navigation
8 sections in this order:
1. Dashboard
2. Assets & Net Worth
3. Accounts & Cash
4. Income & Expenses
5. Investments
6. Goals
7. Insurance
8. Debts & Liabilities

### Key UI behaviours to preserve
- Sidebar collapses to icon-only mode (56px) via ☰ toggle
- Currency toggle (₹ INR / $ USD) in topbar applies globally
- Click any table row or card → opens a right-side Drawer with full detail
- Edit button on rows → opens Modal with form
- Every section has an "+ Add" button in the section header
- Delete requires a Confirm dialog — never delete on first click
- Toast notifications for all save / delete actions (3 second auto-dismiss)
- Escape key closes any open Modal or Drawer
- Click outside Modal or Drawer closes it
- Quick Update modal accessible from Dashboard header — tabbed (Investments / Assets / Accounts / Liabilities), saves all changes in one transaction and writes to UpdateLog

---

## 9. Data Flow

```
Dexie (IndexedDB)
      ↓  (queried by)
  Custom hooks  (useAssets, useInvestments, etc.)
      ↓  (return live arrays via useLiveQuery)
  Page components  (Dashboard, Goals, etc.)
      ↓  (pass down to)
  Form components  (AssetForm, GoalForm, etc.)
      ↓  (on save, call hook mutation)
  Hook writes to Dexie + appends UpdateLog row
      ↓
  useLiveQuery re-renders affected pages automatically
```

Use Dexie's `useLiveQuery` hook for all reads. This gives automatic reactivity — when any record changes, all components reading that table re-render. No manual state synchronisation needed.

---

## 10. Hook Pattern

Every entity hook follows this pattern:

```javascript
// src/hooks/useAssets.js
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useAssets(walletId) {
  const assets = useLiveQuery(
    () => db.assets.where('wallet_id').equals(walletId).and(a => a.is_active).toArray(),
    [walletId]
  );

  const addAsset = async (data) => {
    const now = new Date().toISOString();
    await db.assets.add({ ...data, id: uid(), wallet_id: walletId, created_at: now, updated_at: now });
  };

  const updateAsset = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = await db.assets.get(id);
    // Write to UpdateLog if current_value changed
    if (changes.current_value !== undefined && changes.current_value !== existing.current_value) {
      await db.updateLog.add({
        id: uid(), wallet_id: walletId,
        entity_type: 'Asset', entity_id: id,
        field_name: 'current_value',
        old_value: existing.current_value, new_value: changes.current_value,
        currency: existing.currency,
        created_at: now,
      });
    }
    await db.assets.update(id, { ...changes, updated_at: now, last_updated: now });
  };

  const deleteAsset = async (id) => {
    await db.assets.update(id, { is_active: false, updated_at: new Date().toISOString() });
    // Soft delete — set is_active: false, never hard delete
  };

  return { assets: assets ?? [], addAsset, updateAsset, deleteAsset };
}
```

All other hooks follow the exact same pattern. Deletions are always soft (set `is_active: false`).

---

## 11. First-Run Seed Data

On first launch (empty database), seed the following:

**Wallet:** `{ id: 'wallet1', name: 'Rahul & Sneha Family' }`

**Users:**
- `{ id: 'user1', wallet_id: 'wallet1', display_name: 'Rahul', avatar_color: '#2563EB' }`
- `{ id: 'user2', wallet_id: 'wallet1', display_name: 'Sneha', avatar_color: '#DB2777' }`

**Exchange Rate:** `{ from: 'USD', to: 'INR', rate: 83.5, source: 'Manual', effective_date: '2026-06-01' }`

All entity seed data is already in the prototype's `SEED` object. Migrate it to `src/db/seeds.js`, converting inline `goalAllocations` arrays to rows in the `goalLinks` table.

Detect first run by checking `await db.wallet.count() === 0` on app mount.

---

## 12. AppContext

```javascript
// src/context/AppContext.jsx
// Provides globally:
{
  walletId,        // 'wallet1' — hardcoded for V1 (single wallet)
  currentUser,     // { id, display_name } — toggle between Rahul/Sneha
  displayCurrency, // 'INR' | 'USD' — set by CurrencyToggle in topbar
  setDisplayCurrency,
  exchangeRate,    // latest rate from db.exchangeRates
  currentYear,     // new Date().getFullYear()
}
```

---

## 13. Build Phases for This Session

Build in this order. Complete each phase before starting the next.

**Phase 1 — Foundation**
- [ ] Install dependencies: `dexie`, `dexie-react-hooks`, `react-router-dom`
- [ ] Create `src/db/db.js` with schema
- [ ] Create `src/db/seeds.js` with all seed data
- [ ] Create `src/utils/currency.js`, `finance.js`, `uid.js`
- [ ] Create `src/context/AppContext.jsx`
- [ ] Wire first-run seed on app mount
- [ ] Verify database initialises correctly in browser DevTools → Application → IndexedDB

**Phase 2 — UI primitives**
- [ ] Extract all UI atoms from prototype into `src/components/ui/`
- [ ] Extract all form field components into `src/components/forms/Field.jsx`
- [ ] Build `AppShell.jsx` with sidebar + topbar + router outlet
- [ ] Verify navigation works across all 8 routes with placeholder pages

**Phase 3 — Entity hooks + forms**
- [ ] Build all 8 hooks (useAssets, useAccounts, etc.)
- [ ] Extract all 8 form components from prototype
- [ ] Test: add one record in each section, verify it persists on page refresh

**Phase 4 — Pages**
- [ ] Build all 8 pages using hooks + extracted components
- [ ] Wire cross-section links (goal ↔ investment, liability ↔ asset, insurance ↔ asset)
- [ ] Verify net worth on Dashboard matches sum across all sections

**Phase 5 — Quick Update + UpdateLog**
- [ ] Build `QuickUpdateModal` as a proper component
- [ ] Wire save to write UpdateLog entries
- [ ] Verify UpdateLog rows appear in DevTools after a save

**Phase 6 — Polish + data portability**
- [ ] JSON export: download full database as a single JSON file
- [ ] JSON import: upload JSON file to restore database
- [ ] Exchange rate update UI (simple form in topbar or settings)
- [ ] Error boundaries on each page so one crash doesn't break the whole app

---

## 14. Out of Scope for This Build

Do not implement these — they are Phase 2:

- Charts and graphs (Recharts)
- Net worth history timeline
- Tax report / taxable income calculation
- Tauri desktop wrapper
- Mobile (React Native)
- Cloud sync
- Bank statement CSV import
- Live price feeds (AMFI NAV, Yahoo Finance)
- Multi-wallet / multi-household support
- Notifications or reminders
- Budget vs actual variance alerts

---

## 15. Reference Files

You have access to two reference files:

1. **`src/App.jsx`** — the complete single-file prototype. All UI, forms, logic, and seed data are in here. Extract from it rather than rewriting from scratch.

2. **`WealthWise_DataModel.docx`** — the full entity and field reference document if you need to look up any field definition, enum value, or relationship.

When in doubt about a UI detail, refer to the prototype. When in doubt about a data field, refer to the data model document.

---

## 16. Definition of Done

The build is complete when:

- All 8 sections load data from IndexedDB (not hardcoded)
- Add / Edit / Delete works for every entity and persists on page refresh
- Net worth on Dashboard is computed correctly from live data
- Goal projections update when investment values or expected returns change
- Quick Update saves all changes in one transaction and writes UpdateLog
- Currency toggle switches all monetary displays between ₹ and $
- JSON export produces a valid file; JSON import restores all data
- No hardcoded SEED data in any component — all data comes from Dexie hooks
- App works fully offline (no network requests except Google Fonts on first load)
