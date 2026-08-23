import { toINR } from './currency';

function valueAtDate(logs, entityId, fieldName, fallback, date) {
  let best = fallback;
  let bestTime = -Infinity;
  const ts = date.getTime();
  for (const log of logs) {
    if (log.entity_id !== entityId || log.field_name !== fieldName) continue;
    const t = new Date(log.created_at).getTime();
    if (t <= ts && t > bestTime) {
      best = log.new_value;
      bestTime = t;
    }
  }
  return best;
}

function netWorthAt(logs, assets, accounts, investments, liabilities, rate, date) {
  const a = assets.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'current_value', x.current_value, date), x.currency, rate), 0);
  const b = accounts.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'balance', x.balance, date), x.currency, rate), 0);
  const c = investments.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'current_value', x.current_value, date), x.currency, rate), 0);
  const d = liabilities.reduce((s, x) => s + toINR(valueAtDate(logs, x.id, 'outstanding', x.outstanding, date), x.currency, rate), 0);
  return a + b + c - d;
}

// Last day of month (inclusive of time)
function monthEnd(year, month) {
  return new Date(year, month + 1, 0, 23, 59, 59, 999);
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
