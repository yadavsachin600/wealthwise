import { useState, useMemo } from 'react';
import { Repeat, ChevronDown, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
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

function MetricCol({ label, children }) {
  return (
    <div>
      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 3 }}>{label}</div>
      {children}
    </div>
  );
}

function GroupHeader({ type, count, totalValue, groupXirr, fmts }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 4px' }}>
      <div style={{ flex: 1, height: 1, background: C.border }} />
      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, whiteSpace: 'nowrap', display: 'flex', gap: 8 }}>
        <span style={{ color: C.textMid, fontWeight: 500 }}>{TAB_LABELS[type] || type} ({count})</span>
        <span>·</span>
        <span>{fmts(totalValue)}</span>
        {groupXirr !== null && (
          <>
            <span>·</span>
            <span style={{ color: groupXirr >= 0 ? C.accent : C.danger, fontWeight: 500 }}>
              XIRR {groupXirr >= 0 ? '+' : ''}{groupXirr}%
            </span>
          </>
        )}
      </div>
      <div style={{ flex: 1, height: 1, background: C.border }} />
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
  const [modal,         setModal]         = useState(null);
  const [confirm,       setConfirm]       = useState(null);

  // Pre-load all transactions once at page level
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

  // Tabs — only show types that exist in data
  const availableTypes = useMemo(() => [
    'All',
    ...TYPE_ORDER.slice(1).filter(t => investments.some(i => i.investment_type === t)),
  ], [investments]);

  // Filtered dataset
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
          allFlows.push({
            date: new Date(t.date),
            amount: isOut ? -toINR(t.amount, inv.currency, rate) : toINR(t.amount, inv.currency, rate),
          });
        });
    });
    if (!allFlows.length) return null;
    allFlows.sort((a, b) => a.date - b.date);
    allFlows.push({ date: new Date(), amount: summaryTotalValue });
    const r = xirr(allFlows);
    return r !== null ? parseFloat((r * 100).toFixed(1)) : null;
  }, [filtered, txMap, summaryTotalValue, rate]);

  // Sort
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
        // Use original currency so % is correct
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

  // Formatters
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

  const toggleExpand = (invId) => setExpandedId(id => id === invId ? null : invId);

  // ── Investment row card ──────────────────────────────────────────────────────
  const renderRow = (inv) => {
    const txs       = txMap.get(inv.id) || [];
    const investedAmt = totalInvested(txs);
    const investedINR = toINR(investedAmt, inv.currency, rate);
    const xirrPct   = calcXirr(txs, inv.current_value);
    const absRetPct = absoluteReturn(txs, inv.current_value);
    const links     = linksForInv(inv.id);
    const isExpanded = expandedId === inv.id;

    return (
      <div key={inv.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, background: C.surface, marginBottom: 8, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px' }}>

          {/* Title row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Tag label={inv.investment_type} color={TYPE_COLORS[inv.investment_type] || C.textSoft} />
              <span>{inv.country === 'IN' ? '🇮🇳' : '🇺🇸'}</span>
              <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text }}>{inv.name}</span>
              {inv.sip_amount > 0 && (
                <span style={{ fontFamily: FONT, fontSize: 12, color: C.indigo, background: C.indigoLight, borderRadius: 99, padding: '2px 8px', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Repeat size={11} /> SIP {fmts(toINR(inv.sip_amount, inv.currency, rate))}/mo
                </span>
              )}
              {inv.end_date && (
                <span style={{ fontFamily: FONT, fontSize: 12, color: C.warn, background: C.warnLight, borderRadius: 99, padding: '2px 8px', fontWeight: 500 }}>
                  Matures {inv.end_date}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0 }}>
              <span
                style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, cursor: 'pointer' }}
                onClick={() => toggleExpand(inv.id)}
              >
                {txs.length} tx
              </span>
              <span
                style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer' }}
                onClick={(e) => { e.stopPropagation(); openEdit(inv); }}
              >
                Edit
              </span>
              <span
                onClick={() => toggleExpand(inv.id)}
                style={{ cursor: 'pointer', display: 'inline-flex', color: C.textSoft, transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'none' }}
              >
                <ChevronDown size={15} />
              </span>
            </div>
          </div>

          {/* Metrics grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 16 }}>
            <MetricCol label="Current Value">
              <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.primary }}>{fmt(inv.current_value, inv.currency)}</div>
            </MetricCol>

            <MetricCol label="Invested">
              <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, color: C.textMid }}>
                {investedAmt > 0 ? fmts(investedINR) : '—'}
              </div>
            </MetricCol>

            <MetricCol label="Abs Return">
              <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: absRetPct === null ? C.textSoft : absRetPct >= 0 ? C.accent : C.danger }}>
                {absRetPct !== null ? `${absRetPct >= 0 ? '+' : ''}${absRetPct}%` : '—'}
              </div>
            </MetricCol>

            <MetricCol label="XIRR">
              {xirrPct !== null ? (
                <div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 700, color: xirrPct >= 0 ? C.accent : C.danger }}>
                  {xirrPct >= 0 ? '+' : ''}{xirrPct}%
                </div>
              ) : (
                <div
                  style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer' }}
                  onClick={(e) => { e.stopPropagation(); setExpandedId(inv.id); }}
                >
                  Add transactions
                </div>
              )}
            </MetricCol>

            <MetricCol label={inv.identifier ? 'ISIN / Ticker' : inv.current_units != null ? 'Units' : 'Owner'}>
              <div style={{ fontFamily: FONT, fontSize: 14, color: C.textMid }}>
                {inv.identifier || (inv.current_units != null ? inv.current_units.toLocaleString() : inv.owner || '—')}
              </div>
            </MetricCol>
          </div>

          {/* Goal tags */}
          {links.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              {links.map(l => {
                const g = goalMap[l.goal_id];
                return g ? (
                  <Tag key={l.id} label={`${g.icon} ${g.name} ${l.pct}%`} color={g.color} />
                ) : null;
              })}
            </div>
          )}
        </div>

        {/* Expanded transaction history */}
        {isExpanded && (
          <div style={{ borderTop: `1px solid ${C.border}`, background: C.surface, padding: '16px 18px 18px' }}>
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
        <StatCard
          label="Total Value"
          value={fmts(summaryTotalValue)}
          color={C.primary} bg={C.primaryLight}
          sub={`${filtered.length} holding${filtered.length !== 1 ? 's' : ''}`}
        />
        <StatCard
          label="Invested"
          value={summaryTotalInvested > 0 ? fmts(summaryTotalInvested) : '—'}
          color={C.textMid} bg={C.surfaceAlt}
        />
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

      {/* Sort bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginRight: 2 }}>Sort by:</span>
        {[
          { key: 'value',  label: 'Value'  },
          { key: 'name',   label: 'Name'   },
          { key: 'xirr',   label: 'XIRR'  },
          { key: 'return', label: 'Return' },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => toggleSort(key)}
            style={{
              fontFamily: FONT, fontSize: 12, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
              border: sortBy === key ? `1.5px solid ${C.primary}` : `1px solid ${C.border}`,
              background: sortBy === key ? C.primaryLight : C.surface,
              color: sortBy === key ? C.primary : C.textMid,
              fontWeight: sortBy === key ? 500 : 400,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              {label} {sortBy === key ? (sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={11} />}
            </span>
          </button>
        ))}
      </div>

      {/* Investment list */}
      {sorted.length === 0 ? (
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '40px 24px', textAlign: 'center' }}>
          <div style={{ fontFamily: FONT, fontSize: 15, color: C.textSoft, marginBottom: 14 }}>
            No {activeType !== 'All' ? (TAB_LABELS[activeType] || activeType) : ''} investments found
            {activeCountry !== 'All' ? ` in ${activeCountry}` : ''}.
          </div>
          <Button label="+ Add Investment" onClick={() => setModal({ mode: 'add', initialAllocations: [] })} small />
        </div>
      ) : displayGroups ? (
        displayGroups.map(({ type, items, totalValue, groupXirr }) => (
          <div key={type}>
            <GroupHeader type={type} count={items.length} totalValue={totalValue} groupXirr={groupXirr} fmts={fmts} />
            {items.map(inv => renderRow(inv))}
          </div>
        ))
      ) : (
        sorted.map(inv => renderRow(inv))
      )}

      {sorted.length > 0 && (
        <button
          onClick={() => setModal({ mode: 'add', initialAllocations: [] })}
          style={{ fontFamily: FONT, padding: 9, border: `1.5px dashed ${C.border}`, borderRadius: 8, background: 'transparent', color: C.textSoft, fontSize: 14, cursor: 'pointer' }}
        >
          + Add Investment
        </button>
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
