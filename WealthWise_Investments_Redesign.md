# WealthWise — Investments Page Redesign

## Overview
Redesign the Investments page with type tabs, country filter, a dynamic summary bar,
expandable rows, and sort controls. Read the full instruction before writing any code.

---

## Layout structure

```
┌─────────────────────────────────────────────────────────────────┐
│  HEADER: "Investments & Portfolio"    [+ Add Investment button]  │
├─────────────────────────────────────────────────────────────────┤
│  SUMMARY BAR (updates dynamically based on active tab+country)   │
│  Total Value · Invested · XIRR · Absolute Return · # Holdings   │
├──────────────────────────────────┬──────────────────────────────┤
│  TYPE TABS                       │  COUNTRY FILTER (right)      │
│  All | MF | Equity | ETF | FI |  │  [🌍 All] [🇮🇳 India] [🇺🇸 US] │
│  FD  | Pension | Other           │                              │
├─────────────────────────────────────────────────────────────────┤
│  SORT BAR: Name ↕  |  Value ↕  |  XIRR ↕  |  Return ↕         │
├─────────────────────────────────────────────────────────────────┤
│  Investment rows (filtered + sorted)                            │
│  Each row expandable → shows transaction history inline         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 1. State

```javascript
const [activeType,    setActiveType]    = useState('All');
const [activeCountry, setActiveCountry] = useState('All');
const [sortBy,        setSortBy]        = useState('value');   // 'name' | 'value' | 'xirr' | 'return'
const [sortDir,       setSortDir]       = useState('desc');    // 'asc' | 'desc'
const [expandedId,    setExpandedId]    = useState(null);      // one expanded at a time
const [modal,         setModal]         = useState(null);
const [confirm,       setConfirm]       = useState(null);
```

---

## 2. Type tabs

Derive tabs dynamically from actual investment types present in the data.
Always show "All" first. Only show a type tab if at least one investment of that type exists.

```javascript
const TYPE_ORDER = [
  'All', 'Mutual Fund', 'Equity', 'ETF',
  'Fixed Income', 'Fixed Deposit', 'Pension', 'Bonds', 'REIT', 'Other'
];

const availableTypes = ['All', ...TYPE_ORDER.slice(1).filter(type =>
  investments.some(i => i.investment_type === type)
)];
```

Tab labels (shortened for display):
```javascript
const TAB_LABELS = {
  'All':            'All',
  'Mutual Fund':    'Mutual Funds',
  'Equity':         'Equity / Stocks',
  'ETF':            'ETFs',
  'Fixed Income':   'Fixed Income',
  'Fixed Deposit':  'Fixed Deposits',
  'Pension':        'Pension',
  'Bonds':          'Bonds',
  'REIT':           'REITs',
  'Other':          'Other',
};
```

Tab style: horizontal scrollable pill tabs (not vertical). Active tab has primary
background. Inactive tabs are ghost/outline. Do not wrap to two lines — allow
horizontal scroll on the tab bar if needed.

---

## 3. Country filter

Three toggle buttons, top-right aligned with the type tabs row:
- 🌍 All
- 🇮🇳 India
- 🇺🇸 US

Style: same pill toggle as the currency toggle already in the app.
Independent of the type filter — both filters apply simultaneously.

---

## 4. Filtered dataset

```javascript
const filtered = investments.filter(inv => {
  const typeMatch    = activeType    === 'All' || inv.investment_type === activeType;
  const countryMatch = activeCountry === 'All' || inv.country === (activeCountry === 'India' ? 'IN' : 'US');
  return typeMatch && countryMatch && inv.is_active;
});
```

---

## 5. Summary bar

Computed from the `filtered` dataset. Updates every time `activeType` or
`activeCountry` changes.

```javascript
// Pre-load all transactions for all investments in one query at page level:
const allTransactions = useLiveQuery(() => db.investmentTransactions.toArray()) ?? [];
const txByInvId = useMemo(() => {
  const map = new Map();
  allTransactions.forEach(tx => {
    if (!map.has(tx.investment_id)) map.set(tx.investment_id, []);
    map.get(tx.investment_id).push(tx);
  });
  return map;
}, [allTransactions]);

// Summary calculations:
const summaryTotalValue   = filtered.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0);
const summaryTotalInvested = filtered.reduce((s, i) => {
  const txs = txByInvId.get(i.id) || [];
  return s + totalInvested(txs); // from finance.js
}, 0);
const summaryAbsReturn    = summaryTotalInvested > 0
  ? ((summaryTotalValue - summaryTotalInvested) / summaryTotalInvested * 100).toFixed(1)
  : null;

// Aggregate XIRR across all filtered investments:
// Combine all cash flows from all filtered investments into one array,
// then run a single xirr() call.
const summaryXirr = useMemo(() => {
  const allFlows = [];
  filtered.forEach(inv => {
    const txs = txByInvId.get(inv.id) || [];
    const flows = buildXirrCashFlows(txs, toINR(inv.current_value, inv.currency, rate));
    if (flows) {
      // Remove terminal value from individual investments (we'll add one combined terminal)
      flows.slice(0, -1).forEach(f => allFlows.push(f));
    }
  });
  if (allFlows.length === 0) return null;
  // Add single combined terminal value
  allFlows.push({ date: new Date(), amount: summaryTotalValue });
  const rate_ = xirr(allFlows);
  return rate_ !== null ? parseFloat((rate_ * 100).toFixed(1)) : null;
}, [filtered, txByInvId, summaryTotalValue]);
```

**Summary bar UI — 5 stat boxes in a horizontal row:**

```
┌──────────────┬──────────────┬──────────────┬──────────────┬──────────────┐
│ Total Value  │ Invested     │ Gain / Loss  │ XIRR         │ Holdings     │
│ ₹XX.XL       │ ₹XX.XL       │ +XX.X%       │ +XX.X% p.a.  │ X            │
│              │              │ ₹XX.XL       │ time-weighted│ investments  │
└──────────────┴──────────────┴──────────────┴──────────────┴──────────────┘
```

- Total Value: primary blue
- Gain/Loss: green if positive, red if negative
- XIRR: green if positive, show `—` if no transactions
- Use `StatCard` component already in the app

---

## 6. Sort bar

A thin row below the summary bar with column sort buttons:

```
Sort by:  [Name ↕]  [Value ↕]  [XIRR ↕]  [Return ↕]
```

Clicking a sort button that is already active toggles direction (asc ↔ desc).
Clicking a new sort button sets it as active in desc order.

```javascript
const sorted = [...filtered].sort((a, b) => {
  const txsA = txByInvId.get(a.id) || [];
  const txsB = txByInvId.get(b.id) || [];
  let valA, valB;
  switch (sortBy) {
    case 'name':
      valA = a.name.toLowerCase(); valB = b.name.toLowerCase();
      break;
    case 'value':
      valA = toINR(a.current_value, a.currency, rate);
      valB = toINR(b.current_value, b.currency, rate);
      break;
    case 'xirr':
      valA = calcXirr(txsA, toINR(a.current_value, a.currency, rate)) ?? -Infinity;
      valB = calcXirr(txsB, toINR(b.current_value, b.currency, rate)) ?? -Infinity;
      break;
    case 'return':
      valA = absoluteReturn(txsA, toINR(a.current_value, a.currency, rate)) ?? -Infinity;
      valB = absoluteReturn(txsB, toINR(b.current_value, b.currency, rate)) ?? -Infinity;
      break;
    default:
      valA = toINR(a.current_value, a.currency, rate);
      valB = toINR(b.current_value, b.currency, rate);
  }
  if (valA < valB) return sortDir === 'asc' ? -1 : 1;
  if (valA > valB) return sortDir === 'asc' ? 1 : -1;
  return 0;
});
```

---

## 7. Investment row

Each investment renders as a card row (not a table — cards work better for
the expandable pattern). Use a `<div>` grid, not `<table>`.

**Collapsed row (default):**

```
┌───────────────────────────────────────────────────────────────────────┐
│ [Type tag] [Country flag]  Investment Name          [SIP badge?]      │
│                                                                        │
│ Current: ₹XX.XL   Invested: ₹XX.XL   Return: +XX.X%   XIRR: +XX.X%  │
│                                                                        │
│ [Goal tags]                          [X transactions]  [Edit] [▼]     │
└───────────────────────────────────────────────────────────────────────┘
```

- Type tag: coloured pill (existing Tag component)
- Country flag: 🇮🇳 or 🇺🇸 next to the tag
- SIP badge: show `↻ SIP ₹X,XXX/mo` in a light indigo pill if `sip_amount > 0`
- Goal tags: one coloured tag per linked goal (from goalLinks)
- `X transactions`: grey text, clicking expands the row
- `▼` chevron: rotates to `▲` when expanded. Clicking expands/collapses.
- `Edit`: opens InvestmentForm modal

**Grid layout for the data row:**
```
[Current Value] [Invested] [Abs Return] [XIRR] [Identifier]
```

Use a 5-column CSS grid inside the card. Each column:
- Label in 11px soft grey above
- Value in 14px medium weight below
- XIRR shown in green (positive) or red (negative), slightly larger (15px)

**XIRR display:**
- If `calcXirr` returns a value: show `+12.4% p.a.` in green / red
- If no transactions: show `Add transactions` in a clickable soft blue link
  that expands the row and focuses the "+ Add Transaction" button

---

## 8. Expanded row — Transaction history inline

When `expandedId === inv.id`, render a transaction panel below the main row
card, visually connected (no gap, slightly inset background).

```
┌───────────────────────────────────────────────────────────────────────┐
│  TRANSACTION HISTORY                          [+ Add Transaction]      │
│  ─────────────────────────────────────────────────────────────────    │
│  Date        Type          Amount      Units    Price/Unit   Notes     │
│  2024-01-05  Buy           ₹25,000     820      ₹30.49                 │
│  2024-02-05  Buy           ₹25,000     791      ₹31.60       SIP       │
│  2025-01-05  Buy           ₹25,000     680      ₹36.76       SIP       │
│  ─────────────────────────────────────────────────────────────────    │
│  Total invested: ₹X,XX,XXX across X transactions                      │
└───────────────────────────────────────────────────────────────────────┘
```

- Table columns: Date | Type | Amount | Units | Price/Unit | Notes | [×]
- Units and Price/Unit columns: show `—` for non-unit investments (PPF, FD)
- `[×]` delete button on each row (with Confirm dialog)
- `[+ Add Transaction]` button top-right of the panel — opens TransactionForm modal
- Total invested row at the bottom of the panel
- Transactions sorted by date ascending (oldest first)

---

## 9. Empty states

**No investments in selected filter:**
```
No [Mutual Fund] investments found.
[+ Add Investment] button
```

**Investment has no transactions:**
- Show "No transactions yet" in the expanded panel
- Show "+ Add Transaction" button prominently

---

## 10. Group header (optional enhancement)

If `activeType === 'All'`, optionally group investments by type with a subtle
section header between groups:

```
── Mutual Funds (3)  ·  ₹XX.XL  ·  XIRR +12.4% ──────────────────
[Mirae Asset Flexi Cap row]
[SBI Bluechip Fund row]
...
── Equity / Stocks (1)  ·  ₹XX.XL  ·  XIRR +11.2% ───────────────
[Zerodha Stocks row]
...
```

Group header style: thin horizontal rule with centred label text in soft grey.
This is optional — implement only if time permits after the core tabs work.

---

## 11. TransactionForm modal

Already defined in the Investment Transactions & XIRR instruction.
Open it from the `[+ Add Transaction]` button in the expanded row.
Pre-populate `investment_id` from the expanded investment.
After save, the transaction list re-renders via `useLiveQuery` automatically.

---

## 12. Files to modify

- `src/pages/Investments.jsx` — full rewrite per this spec
- No changes needed to hooks, utils, or other pages

## Files to create

None — all dependencies (hooks, TransactionForm, finance utils) already exist
from the Investment Transactions & XIRR instruction.

---

## Do not change

- InvestmentForm component — used as-is for add/edit
- Goals page — goal projections are unaffected
- Dashboard — investment summary on dashboard is unaffected
- Any other page

---

## Verification checklist

- [ ] Switching type tabs filters the investment list and updates the summary bar
- [ ] Country filter combines with type filter correctly (e.g. US + ETF shows only US ETFs)
- [ ] Summary bar XIRR updates when filter changes
- [ ] Clicking a row expands it and shows transaction history
- [ ] Only one row can be expanded at a time (expanding a new row collapses the previous)
- [ ] Sort by Value, XIRR, Return, Name all work correctly
- [ ] Sort direction toggles on second click of same sort button
- [ ] "+ Add Transaction" in expanded row opens TransactionForm with correct investment_id
- [ ] Deleting a transaction updates the XIRR display immediately
- [ ] SIP badge shows on investments with sip_amount > 0
- [ ] Empty state shows correctly when filter returns no results
- [ ] "Add transactions" link in XIRR cell expands the row when clicked
