import { useState, useMemo } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown, Plus } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useAccounts } from '../hooks/useAccounts';
import { useGoals } from '../hooks/useGoals';
import { useInstitutions } from '../hooks/useInstitutions';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { calcAccountAllocation } from '../utils/finance';
import { buildAccountsHistory } from '../utils/updateLogQueries';
import { db } from '../db/db';
import { SectionHeader } from '../components/shared/SectionHeader';
import { DetailRow } from '../components/shared/DetailRow';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { AccountForm } from '../components/forms/AccountForm';
import { AccountTransactionForm } from '../components/forms/AccountTransactionForm';
import { TH, TD } from '../components/forms/Field';
import { useAccountTransactions } from '../hooks/useAccountTransactions';
import { C, FONT, TYPE_COLORS } from '../utils/constants';

const ACCT_COLORS = { Savings: C.accent, Checking: C.indigo, NRE: C.warn, NRO: C.warn, Cash: C.textSoft, Current: C.purple, Other: C.textSoft };

export default function Accounts() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { accounts, addAccount, updateAccount, deleteAccount } = useAccounts(walletId);
  const { goals, accountGoalLinks } = useGoals(walletId);
  const { institutions, addInstitution } = useInstitutions(walletId);

  const instName = (acct) => {
    if (acct.institution_id) return institutions.find(i => i.id === acct.institution_id)?.name || '—';
    return acct.institution || '—';
  };

  const [modal,   setModal]   = useState(null);
  const [drawer,  setDrawer]  = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [sortBy,  setSortBy]  = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [period,  setPeriod]  = useState('thisYear');

  // FY summary state
  const [fyCountry, setFyCountry] = useState('IN');
  const [fyYear,    setFyYear]    = useState(() => {
    const now = new Date();
    return fyCountry === 'IN'
      ? (now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1)
      : now.getFullYear();
  });

  // Transactions
  const { transactions: allTx, addTransaction, updateTransaction, deleteTransaction } = useAccountTransactions(walletId);
  const [txModal,         setTxModal]        = useState(null); // { mode:'add'|'edit', item?, accountId, accountCurrency }
  const [txConfirm,       setTxConfirm]      = useState(false);
  const [drawerShowAll,   setDrawerShowAll]  = useState(false);
  const [txSearch,        setTxSearch]       = useState('');
  const [txTypeFilter,    setTxTypeFilter]   = useState('');
  const [txCountryFilter, setTxCountryFilter] = useState('');

  const openDrawer = (acct) => { setDrawer(acct); setDrawerShowAll(false); };

  const currentYear = new Date().getFullYear();
  const allLogs = useLiveQuery(() => db.updateLog.where('wallet_id').equals(walletId).toArray(), [walletId]);

  const historyData = useMemo(() => {
    if (!allLogs) return [];
    return buildAccountsHistory(allLogs, accounts, accountGoalLinks, rate, period, currentYear)
      .map(d => ({ ...d, allocated: d.totalBalance - d.unallocated }));
  }, [allLogs, accounts, accountGoalLinks, rate, period, currentYear]);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('asc'); }
  };

  const sortVal = (a) => {
    switch (sortBy) {
      case 'name':          return a.name?.toLowerCase() ?? '';
      case 'institution':   return (a.institution || '').toLowerCase();
      case 'account_type':  return a.account_type?.toLowerCase() ?? '';
      case 'country':       return a.country;
      case 'owner':         return a.owner?.toLowerCase() ?? '';
      case 'interest_rate': return a.interest_rate || 0;
      case 'balance':       return toINR(a.balance, a.currency, rate);
      default:              return 0;
    }
  };

  const sorted = [...accounts].sort((a, b) => {
    const av = sortVal(a), bv = sortVal(b);
    const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);
  const fmts = (inr)  => fmtShort(inr, cur, rate);

  const totalBal       = accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0);
  const annualInterest = accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate) * (a.interest_rate || 0) / 100, 0);
  const wavgRate       = totalBal > 0 ? accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate) * (a.interest_rate || 0), 0) / totalBal : 0;
  const totalINR       = accounts.filter(a => a.currency === 'INR').reduce((s, a) => s + a.balance, 0);
  const totalUSD       = accounts.filter(a => a.currency === 'USD').reduce((s, a) => s + a.balance, 0);
  const unallocatedTotal = accounts.reduce((s, a) => s + toINR(calcAccountAllocation(a, accountGoalLinks).unallocated, a.currency, rate), 0);

  // FY date range
  const fyRange = useMemo(() => {
    if (fyCountry === 'IN') {
      return { start: `${fyYear}-04-01`, end: `${fyYear + 1}-03-31` };
    }
    return { start: `${fyYear}-01-01`, end: `${fyYear}-12-31` };
  }, [fyCountry, fyYear]);

  const fyYearOptions = useMemo(() => {
    const opts = [];
    const currentYear = new Date().getFullYear();
    for (let y = currentYear; y >= currentYear - 5; y--) {
      opts.push(y);
    }
    return opts;
  }, []);

  const txTypes = useMemo(() => [...new Set(allTx.map(t => t.type))].sort(), [allTx]);

  const txEnriched = useMemo(() =>
    allTx.map(t => {
      const acct = accounts.find(a => a.id === t.account_id);
      return { ...t, accountName: acct?.name ?? '—', accountNumber: acct?.account_number ?? '', country: acct?.country ?? '' };
    }), [allTx, accounts]);

  const txFiltered = useMemo(() => {
    const q = txSearch.toLowerCase();
    return txEnriched.filter(t => {
      if (t.date < fyRange.start || t.date > fyRange.end) return false;
      if (txTypeFilter && t.type !== txTypeFilter) return false;
      if (txCountryFilter && t.country !== txCountryFilter) return false;
      if (q && !t.accountName.toLowerCase().includes(q) && !(t.accountNumber || '').includes(q) && !(t.notes || '').toLowerCase().includes(q) && !(t.reference_no || '').toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [txEnriched, fyRange, txSearch, txTypeFilter, txCountryFilter]);

  const txNetTotal = useMemo(() =>
    txFiltered.reduce((s, t) => s + (t.direction === 'credit' ? 1 : -1) * toINR(t.amount, t.currency, rate), 0),
    [txFiltered, rate]);

  const initialAllocationsFor = (accountId) =>
    accountGoalLinks.filter(l => l.account_id === accountId).map(l => ({ goalId: l.goal_id, allocType: l.alloc_type, value: l.value }));

  const handleSave = async (f, allocs) => {
    if (modal.mode === 'add') { await addAccount(f, allocs); toast.push('Account added'); }
    else { await updateAccount(f.id, f, allocs); toast.push('Account updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteAccount(modal.item.id);
    toast.push('Account removed', 'warn');
    setModal(null); setConfirm(false);
  };

  const handleTxSave = async (f) => {
    if (txModal.mode === 'add') { await addTransaction({ ...f, account_id: txModal.accountId }); toast.push('Transaction recorded'); }
    else { await updateTransaction(txModal.item.id, f); toast.push('Transaction updated'); }
    setTxModal(null);
  };

  const handleTxDelete = async () => {
    await deleteTransaction(txModal.item.id);
    toast.push('Transaction removed', 'warn');
    setTxModal(null); setTxConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Accounts & Cash" sub="Bank accounts and liquid cash" btnLabel="+ Add Account" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 14, alignItems: 'stretch' }}>

        {/* 2×2 stat grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 10 }}>
          <StatCard label="Unallocated Cash" value={fmts(unallocatedTotal)} color={C.accent} bg={C.accentLight} sub="Not earmarked" />
          <StatCard label="Annual Interest (est.)"  value={fmts(annualInterest)}   color={C.indigo}  bg={C.indigoLight}  sub={`Avg ${wavgRate.toFixed(1)}%`} />
          <StatCard label="INR Accounts"     value={fmtShort(totalINR, 'INR', rate)} color={C.text} bg={C.surfaceAlt} sub={`${accounts.filter(a => a.currency === 'INR').length} accounts`} />
          <StatCard label="USD Accounts"     value={`$${Math.round(totalUSD).toLocaleString()}`} color={C.warn} bg={C.warnLight} sub={`${accounts.filter(a => a.currency === 'USD').length} accounts`} />
        </div>

        {/* Balance trend chart */}
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '20px 22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 4 }}>Total Balance</div>
              <div style={{ fontFamily: FONT, fontSize: 28, fontWeight: 700, color: C.text, lineHeight: 1 }}>{fmts(totalBal)}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[['thisYear','This Year'],['lastYear','Last Year'],['allTime','All Time']].map(([v, l]) => (
                <button key={v} onClick={() => setPeriod(v)} style={{ fontFamily: FONT, fontSize: 12, padding: '4px 10px', borderRadius: 6, border: `1px solid ${period === v ? C.primary : C.border}`, background: period === v ? C.primary : 'transparent', color: period === v ? '#fff' : C.textMid, cursor: 'pointer' }}>{l}</button>
              ))}
            </div>
          </div>

          {historyData.length > 1 ? (
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={historyData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="allocGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={C.indigo} stopOpacity={0.6} />
                    <stop offset="95%" stopColor={C.indigo} stopOpacity={0.15} />
                  </linearGradient>
                  <linearGradient id="unallocGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={C.warn} stopOpacity={0.55} />
                    <stop offset="95%" stopColor={C.warn} stopOpacity={0.1}  />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} vertical={false} />
                <XAxis dataKey="month" tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={v => fmtShort(v, cur, rate)} tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={{ fontFamily: FONT, fontSize: 12, border: `1px solid ${C.border}`, borderRadius: 8 }}
                  formatter={(val, name) => [fmts(val), name]}
                />
                <Area type="monotone" dataKey="allocated"   name="Allocated Cash"   stackId="1" stroke={C.indigo} strokeWidth={2}   fill="url(#allocGrad)"   dot={false} activeDot={{ r: 4 }} />
                <Area type="monotone" dataKey="unallocated" name="Unallocated Cash"  stackId="1" stroke={C.warn}  strokeWidth={1.5} fill="url(#unallocGrad)" dot={false} activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontSize: 13, color: C.textSoft, textAlign: 'center' }}>
              Use Quick Update monthly to track balance trends
            </div>
          )}

          {/* Legend */}
          <div style={{ display: 'flex', gap: 16, marginTop: 12, paddingTop: 10, borderTop: `1px solid ${C.borderLight}` }}>
            {[
              { label: 'Allocated Cash',   color: C.indigo },
              { label: 'Unallocated Cash', color: C.warn   },
            ].map(item => (
              <span key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: FONT, fontSize: 12, color: C.textMid }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: item.color, opacity: 0.7, display: 'inline-block' }} />
                {item.label}
              </span>
            ))}
          </div>
        </div>

      </div>

      {/* Balance by Type — segmented bar */}
      {totalBal > 0 && (() => {
        const typeBreakdown = ['Savings', 'Checking', 'NRE', 'NRO', 'Cash', 'Current', 'Other']
          .map(type => ({ type, typeBal: accounts.filter(a => a.account_type === type).reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0) }))
          .filter(({ typeBal }) => typeBal > 0)
          .sort((a, b) => b.typeBal - a.typeBal);
        return (
          <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '16px 22px' }}>
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 13, color: C.text, marginBottom: 12 }}>Balance by Type</div>
            {/* Segmented bar */}
            <div style={{ display: 'flex', borderRadius: 99, overflow: 'hidden', height: 10, gap: 2, marginBottom: 14 }}>
              {typeBreakdown.map(({ type, typeBal }) => (
                <div key={type} style={{ flex: `0 0 calc(${(typeBal / totalBal * 100).toFixed(2)}% - 2px)`, background: ACCT_COLORS[type] || C.textSoft, height: '100%', minWidth: 2 }} />
              ))}
            </div>
            {/* Legend row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px' }}>
              {typeBreakdown.map(({ type, typeBal }) => {
                const pct = (typeBal / totalBal * 100).toFixed(0);
                return (
                  <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 7, fontFamily: FONT }}>
                    <span style={{ width: 9, height: 9, borderRadius: 2, background: ACCT_COLORS[type] || C.textSoft, flexShrink: 0, display: 'inline-block' }} />
                    <span style={{ fontSize: 12, color: C.textMid }}>{type}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{fmts(typeBal)}</span>
                    <span style={{ fontSize: 11, color: C.textSoft }}>{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ borderBottom: `1px solid ${C.border}` }}>
            {[
              { label: 'Account',     col: 'name'          },
              { label: 'Institution', col: 'institution'   },
              { label: 'Type',        col: 'account_type'  },
              { label: 'Country',     col: 'country'       },
              { label: 'Owner',       col: 'owner'         },
              { label: 'Interest',    col: 'interest_rate' },
              { label: 'Balance',     col: 'balance'       },
              { label: 'Annual Earn (est.)', col: null      },
              { label: '',            col: null            },
            ].map(({ label, col }) => (
              <th key={label}
                onClick={col ? () => toggleSort(col) : undefined}
                style={{ fontFamily: FONT, fontSize: 12, fontWeight: 500, color: C.textSoft, textAlign: 'left', padding: '8px 12px', textTransform: 'uppercase', letterSpacing: 0.4, whiteSpace: 'nowrap', cursor: col ? 'pointer' : 'default', userSelect: 'none' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {label}
                  {col && sortBy === col ? (sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : col ? <ArrowUpDown size={11} /> : null}
                </span>
              </th>
            ))}
          </tr></thead>
          <tbody>
            {sorted.map(a => {
              const balINR  = toINR(a.balance, a.currency, rate);
              const earnINR = balINR * (a.interest_rate || 0) / 100;
              return (
                <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => openDrawer(a)}>
                  <TD style={{ fontWeight: 500 }}>
                    {a.name}
                    {a.account_number && <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginLeft: 6 }}>••{a.account_number}</span>}
                  </TD>
                  <TD style={{ color: C.textMid }}>{instName(a)}</TD>
                  <TD><Tag label={a.account_type} color={ACCT_COLORS[a.account_type] || C.textSoft} /></TD>
                  <TD style={{ color: C.textMid }}>{a.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'}</TD>
                  <TD><Tag label={a.owner} color={C.textSoft} /></TD>
                  <TD style={{ color: a.interest_rate > 0 ? C.accent : C.textSoft }}>{a.interest_rate > 0 ? `${a.interest_rate}%` : '—'}</TD>
                  <TD style={{ fontWeight: 600 }}>{fmt(a.balance, a.currency)}</TD>
                  <TD style={{ color: C.accent, fontWeight: 500 }}>{a.interest_rate > 0 ? `+${fmts(earnINR)}` : '—'}</TD>
                  <TD style={{ color: C.primary, fontSize: 12 }} onClick={e => { e.stopPropagation(); setModal({ mode: 'edit', item: a, initialAllocations: initialAllocationsFor(a.id) }); }}>Edit</TD>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Notable Transactions */}
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '16px 22px' }}>
        {/* Header: title + FY controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 13, color: C.text }}>Notable Transactions</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ display: 'flex', borderRadius: 7, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
              {[['IN', 'India FY'], ['US', 'US FY']].map(([val, label]) => (
                <button key={val}
                  onClick={() => { setFyCountry(val); setFyYear(val === 'IN' ? (new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1) : new Date().getFullYear()); }}
                  style={{ fontFamily: FONT, fontSize: 12, padding: '4px 12px', border: 'none', cursor: 'pointer', background: fyCountry === val ? C.primary : 'transparent', color: fyCountry === val ? '#fff' : C.textMid }}>
                  {label}
                </button>
              ))}
            </div>
            <select value={fyYear} onChange={e => setFyYear(Number(e.target.value))}
              style={{ fontFamily: FONT, fontSize: 12, padding: '4px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: C.surface, color: C.text, cursor: 'pointer' }}>
              {fyYearOptions.map(y => (
                <option key={y} value={y}>{fyCountry === 'IN' ? `${y}–${String(y + 1).slice(2)}` : String(y)}</option>
              ))}
            </select>
          </div>
        </div>
        {/* Filter row */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input type="text" placeholder="Search account, notes…" value={txSearch} onChange={e => setTxSearch(e.target.value)}
            style={{ flex: 1, fontFamily: FONT, fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: C.surfaceAlt, color: C.text, outline: 'none' }} />
          <select value={txTypeFilter} onChange={e => setTxTypeFilter(e.target.value)}
            style={{ fontFamily: FONT, fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: C.surfaceAlt, color: txTypeFilter ? C.text : C.textSoft, cursor: 'pointer' }}>
            <option value="">All Types</option>
            {txTypes.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={txCountryFilter} onChange={e => setTxCountryFilter(e.target.value)}
            style={{ fontFamily: FONT, fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: C.surfaceAlt, color: txCountryFilter ? C.text : C.textSoft, cursor: 'pointer' }}>
            <option value="">All Countries</option>
            <option value="IN">🇮🇳 India</option>
            <option value="US">🇺🇸 US</option>
          </select>
          {(txSearch || txTypeFilter || txCountryFilter) && (
            <button onClick={() => { setTxSearch(''); setTxTypeFilter(''); setTxCountryFilter(''); }}
              style={{ fontFamily: FONT, fontSize: 12, padding: '5px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: 'transparent', color: C.textMid, cursor: 'pointer' }}>
              Clear
            </button>
          )}
        </div>
        {/* Table */}
        {txFiltered.length === 0 ? (
          <div style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, textAlign: 'center', padding: '24px 0' }}>
            No transactions recorded{txSearch || txTypeFilter || txCountryFilter ? ' for these filters' : ' for this period'}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                {['Account Name', 'Account Number', 'Country', 'Type', 'Date', 'Amount'].map(h => (
                  <th key={h} style={{ fontFamily: FONT, fontSize: 11, fontWeight: 500, color: C.textSoft, textAlign: 'left', padding: '6px 10px', textTransform: 'uppercase', letterSpacing: 0.4, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {txFiltered.map(t => (
                <tr key={t.id}
                  onClick={() => { const acct = accounts.find(a => a.id === t.account_id); setTxModal({ mode: 'edit', item: t, accountId: t.account_id, accountCurrency: acct?.currency ?? 'INR' }); }}
                  style={{ cursor: 'pointer', borderBottom: `1px solid ${C.borderLight}` }}>
                  <TD style={{ fontWeight: 500 }}>{t.accountName}</TD>
                  <TD style={{ color: C.textSoft }}>{t.accountNumber ? `••${t.accountNumber}` : '—'}</TD>
                  <TD style={{ color: C.textMid }}>{t.country === 'IN' ? '🇮🇳 India' : t.country === 'US' ? '🇺🇸 US' : '—'}</TD>
                  <TD>{t.type}</TD>
                  <TD style={{ color: C.textMid }}>{t.date}</TD>
                  <TD style={{ fontWeight: 600, color: t.direction === 'credit' ? C.accent : C.danger }}>
                    {t.direction === 'credit' ? '+' : '−'}{fmt(t.amount, t.currency)}
                  </TD>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: `2px solid ${C.border}`, background: C.surfaceAlt }}>
                <td colSpan={5} style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textMid, padding: '8px 10px', textAlign: 'right' }}>
                  Total ({txFiltered.length} transaction{txFiltered.length !== 1 ? 's' : ''})
                </td>
                <td style={{ fontFamily: FONT, fontSize: 14, fontWeight: 700, color: txNetTotal >= 0 ? C.accent : C.danger, padding: '8px 10px', whiteSpace: 'nowrap' }}>
                  {txNetTotal >= 0 ? '+' : '−'}{fmts(Math.abs(txNetTotal))}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Account' : 'Edit Account'} onClose={() => setModal(null)}>
          <AccountForm initial={modal.item} initialAllocations={modal.initialAllocations || []} goals={goals} institutions={institutions} addInstitution={addInstitution} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}
      {drawer && (() => {
        const { links: drawerLinks, unallocated: drawerUnallocated } = calcAccountAllocation(drawer, accountGoalLinks);
        return (
          <Drawer title={drawer.name} onClose={() => setDrawer(null)}>
            <DetailRow label="Institution"   value={instName(drawer)} />
            <DetailRow label="Type"          value={drawer.account_type} />
            <DetailRow label="Country"       value={drawer.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'} />
            <DetailRow label="Owner"         value={drawer.owner} />
            <DetailRow label="Balance"       value={fmt(drawer.balance, drawer.currency)} color={C.primary} />
            <DetailRow label="Interest Rate" value={drawer.interest_rate > 0 ? `${drawer.interest_rate}%` : 'None'} color={drawer.interest_rate > 0 ? C.accent : C.textSoft} />
            {drawer.interest_rate > 0 && <DetailRow label="Annual Earnings" value={`+${fmt(toINR(drawer.balance, drawer.currency, rate) * drawer.interest_rate / 100, 'INR')}`} color={C.accent} />}
            <DetailRow label="Unallocated" value={fmt(drawerUnallocated, drawer.currency)} color={drawerUnallocated < 0 ? C.danger : C.accent} />
            {drawer.account_number    && <DetailRow label="Account No."   value={`••••${drawer.account_number}`} />}
            {drawer.opening_date      && <DetailRow label="Opened"        value={drawer.opening_date} />}
            {drawer.nominee_name      && <DetailRow label="Nominee"       value={drawer.nominee_name} />}
            {drawer.registered_address && <DetailRow label="Reg. Address" value={drawer.registered_address} />}
            {drawer.notes             && <DetailRow label="Notes"         value={drawer.notes} />}
            {drawerLinks.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Allocated to Goals</div>
                {drawerLinks.map(l => {
                  const g = goals.find(x => x.id === l.goal_id);
                  if (!g) return null;
                  const amt = l.alloc_type === 'percent' ? drawer.balance * (l.value / 100) : l.value;
                  return (
                    <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 14, padding: '5px 0', borderBottom: `1px solid ${C.borderLight}` }}>
                      <span style={{ color: C.textMid }}>{g.icon} {g.name}</span>
                      <span style={{ fontWeight: 600, color: g.color }}>{fmt(amt, drawer.currency)} {l.alloc_type === 'percent' ? `(${l.value}%)` : ''}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {/* Transactions section */}
            {(() => {
              const acctTx = allTx
                .filter(t => t.account_id === drawer.id)
                .sort((a, b) => b.date.localeCompare(a.date));
              const visible = drawerShowAll ? acctTx : acctTx.slice(0, 5);
              return (
                <div style={{ marginTop: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                      Transactions ({acctTx.length})
                    </div>
                    <button onClick={() => setTxModal({ mode: 'add', accountId: drawer.id, accountCurrency: drawer.currency })}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: FONT, fontSize: 12, color: C.primary, background: 'none', border: `1px solid ${C.primary}`, borderRadius: 6, padding: '3px 10px', cursor: 'pointer' }}>
                      <Plus size={12} /> Add
                    </button>
                  </div>
                  {visible.length === 0 ? (
                    <div style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, textAlign: 'center', padding: '12px 0' }}>No transactions recorded yet</div>
                  ) : (
                    visible.map(t => (
                      <div key={t.id} onClick={() => setTxModal({ mode: 'edit', item: t, accountId: drawer.id, accountCurrency: drawer.currency })}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${C.borderLight}`, cursor: 'pointer' }}>
                        <div>
                          <div style={{ fontFamily: FONT, fontSize: 13, color: C.text, fontWeight: 500 }}>{t.type}</div>
                          <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginTop: 1 }}>{t.date}{t.notes ? ` · ${t.notes}` : ''}</div>
                        </div>
                        <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: t.direction === 'credit' ? C.accent : C.danger, flexShrink: 0, marginLeft: 12 }}>
                          {t.direction === 'credit' ? '+' : '−'}{fmt(t.amount, t.currency)}
                        </div>
                      </div>
                    ))
                  )}
                  {acctTx.length > 5 && (
                    <button onClick={() => setDrawerShowAll(v => !v)}
                      style={{ fontFamily: FONT, fontSize: 12, color: C.primary, background: 'none', border: 'none', cursor: 'pointer', marginTop: 8 }}>
                      {drawerShowAll ? 'Show less' : `Show all ${acctTx.length}`}
                    </button>
                  )}
                </div>
              );
            })()}

            <div style={{ marginTop: 16 }}>
              <Button label="Edit" onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer, initialAllocations: initialAllocationsFor(drawer.id) }); }} small />
            </div>
          </Drawer>
        );
      })()}
      {confirm && modal?.item && (
        <Confirm message={`Remove "${modal.item.name}"?`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
      {txModal && (
        <Modal title={txModal.mode === 'add' ? 'Add Transaction' : 'Edit Transaction'} onClose={() => setTxModal(null)}>
          <AccountTransactionForm
            initial={txModal.item}
            accountCurrency={txModal.accountCurrency}
            onSave={handleTxSave}
            onDelete={() => setTxConfirm(true)}
            onClose={() => setTxModal(null)}
          />
        </Modal>
      )}
      {txConfirm && txModal?.item && (
        <Confirm message="Remove this transaction?" onConfirm={handleTxDelete} onCancel={() => setTxConfirm(false)} />
      )}
    </div>
  );
}
