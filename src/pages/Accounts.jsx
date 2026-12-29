import { useState } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useAccounts } from '../hooks/useAccounts';
import { useGoals } from '../hooks/useGoals';
import { useInstitutions } from '../hooks/useInstitutions';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { calcAccountAllocation } from '../utils/finance';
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
import { TH, TD } from '../components/forms/Field';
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Accounts & Cash" sub="Bank accounts and liquid cash" btnLabel="+ Add Account" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10 }}>
        <StatCard label="Total Balance"   value={fmts(totalBal)}         color={C.primary} bg={C.primaryLight} />
        <StatCard label="Unallocated Cash" value={fmts(unallocatedTotal)} color={C.accent} bg={C.accentLight} sub="Not earmarked for a goal" />
        <StatCard label="Annual Interest" value={fmts(annualInterest)}   color={C.indigo}  bg={C.indigoLight}  sub={`Avg ${wavgRate.toFixed(1)}% rate`} />
        <StatCard label="INR Accounts"    value={fmtShort(totalINR, 'INR', rate)} color={C.text} bg={C.surfaceAlt} sub={`${accounts.filter(a => a.currency === 'INR').length} accounts`} />
        <StatCard label="USD Accounts"    value={`$${Math.round(totalUSD).toLocaleString()}`} color={C.warn} bg={C.warnLight} sub={`${accounts.filter(a => a.currency === 'USD').length} accounts`} />
      </div>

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
              { label: 'Annual Earn', col: null            },
              { label: '',            col: null            },
            ].map(({ label, col }) => (
              <th key={label}
                onClick={col ? () => toggleSort(col) : undefined}
                style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: col ? C.primary : C.textSoft, textAlign: 'left', padding: '8px 12px', textTransform: 'uppercase', letterSpacing: 0.4, whiteSpace: 'nowrap', cursor: col ? 'pointer' : 'default', userSelect: 'none' }}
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
                <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => setDrawer(a)}>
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
        <button onClick={() => setModal({ mode: 'add' })} style={{ fontFamily: FONT, marginTop: 12, width: '100%', padding: 9, border: `1.5px dashed ${C.border}`, borderRadius: 8, background: 'transparent', color: C.textSoft, fontSize: 14, cursor: 'pointer' }}>+ Add Account</button>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Card>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 12 }}>Balance by Type</div>
          {['Savings', 'Checking', 'NRE', 'NRO', 'Cash', 'Current', 'Other']
            .map(type => ({ type, typeBal: accounts.filter(a => a.account_type === type).reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0) }))
            .filter(({ typeBal }) => typeBal > 0)
            .sort((a, b) => b.typeBal - a.typeBal)
            .map(({ type, typeBal }) => {
            const pct = totalBal > 0 ? (typeBal / totalBal * 100).toFixed(0) : 0;
            return (
              <div key={type} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 12, color: C.textMid, marginBottom: 4 }}>
                  <span><Tag label={type} color={ACCT_COLORS[type] || C.textSoft} /><span style={{ marginLeft: 8 }}>{fmts(typeBal)}</span></span>
                  <span style={{ color: C.text }}>{pct}%</span>
                </div>
                <div style={{ background: C.surfaceAlt, borderRadius: 99, height: 5, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: ACCT_COLORS[type] || C.textSoft, borderRadius: 99 }} />
                </div>
              </div>
            );
          })}
        </Card>
        <Card>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 12 }}>Interest Earnings</div>
          {accounts.filter(a => a.interest_rate > 0).map((a, i, arr) => {
            const earnINR = toINR(a.balance, a.currency, rate) * a.interest_rate / 100;
            return (
              <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: i < arr.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                <div>
                  <div style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{a.name}</div>
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{a.interest_rate}%</div>
                </div>
                <div style={{ fontFamily: FONT, fontSize: 13, fontWeight: 600, color: C.accent }}>+{fmts(earnINR)}/yr</div>
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontFamily: FONT, fontSize: 14, fontWeight: 600, borderTop: `1px solid ${C.border}`, marginTop: 4 }}>
            <span style={{ color: C.textMid }}>Total / year</span>
            <span style={{ color: C.accent }}>+{fmts(annualInterest)}</span>
          </div>
        </Card>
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
            <div style={{ marginTop: 16 }}>
              <Button label="Edit" onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer, initialAllocations: initialAllocationsFor(drawer.id) }); }} small />
            </div>
          </Drawer>
        );
      })()}
      {confirm && modal?.item && (
        <Confirm message={`Remove "${modal.item.name}"?`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}
