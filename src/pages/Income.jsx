import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useIncome } from '../hooks/useIncome';
import { useExpenses } from '../hooks/useExpenses';
import { useLiabilities } from '../hooks/useLiabilities';
import { useInsurance } from '../hooks/useInsurance';
import { useInvestments } from '../hooks/useInvestments';
import { toINR, fmtFull, fmtShort, toMonthly, freqLabel } from '../utils/currency';
import { SectionHeader } from '../components/shared/SectionHeader';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { IncomeForm } from '../components/forms/IncomeForm';
import { ExpenseForm } from '../components/forms/ExpenseForm';
import { C, FONT } from '../utils/constants';

const CAT_COLORS = { Fixed: C.primary, Variable: C.accent, Discretionary: C.warn, Debt: C.danger };

export default function Income() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { income, addIncome, updateIncome, deleteIncome } = useIncome(walletId);
  const { expenses, addExpense, updateExpense, deleteExpense } = useExpenses(walletId);
  const { liabilities } = useLiabilities(walletId);
  const { insurance } = useInsurance(walletId);
  const { investments } = useInvestments(walletId);

  const [incomeModal, setIM] = useState(null);
  const [expModal,    setEM] = useState(null);
  const [confirm,     setConfirm] = useState(null);

  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);
  const fmts = (inr)  => fmtShort(inr, cur, rate);

  const totalIncome = income.reduce((s, i) => s + toINR(toMonthly(i.amount, i.frequency), i.currency, rate), 0);
  const totalExp    = expenses.reduce((s, e) => s + toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate), 0);
  const emiTotal    = liabilities.reduce((s, l) => s + toINR(l.emi_amount, l.currency, rate), 0);
  const insurancePremiumTotal = insurance.reduce((s, i) => s + toINR(toMonthly(i.premium_amount || 0, i.frequency), i.currency, rate), 0);
  const sipTotal    = investments.filter(i => i.track_as_expense).reduce((s, i) => s + toINR(i.sip_amount || 0, i.currency, rate), 0);
  const totalAllExp = totalExp + emiTotal + insurancePremiumTotal + sipTotal;
  const savings     = totalIncome - totalAllExp;
  const savingsRate = totalIncome > 0 ? ((savings / totalIncome) * 100).toFixed(0) : 0;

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Income & Expenses" sub={`Monthly view · ${new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
        <StatCard label="Monthly Income"   value={fmts(totalIncome)}  color={C.accent}  bg={C.accentLight}  />
        <StatCard label="Monthly Expenses" value={fmts(totalAllExp)}  color={C.danger}  bg={C.dangerLight}  />
        <StatCard label="Net Savings"      value={fmts(savings)}      color={C.primary} bg={C.primaryLight} />
        <StatCard label="Savings Rate"     value={`${savingsRate}%`}  color={C.indigo}  bg={C.indigoLight}  />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {/* Income */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Income Sources</span>
            <Button label="+ Add" onClick={() => setIM({ mode: 'add' })} variant="ghost" small />
          </div>
          {income.map((item, i) => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: i < income.length - 1 ? `1px solid ${C.borderLight}` : 'none', cursor: 'pointer' }}
              onClick={() => setIM({ mode: 'edit', item })}>
              <div>
                <div style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{item.label}</div>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 1 }}>{item.frequency} · {item.owner}</div>
              </div>
              <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.accent }}>{fmt(item.amount, item.currency)}</div>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontFamily: FONT, fontSize: 14, fontWeight: 600 }}>
            <span style={{ color: C.textMid }}>Total / month</span>
            <span style={{ color: C.accent }}>{fmts(totalIncome)}</span>
          </div>
        </Card>

        {/* Expenses */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Expenses</span>
            <Button label="+ Add" onClick={() => setEM({ mode: 'add' })} variant="ghost" small />
          </div>
          {expenses.map((item, i) => {
            const periodAmt  = toINR(item.budgeted_amount, item.currency, rate);
            const monthlyAmt = toINR(toMonthly(item.budgeted_amount, item.frequency), item.currency, rate);
            const nonMonthly = item.frequency !== 'Monthly';
            return (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: i < expenses.length - 1 ? `1px solid ${C.borderLight}` : 'none', cursor: 'pointer' }}
                onClick={() => setEM({ mode: 'edit', item })}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{item.label}</span>
                    <Tag label={item.category} color={CAT_COLORS[item.category] || C.textSoft} />
                    {nonMonthly && <Tag label={item.frequency} color={C.indigo} />}
                  </div>
                  {nonMonthly && <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 1 }}>{fmtFull(periodAmt, cur, rate)}/{freqLabel(item.frequency)} → {fmtFull(monthlyAmt, cur, rate)}/mo equiv.</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.danger }}>{fmtFull(periodAmt, cur, rate)}</div>
                  {nonMonthly && <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{fmtFull(monthlyAmt, cur, rate)}/mo</div>}
                </div>
              </div>
            );
          })}
          <div style={{ padding: '8px 0 0', borderTop: `1px solid ${C.border}`, marginTop: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 13, color: C.textMid, padding: '4px 0' }}>
              <span>EMIs (from liabilities)</span>
              <span style={{ fontWeight: 600, color: C.danger }}>{fmtFull(emiTotal, cur, rate)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 13, color: C.textMid, padding: '4px 0' }}>
              <span>Insurance Premiums</span>
              <span style={{ fontWeight: 600, color: C.danger }}>{fmtFull(insurancePremiumTotal, cur, rate)}</span>
            </div>
            {sipTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 13, color: C.textMid, padding: '4px 0' }}>
                <span>SIPs (from salary)</span>
                <span style={{ fontWeight: 600, color: C.danger }}>{fmtFull(sipTotal, cur, rate)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 14, fontWeight: 600, padding: '4px 0' }}>
              <span style={{ color: C.textMid }}>Total / month (normalised)</span>
              <span style={{ color: C.danger }}>{fmts(totalAllExp)}</span>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Monthly Savings Rate</span>
          <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.primary }}>{savingsRate}%</span>
        </div>
        <ProgressBar pct={Number(savingsRate)} color={C.primary} height={8} />
        <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, marginTop: 6 }}>
          You save {fmts(savings)} per month — {savingsRate}% of gross income.
        </div>
      </Card>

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
    </div>
  );
}
