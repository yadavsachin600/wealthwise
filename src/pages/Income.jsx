import { useState, useMemo, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useIncome } from '../hooks/useIncome';
import { useExpenses } from '../hooks/useExpenses';
import { useLiabilities } from '../hooks/useLiabilities';
import { useInsurance } from '../hooks/useInsurance';
import { useInvestments } from '../hooks/useInvestments';
import { useExpenseActuals } from '../hooks/useExpenseActuals';
import {
  ComposedChart, Bar, Line, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { toINR, fmtShort, toMonthly } from '../utils/currency';
import { incomeAtDate } from '../utils/updateLogQueries';
import { SectionHeader } from '../components/shared/SectionHeader';

import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { IncomeForm } from '../components/forms/IncomeForm';
import { ExpenseForm } from '../components/forms/ExpenseForm';
import { Pencil, Trash2 } from 'lucide-react';
import { C, FONT } from '../utils/constants';

const MONO = ['#171717', '#404040', '#525252', '#737373', '#a3a3a3', '#d4d4d4', '#e5e5e5'];
const monoColor = (i) => MONO[Math.min(i, MONO.length - 1)];

function toYM(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function ymLabel(ym) {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
}

const TrendTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const fmt = (v) => v != null ? `₹${(v / 100000).toFixed(1)}L` : '—';
  const d = {};
  payload.forEach(p => { d[p.dataKey] = p.value; });
  const hasActuals = (d.ActualDisplay ?? 0) > 0;
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 14px', fontFamily: FONT, fontSize: 13, minWidth: 160 }}>
      <div style={{ fontWeight: 600, color: C.text, marginBottom: 8 }}>{label}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: C.indigo,   marginBottom: 3 }}><span>Income</span><span>{fmt(d.Income)}</span></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: C.textMid,  marginBottom: 3 }}><span>Budget</span><span>{fmt(d.Budget)}</span></div>
      {hasActuals && <>
        <div style={{ borderTop: `1px solid ${C.borderLight}`, margin: '6px 0' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: '#525252', marginBottom: 3 }}><span>Actual</span><span>{fmt(d.ActualDisplay)}</span></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: '#6aab8c' }}><span>Savings</span><span>{fmt(d.SavingsDisplay)}</span></div>
      </>}
    </div>
  );
};

export default function Income() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { income, addIncome, updateIncome, deleteIncome, loading: loadingIncome } = useIncome(walletId);
  const { expenses, addExpense, updateExpense, deleteExpense, loading: loadingExpenses } = useExpenses(walletId);
  const { liabilities, loading: loadingLiabilities } = useLiabilities(walletId);
  const { insurance, loading: loadingInsurance } = useInsurance(walletId);
  const { investments, loading: loadingInvestments } = useInvestments(walletId);
  const { actuals, saveActual, loading: loadingActuals } = useExpenseActuals(walletId);

  // Fetch all Income-type updateLog entries (no limit) for historical income calculation
  const incomeLogs = useLiveQuery(
    () => db.updateLog.where('wallet_id').equals(walletId).and(l => l.entity_type === 'Income').toArray(),
    [walletId]
  ) ?? [];

  const isReady = !loadingIncome && !loadingExpenses && !loadingLiabilities && !loadingInsurance && !loadingInvestments && !loadingActuals;

  const now = new Date();
  const [selectedYM, setSelectedYM] = useState(toYM(now));
  const [editingActual, setEditingActual] = useState(null); // expense_id being edited
  const [actualDraft, setActualDraft] = useState('');
  const [incomeModal, setIM] = useState(null);
  const [expModal,    setEM] = useState(null);
  const [confirm,     setConfirm] = useState(null);
  const [rowDelExp,   setRowDelExp] = useState(null);

  const fmts = (inr) => fmtShort(inr, cur, rate);

  // ── Static totals ──────────────────────────────────────────────────────────
  const totalIncome  = income.reduce((s, i) => s + toINR(toMonthly(i.amount, i.frequency), i.currency, rate), 0);
  const budgetExp    = expenses.reduce((s, e) => s + toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate), 0);
  const emiTotal     = liabilities.reduce((s, l) => s + toINR(l.emi_amount || 0, l.currency, rate), 0);
  const insPremTotal = insurance.reduce((s, i) => s + toINR(toMonthly(i.premium_amount || 0, i.frequency), i.currency, rate), 0);
  const sipTotal     = investments.filter(i => i.track_as_expense).reduce((s, i) => s + toINR(i.sip_amount || 0, i.currency, rate), 0);
  const fixedExp     = emiTotal + insPremTotal + sipTotal;
  const totalBudget  = budgetExp + fixedExp;

  // ── Actuals for selected month ─────────────────────────────────────────────
  const actualsMap = useMemo(() => {
    const m = {};
    actuals.filter(a => a.year_month === selectedYM).forEach(a => { m[a.expense_id] = a.actual_amount; });
    return m;
  }, [actuals, selectedYM]);

  const totalActual = useMemo(() => {
    const manualSum = expenses.reduce((s, e) => s + (actualsMap[e.id] != null
      ? toINR(actualsMap[e.id], e.currency, rate)
      : toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate)), 0);
    const liabSum = liabilities.reduce((s, l) => s + (actualsMap[l.id] != null
      ? toINR(actualsMap[l.id], l.currency, rate)
      : toINR(l.emi_amount || 0, l.currency, rate)), 0);
    const insSum = insurance.reduce((s, ins) => s + (actualsMap[ins.id] != null
      ? toINR(actualsMap[ins.id], ins.currency, rate)
      : toINR(toMonthly(ins.premium_amount || 0, ins.frequency), ins.currency, rate)), 0);
    const sipSum = investments.filter(i => i.track_as_expense).reduce((s, inv) => s + (actualsMap[inv.id] != null
      ? toINR(actualsMap[inv.id], inv.currency, rate)
      : toINR(inv.sip_amount || 0, inv.currency, rate)), 0);
    return manualSum + liabSum + insSum + sipSum;
  }, [expenses, liabilities, insurance, investments, actualsMap, rate]);
  const hasAnyActual = Object.keys(actualsMap).length > 0;
  const savings     = totalIncome - totalActual;
  const savingsRate = totalIncome > 0 ? ((savings / totalIncome) * 100).toFixed(0) : 0;

  // ── Income items ───────────────────────────────────────────────────────────
  const incomeItems = useMemo(() => {
    const items = income.map(i => ({
      ...i,
      monthlyINR: toINR(toMonthly(i.amount, i.frequency), i.currency, rate),
    })).sort((a, b) => b.monthlyINR - a.monthlyINR);
    return items.map((i, idx) => ({
      ...i,
      pct: totalIncome > 0 ? Math.round((i.monthlyINR / totalIncome) * 100) : 0,
      color: monoColor(idx),
    }));
  }, [income, totalIncome, rate]);

  // ── Expense items (flat list with actuals) ─────────────────────────────────
  const expenseItems = useMemo(() => {
    const manualItems = expenses.map(e => {
      const budgetINR = toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate);
      const actualRaw = actualsMap[e.id];
      const actualINR = actualRaw != null ? toINR(actualRaw, e.currency, rate) : null;
      return {
        id: e.id, label: e.label, type: 'expense', item: e,
        budgetINR, actualINR,
        displayINR: actualINR ?? budgetINR,
      };
    });
    const fixedItems = [
      ...liabilities.map(l => ({
        id: l.id, label: l.name, type: 'liability', item: l, currency: l.currency,
        budgetINR: toINR(l.emi_amount || 0, l.currency, rate),
        actualINR: actualsMap[l.id] != null ? toINR(actualsMap[l.id], l.currency, rate) : null,
        displayINR: actualsMap[l.id] != null ? toINR(actualsMap[l.id], l.currency, rate) : toINR(l.emi_amount || 0, l.currency, rate),
      })),
      ...insurance.map(ins => ({
        id: ins.id, label: ins.policy_name || ins.insurer || ins.insurance_type, type: 'insurance', item: ins, currency: ins.currency,
        budgetINR: toINR(toMonthly(ins.premium_amount || 0, ins.frequency), ins.currency, rate),
        actualINR: actualsMap[ins.id] != null ? toINR(actualsMap[ins.id], ins.currency, rate) : null,
        displayINR: actualsMap[ins.id] != null ? toINR(actualsMap[ins.id], ins.currency, rate) : toINR(toMonthly(ins.premium_amount || 0, ins.frequency), ins.currency, rate),
      })),
      ...investments.filter(i => i.track_as_expense).map(inv => ({
        id: inv.id, label: inv.name, type: 'sip', item: inv, currency: inv.currency,
        budgetINR: toINR(inv.sip_amount || 0, inv.currency, rate),
        actualINR: actualsMap[inv.id] != null ? toINR(actualsMap[inv.id], inv.currency, rate) : null,
        displayINR: actualsMap[inv.id] != null ? toINR(actualsMap[inv.id], inv.currency, rate) : toINR(inv.sip_amount || 0, inv.currency, rate),
      })),
    ];
    const all = [...manualItems, ...fixedItems]
      .filter(e => e.budgetINR > 0)
      .sort((a, b) => b.displayINR - a.displayINR);
    return all.map((e, idx) => ({
      ...e,
      pct: totalActual > 0 ? Math.round((e.displayINR / totalActual) * 100) : 0,
      color: monoColor(idx),
    }));
  }, [expenses, liabilities, insurance, investments, actualsMap, totalActual, rate]);

  // ── Month picker options (last 12 months) ─────────────────────────────────
  const monthOptions = useMemo(() => {
    const opts = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      opts.push(toYM(d));
    }
    return opts;
  }, []);

  // ── Trend chart data (last 12 months) ─────────────────────────────────────
  const trendData = useMemo(() => {
    return monthOptions.slice().reverse().map(ym => {
      const ma = {};
      actuals.filter(a => a.year_month === ym).forEach(a => { ma[a.expense_id] = a.actual_amount; });
      const hasActuals = actuals.some(a => a.year_month === ym);
      const sum = (items, getAmt, getCur) => items.reduce((s, x) =>
        s + (ma[x.id] != null ? toINR(ma[x.id], getCur(x), rate) : toINR(getAmt(x), getCur(x), rate)), 0);
      const actual =
        sum(expenses,    e => toMonthly(e.budgeted_amount, e.frequency), e => e.currency) +
        sum(liabilities, l => l.emi_amount || 0,                          l => l.currency) +
        sum(insurance,   i => toMonthly(i.premium_amount || 0, i.frequency), i => i.currency) +
        sum(investments.filter(i => i.track_as_expense), i => i.sip_amount || 0, i => i.currency);
      const [y, m] = ym.split('-').map(Number);
      const monthEndDate = new Date(y, m, 0, 23, 59, 59, 999); // last moment of the month
      const incomeForMonth = Math.round(incomeAtDate(incomeLogs, income, rate, monthEndDate));
      return {
        month: ymLabel(ym),
        Income:  incomeForMonth,
        Budget:  Math.round(totalBudget),
        Actual:  Math.round(actual),
        Savings: Math.round(incomeForMonth - actual),
        hasActuals,
      };
    });
  }, [actuals, expenses, liabilities, insurance, investments, incomeLogs, income, monthOptions, totalBudget, rate]);

  // ── Inline actual editing ──────────────────────────────────────────────────
  const startEditActual = useCallback((item) => {
    setEditingActual(item.id);
    setActualDraft(item.actualINR != null ? String(Math.round(item.actualINR)) : '');
  }, []);

  const commitActual = useCallback(async (item) => {
    const val = parseFloat(actualDraft);
    if (!isNaN(val) && val >= 0) {
      await saveActual(item.id, selectedYM, val, item.currency || item.item?.currency || 'INR');
    }
    setEditingActual(null);
    setActualDraft('');
  }, [actualDraft, saveActual, selectedYM]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const saveIncome = async (f) => {
    if (incomeModal.mode === 'add') { await addIncome(f); toast.push('Income source added'); }
    else { await updateIncome(f.id, f); toast.push('Income updated'); }
    setIM(null);
  };
  const delIncome = async () => {
    await deleteIncome(incomeModal.item.id);
    toast.push('Income removed', 'warn'); setIM(null); setConfirm(null);
  };
  const saveExp = async (f) => {
    if (expModal.mode === 'add') { await addExpense(f); toast.push('Expense added'); }
    else { await updateExpense(f.id, f); toast.push('Expense updated'); }
    setEM(null);
  };
  const delExp = async () => {
    await deleteExpense(expModal.item.id);
    toast.push('Expense removed', 'warn'); setEM(null); setConfirm(null);
  };
  const delExpRow = async () => {
    await deleteExpense(rowDelExp.id);
    toast.push('Expense deleted', 'warn'); setRowDelExp(null);
  };

  if (!isReady) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Income & Expenses" sub={`Monthly view · ${now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {[0, 1].map(k => (
          <Card key={k}>
            <div style={{ height: 16, width: 120, borderRadius: 4, background: C.borderLight, marginBottom: 12 }} />
            <div style={{ height: 36, width: 100, borderRadius: 4, background: C.borderLight, marginBottom: 16 }} />
            <div style={{ height: 7, borderRadius: 4, background: C.borderLight, marginBottom: 16 }} />
            {[0, 1, 2, 3].map(j => (
              <div key={j} style={{ height: 14, borderRadius: 4, background: C.borderLight, marginBottom: 10, width: `${70 - j * 10}%` }} />
            ))}
          </Card>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Income & Expenses" sub={`Monthly view · ${now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`} />

      {/* Income + Expenses cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* Income */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Income Sources</span>
            <Button label="+ Add" onClick={() => setIM({ mode: 'add' })} variant="ghost" small />
          </div>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 10 }}>Total income this month</div>
          <div style={{ fontFamily: FONT, fontSize: 28, fontWeight: 700, color: C.text, letterSpacing: -0.5, marginBottom: 14 }}>{fmts(totalIncome)}</div>
          {incomeItems.length > 0 && (
            <div style={{ display: 'flex', height: 7, borderRadius: 4, overflow: 'hidden', gap: 2, marginBottom: 16 }}>
              {incomeItems.map(item => (
                <div key={item.id} style={{ flex: item.monthlyINR, background: item.color, minWidth: 3 }} />
              ))}
            </div>
          )}
          {incomeItems.map((item, i) => (
            <div key={item.id}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: i < incomeItems.length - 1 ? `1px solid ${C.borderLight}` : 'none', cursor: 'pointer' }}
              onClick={() => setIM({ mode: 'edit', item })}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
              <span style={{ fontFamily: FONT, fontSize: 14, color: C.text, flex: 1 }}>{item.label}</span>
              <span style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, width: 36, textAlign: 'right' }}>{item.pct}%</span>
              <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text, width: 90, textAlign: 'right' }}>{fmts(item.monthlyINR)}</span>
            </div>
          ))}
        </Card>

        {/* Expenses */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Expenses</span>
              <select value={selectedYM} onChange={e => setSelectedYM(e.target.value)}
                style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, background: C.surfaceAlt, border: `1px solid ${C.border}`, borderRadius: 6, padding: '3px 8px', cursor: 'pointer' }}>
                {monthOptions.map(ym => <option key={ym} value={ym}>{ymLabel(ym)}</option>)}
              </select>
            </div>
            <Button label="+ Add" onClick={() => setEM({ mode: 'add' })} variant="ghost" small />
          </div>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 10 }}>
            {hasAnyActual ? 'Actual expenses · click row to enter actual' : 'Budgeted expenses · click row to enter actual'}
          </div>
          <div style={{ fontFamily: FONT, fontSize: 28, fontWeight: 700, color: C.text, letterSpacing: -0.5, marginBottom: 14 }}>{fmts(totalActual)}</div>
          {expenseItems.length > 0 && (
            <div style={{ display: 'flex', height: 7, borderRadius: 4, overflow: 'hidden', gap: 2, marginBottom: 16 }}>
              {expenseItems.map(item => (
                <div key={item.id} style={{ flex: item.displayINR, background: item.color, minWidth: 3 }} />
              ))}
            </div>
          )}
          {/* Column headers */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 0 6px', borderBottom: `1px solid ${C.border}`, marginBottom: 2 }}>
            <span style={{ width: 8, flexShrink: 0 }} />
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, flex: 1 }}>Item</span>
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, width: 36, textAlign: 'right' }}>%</span>
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, width: 76, textAlign: 'right' }}>Budget</span>
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, width: 76, textAlign: 'right' }}>Actual</span>
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, width: 52, textAlign: 'right' }}>Var</span>
            <span style={{ width: 44, flexShrink: 0 }} />
          </div>
          {expenseItems.map((item, i) => {
            const isExpense   = item.type === 'expense';
            const isLiability = item.type === 'liability';
            const isSip       = item.type === 'sip';
            const isInsurance = item.type === 'insurance';
            const sublabel    = isLiability ? 'EMI' : isInsurance ? 'Ins' : isSip ? 'SIP' : null;
            const isEditing   = editingActual === item.id;
            const hasActual   = item.actualINR != null;
            const variance    = hasActual ? item.actualINR - item.budgetINR : null;
            const varColor    = variance == null ? C.textSoft : variance > 0 ? C.danger : C.accent;

            return (
              <div key={item.id}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: i < expenseItems.length - 1 ? `1px solid ${C.borderLight}` : 'none', cursor: 'pointer' }}
                onClick={isEditing ? undefined : () => startEditActual(item)}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                <span style={{ fontFamily: FONT, fontSize: 13, color: C.text, flex: 1, lineHeight: 1.3 }}>
                  {item.label}
                  {sublabel && <span style={{ fontFamily: FONT, fontSize: 10, color: C.textSoft, marginLeft: 5 }}>{sublabel}</span>}
                </span>
                <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, width: 36, textAlign: 'right' }}>{item.pct}%</span>
                <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, width: 76, textAlign: 'right' }}>{fmts(item.budgetINR)}</span>
                {/* Actual cell — editable for manual expenses */}
                {isEditing ? (
                  <input
                    autoFocus
                    type="number"
                    value={actualDraft}
                    onChange={e => setActualDraft(e.target.value)}
                    onBlur={() => commitActual(item)}
                    onKeyDown={e => { if (e.key === 'Enter') commitActual(item); if (e.key === 'Escape') { setEditingActual(null); setActualDraft(''); } }}
                    onClick={e => e.stopPropagation()}
                    style={{ fontFamily: FONT, fontSize: 12, width: 76, textAlign: 'right', border: `1px solid ${C.primary}`, borderRadius: 5, padding: '2px 5px', outline: 'none', color: C.text, background: C.surface }}
                  />
                ) : (
                  <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: hasActual ? 600 : 400, color: hasActual ? C.text : C.textSoft, width: 76, textAlign: 'right', fontStyle: hasActual ? 'normal' : 'italic' }}>
                    {hasActual ? fmts(item.actualINR) : '—'}
                  </span>
                )}
                <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: varColor, width: 52, textAlign: 'right' }}>
                  {variance == null ? '' : (variance > 0 ? '+' : '') + fmts(Math.abs(variance))}
                </span>
                {/* Edit / Delete icons */}
                <span
                  style={{ display: 'flex', gap: 2, flexShrink: 0, width: 44 }}
                  onClick={e => e.stopPropagation()}>
                  <span title={isExpense ? 'Edit expense' : 'Imported — edit from its source page'}>
                    <button
                      onClick={isExpense ? () => setEM({ mode: 'edit', item: item.item }) : undefined}
                      disabled={!isExpense}
                      style={{ background: 'none', border: 'none', padding: 3, borderRadius: 4, cursor: isExpense ? 'pointer' : 'not-allowed', color: isExpense ? C.textSoft : C.borderLight, display: 'flex', alignItems: 'center' }}>
                      <Pencil size={13} />
                    </button>
                  </span>
                  <span title={isExpense ? 'Delete expense' : 'Imported — cannot be deleted here'}>
                    <button
                      onClick={isExpense ? () => setRowDelExp(item.item) : undefined}
                      disabled={!isExpense}
                      style={{ background: 'none', border: 'none', padding: 3, borderRadius: 4, cursor: isExpense ? 'pointer' : 'not-allowed', color: isExpense ? C.textSoft : C.borderLight, display: 'flex', alignItems: 'center' }}>
                      <Trash2 size={13} />
                    </button>
                  </span>
                </span>
              </div>
            );
          })}
        </Card>
      </div>

      {/* Budget vs Actual Trend row: two stacked tiles (25%) + chart (75%) */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'stretch' }}>
        {/* Left column: two stacked KPI tiles */}
        {(() => {
          const tracked   = trendData.filter(d => d.hasActuals);
          const avgSav    = tracked.length > 0 ? tracked.reduce((s, d) => s + d.Savings, 0) / tracked.length : savings;
          const avgInc    = tracked.length > 0 ? tracked.reduce((s, d) => s + d.Income,  0) / tracked.length : totalIncome;
          const avgPct    = avgInc > 0 ? Math.round((avgSav / avgInc) * 100) : Number(savingsRate);
          const positive  = avgSav >= 0;
          const withinBudget = tracked.filter(d => d.Actual <= d.Budget).length;
          const adherePct = tracked.length > 0 ? Math.round((withinBudget / tracked.length) * 100) : null;
          const adColor   = adherePct == null ? C.textSoft : adherePct >= 75 ? C.accent : adherePct >= 50 ? C.warn : C.danger;
          return (
            <div style={{ flex: '0 0 25%', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Avg Monthly Savings */}
              <Card style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
                <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textSoft, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Avg Monthly Savings</div>
                <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: positive ? C.text : C.danger, lineHeight: 1.1 }}>{fmts(Math.abs(avgSav))}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontFamily: FONT, fontSize: 18, fontWeight: 600, color: positive ? C.accent : C.danger }}>{positive ? '+' : '-'}{Math.abs(avgPct)}%</span>
                  <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>of income</span>
                </div>
                {tracked.length > 0 && (
                  <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginTop: 2 }}>Based on {tracked.length} tracked month{tracked.length > 1 ? 's' : ''}</div>
                )}
              </Card>

              {/* Budget Adherence */}
              <Card style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textSoft, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Budget Adherence</div>
                {tracked.length === 0 ? (
                  <div style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, fontStyle: 'italic' }}>No tracked months yet</div>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: adColor, lineHeight: 1.1 }}>{withinBudget}</span>
                      <span style={{ fontFamily: FONT, fontSize: 16, color: C.textSoft }}>/ {tracked.length}</span>
                      <span style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft }}>months</span>
                    </div>
                    {/* Fraction bar */}
                    <div style={{ height: 6, borderRadius: 4, background: C.borderLight, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${adherePct}%`, borderRadius: 4, background: adColor, transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontFamily: FONT, fontSize: 15, fontWeight: 600, color: adColor }}>{adherePct}%</span>
                      <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>within budget</span>
                    </div>
                  </>
                )}
              </Card>
            </div>
          );
        })()}

        {/* Trend chart */}
        <Card style={{ flex: '1 1 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Budget vs Actual Trend</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 2 }}>Monthly income, budgeted and actual expenses · last 12 months</div>
            </div>
            {/* Legend */}
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              {[
                { color: '#525252', label: 'Actual' },
                { color: '#6aab8c', label: 'Savings' },
                { color: '#e5e5e5', label: 'Budgeted' },
              ].map(({ color, label }) => (
                <span key={label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: color, display: 'inline-block' }} />
                  {label}
                </span>
              ))}
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                <span style={{ width: 14, height: 2, background: C.indigo, display: 'inline-block', borderRadius: 1 }} />
                Income
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart
              data={trendData.map(d => ({
                ...d,
                ActualDisplay:  d.hasActuals ? d.Actual : 0,
                SavingsDisplay: d.hasActuals ? Math.max(0, d.Savings) : 0,
                BudgetDisplay:  d.hasActuals ? 0 : d.Budget,
              }))}
              margin={{ top: 4, right: 16, bottom: 0, left: 10 }}
              barCategoryGap="35%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} vertical={false} />
              <XAxis dataKey="month" tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `${(v / 100000).toFixed(1)}L`} tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} width={42} />
              <Tooltip content={TrendTooltip} />
              {/* Future months: light budget placeholder bar */}
              <Bar dataKey="BudgetDisplay" name="Budgeted" stackId="a" fill="#e5e5e5" radius={[3, 3, 3, 3]} />
              {/* Past months: Actual (bottom) + Savings (top) stacked */}
              <Bar dataKey="ActualDisplay" name="Actual" stackId="a" fill="#525252" radius={[0, 0, 3, 3]} />
              <Bar dataKey="SavingsDisplay" name="Savings" stackId="a" fill="#6aab8c" radius={[3, 3, 0, 0]} />
              {/* Budget reference line */}
              <Line dataKey="Budget" name="Budget" type="linear" stroke="#d4d4d4" strokeWidth={1.5} strokeDasharray="4 2" dot={false} legendType="none" />
              {/* Income line */}
              <Line dataKey="Income" name="Income" type="monotone" stroke={C.indigo} strokeWidth={2} strokeDasharray="5 3" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {incomeModal && (
        <Modal title={incomeModal.mode === 'add' ? 'Add Income Source' : 'Edit Income'} onClose={() => setIM(null)}>
          <IncomeForm initial={incomeModal.item} onSave={saveIncome} onDelete={() => setConfirm('income')} onClose={() => setIM(null)} />
        </Modal>
      )}
      {expModal && (
        <Modal title={expModal.mode === 'add' ? 'Add Expense' : 'Edit Expense'} onClose={() => setEM(null)}>
          <ExpenseForm initial={expModal.item} onSave={saveExp} onDelete={() => setConfirm('expense')} onClose={() => setEM(null)} />
        </Modal>
      )}
      {confirm === 'income' && <Confirm message={`Delete "${incomeModal.item.label}"?`} onConfirm={delIncome} onCancel={() => setConfirm(null)} />}
      {confirm === 'expense' && <Confirm message={`Delete "${expModal.item.label}"?`} onConfirm={delExp} onCancel={() => setConfirm(null)} />}
      {rowDelExp && <Confirm message={`Delete "${rowDelExp.label}"? This cannot be undone.`} onConfirm={delExpRow} onCancel={() => setRowDelExp(null)} />}
    </div>
  );
}
