import { toINR } from './currency';

export const fvLump = (pv, rPct, years) => {
  if (years <= 0 || rPct == null) return pv;
  return pv * Math.pow(1 + rPct / 100, years);
};

export const fvSIP = (pmt, rPct, years) => {
  if (!pmt || years <= 0 || !rPct) return 0;
  const r = rPct / 100 / 12;
  const n = years * 12;
  if (r === 0) return pmt * n;
  return pmt * ((Math.pow(1 + r, n) - 1) / r);
};

export const projectInvestment = (inv, allocationPct, targetYear, currentYear, rate) => {
  const years = targetYear - currentYear;
  if (years <= 0) return toINR(inv.current_value, inv.currency, rate) * (allocationPct / 100);
  const expReturn = inv.expected_return ?? 10;
  const alloc     = allocationPct / 100;
  const curINR    = toINR(inv.current_value, inv.currency, rate) * alloc;
  const sipINR    = toINR(inv.sip_amount || 0, inv.currency, rate) * alloc;
  return fvLump(curINR, expReturn, years) + fvSIP(sipINR, expReturn, years);
};

export const calcNetWorth = (assets, accounts, investments, liabilities, rate) => {
  const totalAssets = assets.reduce((s, a) => s + toINR(a.current_value, a.currency, rate), 0);
  const netWorthAssets = assets
    .filter(a => a.include_in_net_worth !== false)
    .reduce((s, a) => s + toINR(a.current_value, a.currency, rate), 0);
  const totalAccts  = accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0);
  const totalInv    = investments.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0);
  const totalLiab   = liabilities.reduce((s, l) => s + toINR(l.outstanding, l.currency, rate), 0);
  return { totalAssets, totalAccts, totalInv, totalLiab, netWorth: netWorthAssets + totalAccts + totalInv - totalLiab };
};

/** Per-account breakdown of how much is allocated to goals vs. left unallocated (in the account's own currency). */
export function calcAccountAllocation(account, accountGoalLinks) {
  const links = (accountGoalLinks || []).filter(l => l.account_id === account.id);
  const allocated = links.reduce((s, l) => s + (l.alloc_type === 'percent' ? account.balance * (l.value / 100) : l.value), 0);
  const unallocated = Math.max(account.balance - allocated, 0);
  return { links, allocated, unallocated };
}

export const computeGoals = (goals, goalLinks, investments, currentYear, rate, accounts = [], accountGoalLinks = []) =>
  goals.map(g => {
    const targetAmountINR = toINR(g.target_amount, g.target_currency || 'INR', rate);

    const links  = goalLinks.filter(l => l.goal_id === g.id);
    const linked = links.map(l => {
      const inv = investments.find(i => i.id === l.investment_id);
      if (!inv) return null;
      const allocFrac    = l.pct / 100;
      const allocatedINR = toINR(inv.current_value, inv.currency, rate) * allocFrac;
      const projectedINR = projectInvestment(inv, l.pct, g.target_year, currentYear, rate);
      return { ...inv, allocationPct: l.pct, allocatedINR, projectedINR };
    }).filter(Boolean);

    const acctLinks    = accountGoalLinks.filter(l => l.goal_id === g.id);
    const linkedCash   = acctLinks.map(l => {
      const acct = accounts.find(a => a.id === l.account_id);
      if (!acct) return null;
      const allocatedINR = l.alloc_type === 'percent'
        ? toINR(acct.balance, acct.currency, rate) * (l.value / 100)
        : toINR(l.value, acct.currency, rate);
      // Cash is assumed flat (no growth) through to the target year.
      return { ...acct, allocType: l.alloc_type, allocValue: l.value, allocatedINR };
    }).filter(Boolean);

    const investedCurrentINR   = linked.reduce((s, i) => s + i.allocatedINR, 0);
    const investedProjectedINR = linked.reduce((s, i) => s + i.projectedINR, 0);
    const cashINR              = linkedCash.reduce((s, a) => s + a.allocatedINR, 0);

    const currentINR   = investedCurrentINR + cashINR;
    const projectedINR = investedProjectedINR + cashINR;
    const onTrack      = projectedINR >= targetAmountINR;
    const deficitINR   = Math.max(targetAmountINR - projectedINR, 0);
    return {
      ...g, target_amount_inr: targetAmountINR,
      currentINR, projectedINR, onTrack, deficitINR,
      linkedInvestments: linked, linkedAccounts: linkedCash,
    };
  });

// ─── XIRR ────────────────────────────────────────────────────────────────────

/**
 * XIRR — Extended Internal Rate of Return.
 * Outflows (money paid in) must be NEGATIVE; inflows POSITIVE.
 * Returns annualised rate as a decimal (e.g. 0.12 for 12%), or null if no solution.
 */
export function xirr(cashFlows, guess = 0.1) {
  if (!cashFlows || cashFlows.length < 2) return null;
  const hasNeg = cashFlows.some(cf => cf.amount < 0);
  const hasPos = cashFlows.some(cf => cf.amount > 0);
  if (!hasNeg || !hasPos) return null;

  const firstDate = cashFlows[0].date;
  const years = cashFlows.map(cf => (cf.date - firstDate) / (365.25 * 24 * 3600 * 1000));

  const npv  = r => cashFlows.reduce((s, cf, i) => s + cf.amount / Math.pow(1 + r, years[i]), 0);
  const dnpv = r => cashFlows.reduce((s, cf, i) => s - years[i] * cf.amount / Math.pow(1 + r, years[i] + 1), 0);

  let rate = guess;
  for (let i = 0; i < 100; i++) {
    const n = npv(rate);
    const d = dnpv(rate);
    if (Math.abs(d) < 1e-12) break;
    const next = rate - n / d;
    if (Math.abs(next - rate) < 1e-8) return next;
    rate = next;
    if (rate <= -1) rate = -0.999;
  }
  return null;
}

/**
 * Maps investment transactions + current value to signed cash flows for xirr().
 */
export function buildXirrCashFlows(transactions, currentValue, currentDate = new Date()) {
  if (!transactions || transactions.length === 0) return null;

  const flows = transactions
    .filter(t => t.type !== 'Bonus' && t.type !== 'InterestCredit')
    .map(t => {
      const isOutflow = ['Buy', 'Contribution'].includes(t.type);
      const isInflow  = ['Sell', 'Dividend', 'Withdrawal'].includes(t.type);
      if (!isOutflow && !isInflow) return null;
      return { date: new Date(t.date), amount: isOutflow ? -t.amount : t.amount };
    })
    .filter(Boolean);

  if (flows.length === 0) return null;
  flows.push({ date: currentDate, amount: currentValue });
  return flows;
}

/**
 * Convenience: compute XIRR % for an investment.
 * Returns null if insufficient data; a number like 12.4 for 12.4% otherwise.
 */
export function calcXirr(transactions, currentValue) {
  const flows = buildXirrCashFlows(transactions, currentValue);
  if (!flows) return null;
  const rate = xirr(flows);
  if (rate === null) return null;
  return parseFloat((rate * 100).toFixed(2));
}

/** Sum of all Buy / Contribution transaction amounts. */
export function totalInvested(transactions) {
  return (transactions || [])
    .filter(t => ['Buy', 'Contribution'].includes(t.type))
    .reduce((s, t) => s + t.amount, 0);
}

/** PMT needed to grow a deficit corpus in n years at rPct% expected return. */
export function additionalSIP(deficit, rPct, years) {
  if (!deficit || deficit <= 0 || years <= 0) return 0;
  const r = rPct / 100 / 12;
  const n = years * 12;
  if (r === 0) return deficit / n;
  return deficit * r / (Math.pow(1 + r, n) - 1);
}

/** Simple absolute return % = (current - invested) / invested × 100. */
export function absoluteReturn(transactions, currentValue) {
  const invested = totalInvested(transactions);
  if (!invested) return null;
  return parseFloat((((currentValue - invested) / invested) * 100).toFixed(2));
}
