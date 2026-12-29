import { db } from '../db/db';
import { uid } from './uid';

const TABLES = ['wallet', 'users', 'institutions', 'assets', 'accounts', 'liabilities', 'income', 'expenses', 'investments', 'investmentTransactions', 'goals', 'goalLinks', 'accountGoalLinks', 'insurance', 'exchangeRates', 'updateLog'];

export async function exportDB() {
  const data = { version: 1, exportedAt: new Date().toISOString() };
  for (const table of TABLES) {
    data[table] = await db[table].toArray();
  }

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `wealthwise-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importDB(file) {
  const text = await file.text();
  const data = JSON.parse(text);

  if (!data.version || !data.wallet) {
    throw new Error('Invalid backup file — missing required fields.');
  }

  await db.transaction('rw', TABLES.map(t => db[t]), async () => {
    for (const table of TABLES) {
      await db[table].clear();
      if (data[table]?.length) {
        await db[table].bulkAdd(data[table]);
      }
    }
  });
}

export async function updateExchangeRate(rate) {
  const now = new Date().toISOString();
  await db.exchangeRates.add({
    id: uid(),
    from_currency: 'USD',
    to_currency:   'INR',
    rate:          Number(rate),
    source:        'Manual',
    effective_date: now.slice(0, 10),
    created_at:    now,
  });
}
