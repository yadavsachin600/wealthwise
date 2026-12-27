import { supabase } from '../lib/supabase';
import { uid } from './uid';

const TABLES = [
  'wallet', 'users', 'assets', 'accounts', 'liabilities', 'income', 'expenses',
  'investments', 'investmentTransactions', 'goals', 'goalLinks', 'accountGoalLinks',
  'insurance', 'exchangeRates', 'updateLog',
];

// Supabase table names (quoted where camelCase)
const TABLE_MAP = {
  wallet:                 'wallets',
  users:                  'users',
  assets:                 'assets',
  accounts:               'accounts',
  liabilities:            'liabilities',
  income:                 'income',
  expenses:               'expenses',
  investments:            'investments',
  investmentTransactions: 'investmentTransactions',
  goals:                  'goals',
  goalLinks:              'goalLinks',
  accountGoalLinks:       'accountGoalLinks',
  insurance:              'insurance',
  exchangeRates:          'exchangeRates',
  updateLog:              'updateLog',
};

export async function exportDB() {
  const data = { version: 2, exportedAt: new Date().toISOString() };
  for (const table of TABLES) {
    const sbTable = TABLE_MAP[table];
    const { data: rows } = await supabase.from(sbTable).select('*');
    data[table] = rows ?? [];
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

  for (const table of TABLES) {
    const sbTable = TABLE_MAP[table];
    const rows = data[table];
    if (!rows?.length) continue;
    const { error } = await supabase.from(sbTable).upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(`Failed to import ${table}: ${error.message}`);
  }
}

export async function updateExchangeRate(rate) {
  const now = new Date().toISOString();
  await supabase.from('exchangeRates').insert({
    id: uid(),
    from_currency: 'USD',
    to_currency:   'INR',
    rate:          Number(rate),
    source:        'Manual',
    effective_date: now.slice(0, 10),
    created_at:    now,
  });
}
