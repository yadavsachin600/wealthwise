import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Repeat, ChevronDown, ArrowUp, ArrowDown, ArrowUpDown, ArrowRight } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useInvestments } from '../hooks/useInvestments';
import { useGoals } from '../hooks/useGoals';
import { useInstitutions } from '../hooks/useInstitutions';
import { db } from '../db/db';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { calcXirr, totalInvested, absoluteReturn, xirr } from '../utils/finance';
import { SectionHeader } from '../components/shared/SectionHeader';
import { TransactionHistory } from '../components/shared/TransactionHistory';
import { StatCard } from '../components/ui/StatCard';
import { Tag } from '../components/ui/Tag';
import { Modal } from '../components/ui/Modal';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { InvestmentForm } from '../components/forms/InvestmentForm';
import { C, FONT, TYPE_COLORS } from '../utils/constants';

const TYPE_ORDER = [
  'All', 'Mutual Fund', 'Equity', 'ETF',
  'Fixed Income', 'Fixed Deposit', 'Pension', 'Bonds', 'REIT', 'Other',
];
const TAB_LABELS = {
  'All':           'All',
  'Mutual Fund':   'Mutual Funds',
  'Equity':        'Equity / Stocks',
  'ETF':           'ETFs',
  'Fixed Income':  'Fixed Income',
  'Fixed Deposit': 'Fixed Deposits',
  'Pension':       'Pension',
  'Bonds':         'Bonds',
  'REIT':          'REITs',
  'Other':         'Other',
};

const COL_WIDTHS = {
  name:    'minmax(160px, 1fr)',
  value:   '130px',
  invested:'110px',
  gain:    '110px',
  xirr:    '90px',
  goals:   '130px',
  actions: '64px',
};
const GRID = `${COL_WIDTHS.name} ${COL_WIDTHS.value} ${COL_WIDTHS.invested} ${COL_WIDTHS.gain} ${COL_WIDTHS.xirr} ${COL_WIDTHS.goals} ${COL_WIDTHS.actions}`;

function SortIcon({ col, sortBy, sortDir }) {
  if (sortBy !== col) return <ArrowUpDown size={11} style={{ opacity: 0.4 }} />;
  return sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />;
}

function TableHeader({ sortBy, sortDir, onSort }) {
  const col = (key, label, align = 'left') => (
    <div
      onClick={() => onSort(key)}
      style={{
        fontFamily: FONT, fontSize: 10, fontWeight: 600, color: sortBy === key ? C.primary : C.textSoft,
        textTransform: 'uppercase', letterSpacing: 0.6, cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 4,
        justifyContent: align === 'right' ? 'flex-end' : 'flex-start',
        userSelect: 'none',
      }}
    >
      {label} <SortIcon col={key} sortBy={sortBy} sortDir={sortDir} />
    </div>
  );
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: GRID, gap: 0,
      padding: '9px 20px', borderBottom: `1px solid ${C.border}`,
      background: C.surfaceAlt,
    }}>
      {col('name',    'Investment')}
      {col('value',   'Current Value', 'right')}
      {col('invested','Invested',      'right')}
      {col('return',  'Gain / Loss',   'right')}
      {col('xirr',    'XIRR',          'right')}
      <div style={{ fontFamily: FONT, fontSize: 10, fontWeight: 600, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.6, textAlign: 'right' }}>Goals</div>
      <div />
    </div>
  );
}

function GroupRow({ type, count, totalValue, groupXirr, collapsed, onToggle, fmts }) {
  return (
    <div
      onClick={onToggle}
      style={{
        display: 'grid', gridTemplateColumns: GRID, gap: 0,
        padding: '10px 20px', borderBottom: `1px solid ${C.borderLight}`,
        background: C.surface, cursor: 'pointer',
        alignItems: 'center',
      }}
    >
      {/* Name col: type label + counts */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ChevronDown
          size={14}
          style={{ color: C.textSoft, transition: 'transform 0.2s', transform: collapsed ? 'rotate(-90deg)' : 'none', flexShrink: 0 }}
        />
        <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textMid }}>
          {TAB_LABELS[type] || type}
        </span>
        <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, background: C.borderLight, borderRadius: 99, padding: '1px 7px' }}>
          {count}
        </span>
      </div>
      {/* Value */}
      <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 500, color: C.textMid, textAlign: 'right' }}>
        {fmts(totalValue)}
      </div>
      {/* Invested — blank */}
      <div />
      {/* Gain — blank */}
      <div />
      {/* XIRR */}
      <div style={{ textAlign: 'right' }}>
        {groupXirr !== null && (
          <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: groupXirr >= 0 ? C.accent : C.danger }}>
            {groupXirr >= 0 ? '+' : ''}{groupXirr}%
          </span>
        )}
      </div>
      <div /><div />
    </div>
  );
}

export default function Investments() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { investments, addInvestment, updateInvestment, deleteInvestment } = useInvestments(walletId);
  const { goals, goalLinks } = useGoals(walletId);
  const { institutions, addInstitution } = useInstitutions(walletId);

  const [activeType,    setActiveType]    = useState('All');
  const [activeCountry, setActiveCountry] = useState('All');
  const [sortBy,        setSortBy]        = useState('value');
  const [sortDir,       setSortDir]       = useState('desc');
  const [expandedId,    setExpandedId]    = useState(null);
  const [collapsedGroups, setCollapsedGroups] = useState(new Set());
  const [modal,         setModal]         = useState(null);
  const [confirm,       setConfirm]       = useState(null);
  const [goalPopover,   setGoalPopover]   = useState(null);

  const rawTxns = useLiveQuery(() => db.investmentTransactions.toArray(), []);
  const txMap = useMemo(() => {
    const m = new Map();
    (rawTxns || []).forEach(t => {
      if (!m.has(t.investment_id)) m.set(t.investment_id, []);
      m.get(t.investment_id).push(t);
    });
    return m;
  }, [rawTxns]);

  const goalMap     = Object.fromEntries(goals.map(g => [g.id, g]));
  const linksForInv = (invId) => goalLinks.filter(l => l.investment_id === invId);

  const availableTypes = useMemo(() => [
    'All',
    ...TYPE_ORDER.slice(1).filter(t => investments.some(i => i.investment_type === t)),
  ], [investments]);

  const filtered = useMemo(() => investments.filter(inv => {
    const typeMatch    = activeType    === 'All' || inv.investment_type === activeType;
    const countryMatch = activeCountry === 'All' || inv.country === (activeCountry === 'India' ? 'IN' : 'US');
    return typeMatch && countryMatch;
  }), [investments, activeType, activeCountry]);

  // Summary bar
  const summaryTotalValue = useMemo(() =>
    filtered.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0),
  [filtered, rate]);

  const summaryTotalInvested = useMemo(() =>
    filtered.reduce((s, i) => {
      const txs = txMap.get(i.id) || [];
      return s + toINR(totalInvested(txs), i.currency, rate);
    }, 0),
  [filtered, txMap, rate]);

  const summaryGainAmt   = summaryTotalValue - summaryTotalInvested;
  const summaryAbsReturn = summaryTotalInvested > 0
    ? parseFloat(((summaryGainAmt / summaryTotalInvested) * 100).toFixed(1))
    : null;

  const summaryXirr = useMemo(() => {
    const allFlows = [];
    filtered.forEach(inv => {
      const txs = txMap.get(inv.id) || [];
      txs.filter(t => ['Buy', 'Contribution', 'Sell', 'Dividend', 'Withdrawal'].includes(t.type))
        .forEach(t => {
          const isOut = ['Buy', 'Contribution'].includes(t.type);
          allFlows.push({ date: new Date(t.date), amount: isOut ? -toINR(t.amount, inv.currency, rate) : toINR(t.amount, inv.currency, rate) });
        });
    });
    if (!allFlows.length) return null;
    allFlows.sort((a, b) => a.date - b.date);
    allFlows.push({ date: new Date(), amount: summaryTotalValue });
    const r = xirr(allFlows);
    return r !== null ? parseFloat((r * 100).toFixed(1)) : null;
  }, [filtered, txMap, summaryTotalValue, rate]);

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('desc'); }
  };

  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    const txsA = txMap.get(a.id) || [];
    const txsB = txMap.get(b.id) || [];
    let valA, valB;
    switch (sortBy) {
      case 'name':
        valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); break;
      case 'value':
        valA = toINR(a.current_value, a.currency, rate);
        valB = toINR(b.current_value, b.currency, rate); break;
      case 'xirr':
        valA = calcXirr(txsA, a.current_value) ?? -Infinity;
        valB = calcXirr(txsB, b.current_value) ?? -Infinity; break;
      case 'return':
        valA = absoluteReturn(txsA, a.current_value) ?? -Infinity;
        valB = absoluteReturn(txsB, b.current_value) ?? -Infinity; break;
      default:
        valA = toINR(a.current_value, a.currency, rate);
        valB = toINR(b.current_value, b.currency, rate);
    }
    if (typeof valA === 'string') return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    if (valA < valB) return sortDir === 'asc' ? -1 : 1;
    if (valA > valB) return sortDir === 'asc' ? 1 : -1;
    return 0;
  }), [filtered, sortBy, sortDir, txMap, rate]);

  // Groups (All tab only)
  const displayGroups = useMemo(() => {
    if (activeType !== 'All') return null;
    const m = new Map();
    sorted.forEach(inv => {
      if (!m.has(inv.investment_type)) m.set(inv.investment_type, []);
      m.get(inv.investment_type).push(inv);
    });
    return TYPE_ORDER.slice(1)
      .filter(type => m.has(type))
      .map(type => {
        const items      = m.get(type);
        const totalValue = items.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0);
        const allFlows   = [];
        items.forEach(inv => {
          (txMap.get(inv.id) || [])
            .filter(t => ['Buy', 'Contribution', 'Sell', 'Dividend', 'Withdrawal'].includes(t.type))
            .forEach(t => {
              const isOut = ['Buy', 'Contribution'].includes(t.type);
              allFlows.push({ date: new Date(t.date), amount: isOut ? -toINR(t.amount, inv.currency, rate) : toINR(t.amount, inv.currency, rate) });
            });
        });
        let groupXirr = null;
        if (allFlows.length) {
          allFlows.sort((a, b) => a.date - b.date);
          allFlows.push({ date: new Date(), amount: totalValue });
          const r = xirr(allFlows);
          groupXirr = r !== null ? parseFloat((r * 100).toFixed(1)) : null;
        }
        return { type, items, totalValue, groupXirr };
      });
  }, [activeType, sorted, txMap, rate]);

  const navigate = useNavigate();
  const fmts = (inr) => fmtShort(inr, cur, rate);
  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);

  const handleSave = async (data, allocs) => {
    if (modal.mode === 'add') { await addInvestment(data, allocs); toast.push('Investment added'); }
    else { await updateInvestment(data.id, data, allocs); toast.push('Investment updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteInvestment(confirm.id);
    toast.push('Investment removed', 'warn');
    setConfirm(null); setModal(null);
  };

  const openEdit = (inv) => {
    const initialAllocations = linksForInv(inv.id).map(l => ({ goalId: l.goal_id, pct: l.pct }));
    setModal({ mode: 'edit', item: inv, initialAllocations });
  };

  const toggleGroup = (type) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type); else next.add(type);
      return next;
    });
  };

  // ── Table row ─────────────────────────────────────────────────────────────────
  const renderRow = (inv, idx) => {
    const txs        = txMap.get(inv.id) || [];
    const investedAmt = totalInvested(txs);
    const investedINR = toINR(investedAmt, inv.currency, rate);
    const xirrPct    = calcXirr(txs, inv.current_value);
    const absRetPct  = absoluteReturn(txs, inv.current_value);
    const gainINR    = toINR(inv.current_value, inv.currency, rate) - investedINR;
    const links      = linksForInv(inv.id);
    const isExpanded = expandedId === inv.id;
    const isEven     = idx % 2 === 1;

    return (
      <div key={inv.id}>
        <div
          onClick={() => openEdit(inv)}
          style={{
            display: 'grid', gridTemplateColumns: GRID, gap: 0,
            padding: '14px 20px',
            borderBottom: `1px solid ${C.borderLight}`,
            background: isExpanded ? C.primaryLight : isEven ? C.surfaceAlt : C.surface,
            alignItems: 'center',
            transition: 'background 0.12s',
            cursor: 'pointer',
          }}
        >
          {/* Name */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12 }}>{inv.country === 'IN' ? '🇮🇳' : '🇺🇸'}</span>
              <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.name}</span>
              {inv.sip_amount > 0 && (
                <span style={{ fontFamily: FONT, fontSize: 11, color: C.indigo, background: C.indigoLight, borderRadius: 99, padding: '1px 7px', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                  <Repeat size={10} /> SIP
                </span>
              )}
              {inv.end_date && (
                <span style={{ fontFamily: FONT, fontSize: 11, color: C.warn, background: C.warnLight, borderRadius: 99, padding: '1px 7px', flexShrink: 0 }}>
                  Matures {inv.end_date}
                </span>
              )}
            </div>
            {inv.identifier && (
              <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft }}>{inv.identifier}</span>
            )}
          </div>

          {/* Current Value */}
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 400, color: C.text }}>{fmt(inv.current_value, inv.currency)}</div>
            {inv.current_units != null && (
              <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginTop: 2 }}>{inv.current_units.toLocaleString()} units</div>
            )}
          </div>

          {/* Invested */}
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 400, color: C.textMid }}>
              {investedAmt > 0 ? fmts(investedINR) : '—'}
            </div>
          </div>

          {/* Gain / Loss */}
          <div style={{ textAlign: 'right' }}>
            {absRetPct !== null ? (
              <>
                <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 400, color: absRetPct >= 0 ? C.accent : C.danger }}>
                  {absRetPct >= 0 ? '+' : ''}{absRetPct}%
                </div>
                <div style={{ fontFamily: FONT, fontSize: 11, color: gainINR >= 0 ? C.accent : C.danger, marginTop: 2 }}>
                  {gainINR >= 0 ? '+' : ''}{fmts(Math.abs(gainINR))}
                </div>
              </>
            ) : (
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>—</div>
            )}
          </div>

          {/* XIRR */}
          <div style={{ textAlign: 'right' }}>
            {xirrPct !== null ? (
              <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 400, color: xirrPct >= 0 ? C.accent : C.danger }}>
                {xirrPct >= 0 ? '+' : ''}{xirrPct}%
              </div>
            ) : (
              <div
                style={{ fontFamily: FONT, fontSize: 11, color: C.primary, cursor: 'pointer', textAlign: 'right' }}
                onClick={(e) => { e.stopPropagation(); openEdit(inv); }}
              >
                Add tx
              </div>
            )}
          </div>

          {/* Goals */}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>
            {links.slice(0, 2).map(l => {
              const g = goalMap[l.goal_id];
              return g ? (
                <span
                  key={l.id}
                  title={g.name}
                  onClick={(e) => { e.stopPropagation(); setGoalPopover({ goal: g, pct: l.pct }); }}
                  style={{ cursor: 'pointer' }}
                >
                  <Tag label={`${g.icon} ${l.pct}%`} color={g.color} />
                </span>
              ) : null;
            })}
            {links.length > 2 && (
              <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft }}>+{links.length - 2}</span>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <button
              onClick={(e) => { e.stopPropagation(); setExpandedId(id => id === inv.id ? null : inv.id); }}
              title={`${txs.length} transactions`}
              style={{
                background: 'none', border: `1px solid ${C.border}`, cursor: 'pointer',
                borderRadius: 6, padding: '2px 7px',
                fontFamily: FONT, fontSize: 11, color: isExpanded ? C.primary : C.textSoft,
                display: 'flex', alignItems: 'center', gap: 3,
              }}
            >
              {txs.length} tx
              <ChevronDown size={11} style={{ transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'none' }} />
            </button>
          </div>
        </div>

        {/* Expanded transaction history */}
        {isExpanded && (
          <div style={{ borderBottom: `1px solid ${C.border}`, background: C.surface, padding: '16px 20px 20px' }}>
            <TransactionHistory
              investmentId={inv.id}
              investmentType={inv.investment_type}
              currency={inv.currency}
            />
          </div>
        )}
      </div>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader
        title="Investments & Portfolio"
        sub="Mutual funds, equity, ETFs and more"
        btnLabel="+ Add Investment"
        onBtn={() => setModal({ mode: 'add', initialAllocations: [] })}
      />

      {/* Summary bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10 }}>
        <StatCard label="Total Value" value={fmts(summaryTotalValue)} color={C.primary} bg={C.primaryLight} sub={`${filtered.length} holding${filtered.length !== 1 ? 's' : ''}`} />
        <StatCard label="Invested" value={summaryTotalInvested > 0 ? fmts(summaryTotalInvested) : '—'} color={C.textMid} bg={C.surfaceAlt} />
        <StatCard
          label="Gain / Loss"
          value={summaryAbsReturn !== null ? `${summaryAbsReturn >= 0 ? '+' : ''}${summaryAbsReturn}%` : '—'}
          color={summaryAbsReturn === null ? C.textSoft : summaryAbsReturn >= 0 ? C.accent : C.danger}
          bg={summaryAbsReturn === null ? C.surfaceAlt : summaryAbsReturn >= 0 ? C.accentLight : C.dangerLight}
          sub={summaryAbsReturn !== null ? `${summaryGainAmt >= 0 ? '+' : ''}${fmts(Math.abs(summaryGainAmt))}` : ''}
        />
        <StatCard
          label="XIRR"
          value={summaryXirr !== null ? `${summaryXirr >= 0 ? '+' : ''}${summaryXirr}%` : '—'}
          color={summaryXirr === null ? C.textSoft : summaryXirr >= 0 ? C.accent : C.danger}
          bg={summaryXirr === null ? C.surfaceAlt : summaryXirr >= 0 ? C.accentLight : C.dangerLight}
          sub="time-weighted"
        />
        <StatCard
          label="Holdings"
          value={`${filtered.length}`}
          color={C.indigo} bg={C.indigoLight}
          sub={activeType !== 'All' ? TAB_LABELS[activeType] || activeType : 'across all types'}
        />
      </div>

      {/* Type tabs + country filter */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', flex: 1, paddingBottom: 2 }}>
          {availableTypes.map(type => (
            <button
              key={type}
              onClick={() => { setActiveType(type); setExpandedId(null); }}
              style={{
                fontFamily: FONT, fontSize: 12, fontWeight: 500,
                padding: '6px 14px', borderRadius: 99, border: 'none',
                whiteSpace: 'nowrap', cursor: 'pointer', flexShrink: 0,
                background: activeType === type ? C.primary : C.surfaceAlt,
                color: activeType === type ? '#fff' : C.textMid,
                transition: 'background 0.15s, color 0.15s',
              }}
            >
              {TAB_LABELS[type] || type}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 2, background: C.surfaceAlt, borderRadius: 8, padding: 3, flexShrink: 0 }}>
          {[
            { key: 'All',   label: '🌍 All'    },
            { key: 'India', label: '🇮🇳 India' },
            { key: 'US',    label: '🇺🇸 US'   },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => { setActiveCountry(key); setExpandedId(null); }}
              style={{
                fontFamily: FONT, fontSize: 12, padding: '5px 12px', borderRadius: 6, border: 'none',
                background: activeCountry === key ? C.surface : 'transparent',
                color: activeCountry === key ? C.text : C.textSoft,
                cursor: 'pointer', fontWeight: activeCountry === key ? 500 : 400,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {sorted.length === 0 ? (
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: '40px 24px', textAlign: 'center' }}>
          <div style={{ fontFamily: FONT, fontSize: 15, color: C.textSoft, marginBottom: 14 }}>
            No {activeType !== 'All' ? (TAB_LABELS[activeType] || activeType) : ''} investments found
            {activeCountry !== 'All' ? ` in ${activeCountry}` : ''}.
          </div>
          <Button label="+ Add Investment" onClick={() => setModal({ mode: 'add', initialAllocations: [] })} small />
        </div>
      ) : (
        <div style={{ border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden', background: C.surface }}>
          {displayGroups ? (
            displayGroups.map(({ type, items, totalValue, groupXirr }) => {
              const isCollapsed = collapsedGroups.has(type);
              return (
                <div key={type}>
                  <GroupRow
                    type={type} count={items.length} totalValue={totalValue} groupXirr={groupXirr}
                    collapsed={isCollapsed} onToggle={() => toggleGroup(type)} fmts={fmts}
                  />
                  {!isCollapsed && (
                    <div style={{ paddingLeft: 28, borderLeft: `2px solid ${TYPE_COLORS[type] || C.borderLight}`, marginLeft: 20 }}>
                      <TableHeader sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} />
                      {items.map((inv, idx) => renderRow(inv, idx))}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <>
              <TableHeader sortBy={sortBy} sortDir={sortDir} onSort={toggleSort} />
              {sorted.map((inv, idx) => renderRow(inv, idx))}
            </>
          )}
        </div>
      )}

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Investment' : 'Edit Investment'} onClose={() => setModal(null)} width={560}>
          <InvestmentForm
            initial={modal.item}
            initialAllocations={modal.initialAllocations || []}
            goals={goals}
            institutions={institutions}
            addInstitution={addInstitution}
            onSave={handleSave}
            onDelete={modal.mode === 'edit' ? () => setConfirm({ id: modal.item.id, name: modal.item.name }) : undefined}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}

      {goalPopover && (() => {
        const { goal: g, pct } = goalPopover;
        const currentYear = new Date().getFullYear();
        const yearsLeft   = g.target_year - currentYear;
        return (
          <Modal title={`${g.icon} ${g.name}`} onClose={() => setGoalPopover(null)} width={340}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Type',        value: g.goal_type },
                  { label: 'Target Year', value: g.target_year },
                  { label: 'Years Left',  value: yearsLeft > 0 ? `${yearsLeft} yr` : 'Reached' },
                  { label: 'Allocation',  value: `${pct}%`, color: g.color },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ background: C.surfaceAlt, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginBottom: 4 }}>{label}</div>
                    <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: color || C.text }}>{value}</div>
                  </div>
                ))}
              </div>
              {g.target_amount > 0 && (
                <div style={{ background: C.surfaceAlt, borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginBottom: 4 }}>Target Amount</div>
                  <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text }}>
                    {g.target_currency === 'INR' ? '₹' : '$'}{g.target_amount.toLocaleString('en-IN')} {g.target_currency}
                  </div>
                </div>
              )}
              {g.notes && (
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontStyle: 'italic' }}>{g.notes}</div>
              )}
              <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
                <button
                  onClick={() => { setGoalPopover(null); navigate('/goals', { state: { highlightId: g.id } }); }}
                  style={{ fontFamily: FONT, fontSize: 12, color: C.primary, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, padding: 0, fontWeight: 500 }}
                >
                  Open goal <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}

      {confirm && (
        <Confirm
          message={`Delete "${confirm.name}"?`}
          onConfirm={handleDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
