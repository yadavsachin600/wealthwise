/**
 * ONE-TIME DATA MIGRATION TOOL — V1 (IndexedDB) → V2 (Supabase)
 *
 * Usage:
 *   1. In the V1 app, use Settings → Export Backup to download wealthwise-backup-*.json
 *   2. Sign in to V2 app, navigate to /migrate
 *   3. Upload the JSON file and click Migrate
 *   4. After confirming all tables succeeded, delete this page and its route from App.jsx
 */
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const C = {
  bg: '#F7F8FA', surface: '#FFFFFF', border: '#E5E8EF',
  primary: '#2563EB', primaryLight: '#EFF4FF',
  accent: '#0EA472', accentLight: '#EAFAF3',
  danger: '#DC2626', dangerLight: '#FEF2F2',
  warn: '#D97706', warnLight: '#FEF9EC',
  text: '#0F172A', textMid: '#475569', textSoft: '#94A3B8',
};
const FONT = "'Plus Jakarta Sans', -apple-system, sans-serif";

// Insert order respects FK constraints
const MIGRATION_ORDER = [
  { key: 'wallet',                 table: 'wallets' },
  { key: 'users',                  table: 'users' },
  { key: 'assets',                 table: 'assets' },
  { key: 'accounts',               table: 'accounts' },
  { key: 'liabilities',            table: 'liabilities' },
  { key: 'income',                 table: 'income' },
  { key: 'expenses',               table: 'expenses' },
  { key: 'investments',            table: 'investments' },
  { key: 'goals',                  table: 'goals' },
  { key: 'goalLinks',              table: 'goalLinks' },
  { key: 'accountGoalLinks',       table: 'accountGoalLinks' },
  { key: 'investmentTransactions', table: 'investmentTransactions' },
  { key: 'insurance',              table: 'insurance' },
  { key: 'exchangeRates',          table: 'exchangeRates' },
  { key: 'updateLog',              table: 'updateLog' },
];

export default function MigrateData() {
  const { session } = useAuth();
  const [file, setFile]       = useState(null);
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);
  const [done, setDone]       = useState(false);

  const handleMigrate = async () => {
    if (!file) return;
    setRunning(true);
    setResults([]);
    setDone(false);

    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setResults([{ table: 'parse', status: 'error', message: 'Could not parse JSON file.' }]);
      setRunning(false);
      return;
    }

    if (!data.wallet) {
      setResults([{ table: 'validate', status: 'error', message: 'Not a valid WealthWise backup file.' }]);
      setRunning(false);
      return;
    }

    const log = [];

    for (const { key, table } of MIGRATION_ORDER) {
      const rows = data[key];
      if (!rows?.length) {
        log.push({ table, status: 'skipped', message: '0 rows' });
        setResults([...log]);
        continue;
      }

      const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
      if (error) {
        log.push({ table, status: 'error', message: error.message });
      } else {
        log.push({ table, status: 'ok', message: `${rows.length} rows` });
      }
      setResults([...log]);
    }

    // Link the current auth user to wallet1 if not already linked
    if (session?.user?.id) {
      const { error } = await supabase.from('wallet_members').upsert(
        { user_id: session.user.id, wallet_id: 'wallet1' },
        { onConflict: 'user_id,wallet_id' }
      );
      log.push({
        table: 'wallet_members',
        status: error ? 'error' : 'ok',
        message: error ? error.message : 'Linked to wallet1',
      });
      setResults([...log]);
    }

    setRunning(false);
    setDone(true);
  };

  return (
    <div style={{ fontFamily: FONT, maxWidth: 640, margin: '48px auto', padding: '0 24px' }}>
      <div style={{
        background: C.warnLight, border: `1px solid ${C.warn}30`, borderRadius: 10,
        padding: '12px 16px', marginBottom: 28, fontSize: 13, color: C.warn,
      }}>
        ⚠ <strong>One-time migration tool.</strong> Run once to import your V1 data, then remove <code>/migrate</code> from the app.
      </div>

      <h2 style={{ fontSize: 20, fontWeight: 700, color: C.text, marginBottom: 8 }}>
        Migrate Data from V1
      </h2>
      <p style={{ fontSize: 14, color: C.textMid, marginBottom: 24, lineHeight: 1.6 }}>
        Export your backup from the old app (Settings → Export Backup), then upload it here to import all data into Supabase.
      </p>

      <div style={{ marginBottom: 20 }}>
        <input
          type="file"
          accept=".json"
          onChange={e => setFile(e.target.files[0])}
          style={{ fontSize: 14, color: C.text }}
        />
      </div>

      <button
        onClick={handleMigrate}
        disabled={!file || running}
        style={{
          padding: '10px 24px', fontSize: 14, fontWeight: 600,
          background: !file || running ? C.textSoft : C.primary,
          color: '#fff', border: 'none', borderRadius: 8,
          cursor: !file || running ? 'not-allowed' : 'pointer',
          marginBottom: 28,
        }}
      >
        {running ? 'Migrating…' : 'Migrate'}
      </button>

      {results.length > 0 && (
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, overflow: 'hidden' }}>
          {results.map(r => (
            <div key={r.table} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 16px', borderBottom: `1px solid ${C.border}`,
              fontSize: 13,
            }}>
              <span style={{
                width: 20, height: 20, borderRadius: '50%',
                background: r.status === 'ok' ? C.accentLight : r.status === 'error' ? C.dangerLight : C.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
                flexShrink: 0,
              }}>
                {r.status === 'ok' ? '✓' : r.status === 'error' ? '✗' : '–'}
              </span>
              <span style={{ fontWeight: 600, color: C.text, minWidth: 180 }}>{r.table}</span>
              <span style={{ color: r.status === 'error' ? C.danger : C.textMid }}>{r.message}</span>
            </div>
          ))}
        </div>
      )}

      {done && (
        <div style={{
          marginTop: 20, background: C.accentLight, border: `1px solid ${C.accent}30`,
          borderRadius: 10, padding: '14px 16px', fontSize: 14, color: C.accent,
        }}>
          ✓ Migration complete. You can now navigate to the Dashboard.
          <br />
          <strong>Remember:</strong> remove the <code>/migrate</code> route from <code>App.jsx</code> after confirming all data is correct.
        </div>
      )}
    </div>
  );
}
