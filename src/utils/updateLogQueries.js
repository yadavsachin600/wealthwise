import { toINR, toMonthly } from './currency';

function valueAtDate(logs, entityId, fieldName, fallback, date) {
  const relevant = logs
    .filter(log => log.entity_id === entityId && log.field_name === fieldName)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  if (!relevant.length) return fallback;

  const ts = date.getTime();
  let best = null;
  for (const log of relevant) {
    if (new Date(log.created_at).getTime() <= ts) best = log.new_value;
    else break;
  }
  // Date is before this entity's first logged change — use the value just before that
  // change instead of today's current value, so history isn't retroactively flattened.
  return best !== null ? best : relevant[0].old_value;
}

function netWorthAt(logs, assets, accounts, investments, liabilities, rate, date) {
  const a = assets
    .filter(x => x.include_in_net_worth !== false)
    .reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'current_value', x.current_value, date), x.currency, rate), 0);
  const b = accounts.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'balance', x.balance, date), x.currency, rate), 0);
  const c = investments.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'current_value', x.current_value, date), x.currency, rate), 0);
  const d = liabilities.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'outstanding', x.outstanding, date), x.currency, rate), 0);
  return a + b + c - d;
}

// Last day of month (inclusive of time)
function monthEnd(year, month) {
  return new Date(year, month + 1, 0, 23, 59, 59, 999);
}

// Returns total monthly income as it was at a given point in time
export function incomeAtDate(logs, incomeRecords, rate, date) {
  return incomeRecords.reduce((sum, inc) => {
    const amt = valueAtDate(logs, inc.id, 'amount', inc.amount, date);
    return sum + toINR(toMonthly(amt, inc.frequency), inc.currency, rate);
  }, 0);
}

export function buildNetWorthHistory(logs, assets, accounts, investments, liabilities, rate, period, currentYear) {
  const now = new Date();
  const dates = [];

  if (period === 'thisYear') {
    for (let m = 0; m <= now.getMonth(); m++) {
      dates.push({
        label: new Date(currentYear, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear, m),
      });
    }
  } else if (period === 'lastYear') {
    for (let m = 0; m < 12; m++) {
      dates.push({
        label: new Date(currentYear - 1, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear - 1, m),
      });
    }
  } else {
    if (!logs.length) return [];
    const earliest = logs.reduce((min, l) => (l.created_at < min ? l.created_at : min), logs[0].created_at);
    let y = new Date(earliest).getFullYear(), m = new Date(earliest).getMonth();
    while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) {
      dates.push({
        label: `${new Date(y, m, 1).toLocaleString('en-IN', { month: 'short' })} ${y}`,
        date: monthEnd(y, m),
      });
      if (++m > 11) { m = 0; y++; }
    }
  }

  return dates.map(({ label, date }) => ({
    month: label,
    netWorth: Math.round(netWorthAt(logs, assets, accounts, investments, liabilities, rate, date)),
  }));
}

export function buildAccountsHistory(logs, accounts, accountGoalLinks, rate, period, currentYear) {
  const now = new Date();
  const dates = [];

  if (period === 'thisYear') {
    for (let m = 0; m <= now.getMonth(); m++) {
      dates.push({
        label: new Date(currentYear, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear, m),
      });
    }
  } else if (period === 'lastYear') {
    for (let m = 0; m < 12; m++) {
      dates.push({
        label: new Date(currentYear - 1, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear - 1, m),
      });
    }
  } else {
    if (!logs.length) return [];
    const earliest = logs.reduce((min, l) => (l.created_at < min ? l.created_at : min), logs[0].created_at);
    let y = new Date(earliest).getFullYear(), m = new Date(earliest).getMonth();
    while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) {
      dates.push({
        label: `${new Date(y, m, 1).toLocaleString('en-IN', { month: 'short' })} ${y}`,
        date: monthEnd(y, m),
      });
      if (++m > 11) { m = 0; y++; }
    }
  }

  return dates.map(({ label, date }) => {
    let totalBalance = 0;
    let unallocated = 0;
    accounts.forEach(a => {
      const bal = toINR(valueAtDate(logs, a.id, 'balance', a.balance, date), a.currency, rate);
      totalBalance += bal;
      const links = (accountGoalLinks || []).filter(l => l.account_id === a.id);
      const allocated = links.reduce((s, l) => {
        const histBal = valueAtDate(logs, a.id, 'balance', a.balance, date);
        return s + (l.alloc_type === 'percent' ? histBal * (l.value / 100) : l.value);
      }, 0);
      unallocated += toINR(Math.max((valueAtDate(logs, a.id, 'balance', a.balance, date)) - allocated, 0), a.currency, rate);
    });
    return { month: label, totalBalance: Math.round(totalBalance), unallocated: Math.round(unallocated) };
  });
}

export function buildDebtHistory(logs, liabilities, rate, period, currentYear) {
  const now = new Date();
  const dates = [];

  if (period === 'thisYear') {
    for (let m = 0; m <= now.getMonth(); m++) {
      dates.push({
        label: new Date(currentYear, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear, m),
      });
    }
  } else if (period === 'lastYear') {
    for (let m = 0; m < 12; m++) {
      dates.push({
        label: new Date(currentYear - 1, m, 1).toLocaleString('en-IN', { month: 'short' }),
        date: monthEnd(currentYear - 1, m),
      });
    }
  } else {
    if (!logs.length) return [];
    const earliest = logs.reduce((min, l) => (l.created_at < min ? l.created_at : min), logs[0].created_at);
    let y = new Date(earliest).getFullYear(), m = new Date(earliest).getMonth();
    while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) {
      dates.push({
        label: `${new Date(y, m, 1).toLocaleString('en-IN', { month: 'short' })} ${y}`,
        date: monthEnd(y, m),
      });
      if (++m > 11) { m = 0; y++; }
    }
  }

  return dates.map(({ label, date }) => ({
    month: label,
    totalDebt: Math.round(
      liabilities.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'outstanding', x.outstanding, date), x.currency, rate), 0)
    ),
  }));
}

export function buildSparkline(logs, assets, accounts, investments, liabilities, rate) {
  const now = new Date();
  const dates = [];
  for (let i = 5; i >= 0; i--) {
    const m = now.getMonth() - i;
    dates.push({
      label: new Date(now.getFullYear(), m, 1).toLocaleString('en-IN', { month: 'short' }),
      date: monthEnd(now.getFullYear(), m),
    });
  }
  return dates.map(({ label, date }) => ({
    month: label,
    netWorth: Math.round(netWorthAt(logs, assets, accounts, investments, liabilities, rate, date)),
  }));
}
