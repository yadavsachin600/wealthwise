import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useLiabilities } from '../hooks/useLiabilities';
import { useAssets } from '../hooks/useAssets';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { SectionHeader } from '../components/shared/SectionHeader';
import { DetailRow } from '../components/shared/DetailRow';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { LiabilityForm } from '../components/forms/LiabilityForm';
import { C, FONT, TYPE_COLORS } from '../utils/constants';

export default function Liabilities() {
  const { walletId, displayCurrency: cur, exchangeRate: rate, currentYear } = useApp();
  const toast = useToastCtx();
  const { liabilities, addLiability, updateLiability, deleteLiability } = useLiabilities(walletId);
  const { assets } = useAssets(walletId);

  const [modal,   setModal]   = useState(null);
  const [drawer,  setDrawer]  = useState(null);
  const [confirm, setConfirm] = useState(false);

  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);
  const fmts = (inr)  => fmtShort(inr, cur, rate);

  const totalDebt = liabilities.reduce((s, l) => s + toINR(l.outstanding, l.currency, rate), 0);
  const totalEMI  = liabilities.reduce((s, l) => s + toINR(l.emi_amount, l.currency, rate), 0);

  const handleSave = async (f) => {
    if (modal.mode === 'add') { await addLiability(f); toast.push('Loan added'); }
    else { await updateLiability(f.id, f); toast.push('Loan updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteLiability(modal.item.id);
    toast.push('Loan removed', 'warn');
    setModal(null); setConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Debts & Liabilities" sub="Outstanding loans and monthly EMIs" btnLabel="+ Add Loan" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
        <StatCard label="Total Outstanding" value={fmts(totalDebt)}          color={C.danger}  bg={C.dangerLight}  />
        <StatCard label="Monthly EMIs"      value={fmts(totalEMI)}           color={C.warn}    bg={C.warnLight}    />
        <StatCard label="Active Loans"      value={liabilities.length}       color={C.primary} bg={C.primaryLight} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {liabilities.map(loan => {
          const bal         = toINR(loan.outstanding, loan.currency, rate);
          const emi         = toINR(loan.emi_amount, loan.currency, rate);
          const yLeft       = loan.end_date ? Math.max(new Date(loan.end_date).getFullYear() - currentYear, 0) : 0;
          const interest    = Math.max((emi * yLeft * 12) - bal, 0);
          const linkedAsset = loan.linked_asset_id ? assets.find(a => a.id === loan.linked_asset_id) : null;
          return (
            <Card key={loan.id} onClick={() => setDrawer(loan)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text }}>{loan.name}</div>
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 1 }}>{loan.lender} · {loan.interest_rate}% · Closes {loan.end_date?.slice(0, 4)}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Tag label={loan.liability_type} color={TYPE_COLORS[loan.liability_type] || C.textSoft} />
                  <span style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer' }} onClick={e => { e.stopPropagation(); setModal({ mode: 'edit', item: loan }); }}>Edit</span>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
                {[
                  { label: 'Outstanding',  value: fmts(bal),      color: C.danger  },
                  { label: 'Monthly EMI',  value: fmts(emi),      color: C.warn    },
                  { label: 'Years Left',   value: `${yLeft} yrs`, color: C.text    },
                  { label: 'Interest Due', value: fmts(interest),  color: C.textMid },
                ].map(d => (
                  <div key={d.label}>
                    <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 3 }}>{d.label}</div>
                    <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: d.color }}>{d.value}</div>
                  </div>
                ))}
              </div>
              {linkedAsset && (
                <div style={{ marginTop: 10, padding: '6px 10px', background: C.primaryLight, borderRadius: 7, fontFamily: FONT, fontSize: 12, color: C.primary, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Link2 size={12} /> Secured against: {linkedAsset.name}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Loan' : 'Edit Loan'} onClose={() => setModal(null)} width={560}>
          <LiabilityForm initial={modal.item} assets={assets} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}
      {drawer && (
        <Drawer title={drawer.name} onClose={() => setDrawer(null)}>
          <DetailRow label="Lender"        value={drawer.lender} />
          <DetailRow label="Type"          value={drawer.liability_type} />
          <DetailRow label="Principal"     value={fmt(drawer.principal, drawer.currency)} />
          <DetailRow label="Outstanding"   value={fmt(drawer.outstanding, drawer.currency)} color={C.danger} />
          <DetailRow label="Interest Rate" value={`${drawer.interest_rate}% p.a.`} />
          <DetailRow label="Monthly EMI"   value={fmt(drawer.emi_amount, drawer.currency)} color={C.warn} />
          <DetailRow label="Start Date"    value={drawer.start_date} />
          <DetailRow label="End Date"      value={drawer.end_date} />
          {drawer.linked_asset_id && <DetailRow label="Secured Against" value={assets.find(a => a.id === drawer.linked_asset_id)?.name || '—'} />}
          {drawer.notes && <DetailRow label="Notes" value={drawer.notes} />}
          <div style={{ marginTop: 16 }}>
            <Button label="Edit" onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer }); }} small />
          </div>
        </Drawer>
      )}
      {confirm && modal?.item && (
        <Confirm message={`Delete "${modal.item.name}"?`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}
