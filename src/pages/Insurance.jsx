import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useInsurance } from '../hooks/useInsurance';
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
import { InsuranceForm } from '../components/forms/InsuranceForm';
import { C, FONT, TYPE_COLORS } from '../utils/constants';

const STATUS_COLORS = { Active: C.accent, 'Due Soon': C.warn, Lapsed: C.danger, Expired: C.textSoft };

export default function Insurance() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { insurance, addInsurance, updateInsurance, deleteInsurance } = useInsurance(walletId);
  const { assets } = useAssets(walletId);

  const [modal,   setModal]   = useState(null);
  const [drawer,  setDrawer]  = useState(null);
  const [confirm, setConfirm] = useState(false);

  const fmts = (inr) => fmtShort(inr, cur, rate);
  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);

  const totalPremium = insurance.reduce((s, i) => s + toINR(i.premium_amount, i.currency, rate), 0);

  const handleSave = async (f) => {
    if (modal.mode === 'add') { await addInsurance(f); toast.push('Policy added'); }
    else { await updateInsurance(f.id, f); toast.push('Policy updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteInsurance(modal.item.id);
    toast.push('Policy removed', 'warn');
    setModal(null); setConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Insurance Policies" sub="All policies for you and your family" btnLabel="+ Add Policy" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
        <StatCard label="Annual Premium"  value={fmts(totalPremium)}                                    color={C.primary} bg={C.primaryLight} />
        <StatCard label="Active Policies" value={insurance.filter(i => i.status === 'Active').length}   color={C.accent}  bg={C.accentLight}  />
        <StatCard label="Due for Renewal" value={insurance.filter(i => i.status === 'Due Soon').length} color={C.warn}    bg={C.warnLight}    />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 12 }}>
        {insurance.map(ins => {
          const linkedAsset = ins.linked_asset_id ? assets.find(a => a.id === ins.linked_asset_id) : null;
          return (
            <Card key={ins.id} onClick={() => setDrawer(ins)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <Tag label={ins.insurance_type} color={TYPE_COLORS[ins.insurance_type] || C.textSoft} />
                <Tag label={ins.status} color={STATUS_COLORS[ins.status] || C.textSoft} />
              </div>
              <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 4 }}>{ins.policy_name}</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 12 }}>{ins.insurer}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                {[
                  { label: 'Cover',   value: fmts(toINR(ins.cover_amount, ins.currency, rate)) },
                  { label: 'Premium', value: fmt(ins.premium_amount, ins.currency) },
                  { label: 'Renews',  value: ins.premium_due_date?.slice(0, 7) },
                ].map(d => (
                  <div key={d.label}>
                    <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 2 }}>{d.label}</div>
                    <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, color: C.text }}>{d.value}</div>
                  </div>
                ))}
              </div>
              {linkedAsset && (
                <div style={{ marginTop: 10, padding: '6px 10px', background: C.primaryLight, borderRadius: 7, fontFamily: FONT, fontSize: 12, color: C.primary, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Link2 size={12} /> {linkedAsset.name}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Policy' : 'Edit Policy'} onClose={() => setModal(null)} width={560}>
          <InsuranceForm initial={modal.item} assets={assets} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}
      {drawer && (
        <Drawer title={drawer.policy_name} onClose={() => setDrawer(null)}>
          <DetailRow label="Insurer"      value={drawer.insurer} />
          {drawer.policy_number && <DetailRow label="Policy No."   value={drawer.policy_number} />}
          <DetailRow label="Type"         value={drawer.insurance_type} />
          <DetailRow label="Status"       value={drawer.status} color={STATUS_COLORS[drawer.status]} />
          <DetailRow label="Cover Amount" value={fmt(drawer.cover_amount, drawer.currency)} color={C.primary} />
          <DetailRow label="Premium"      value={`${fmt(drawer.premium_amount, drawer.currency)} / ${drawer.frequency}`} />
          <DetailRow label="Due Date"     value={drawer.premium_due_date} />
          <DetailRow label="Start Date"   value={drawer.policy_start_date} />
          {drawer.maturity_date  && <DetailRow label="Maturity Date"   value={drawer.maturity_date} />}
          {drawer.policy_term    && <DetailRow label="Policy Term"     value={drawer.policy_term} />}
          {drawer.paying_term    && <DetailRow label="Paying Term"     value={drawer.paying_term} />}
          {drawer.insured_members && <DetailRow label="Insured"        value={drawer.insured_members} />}
          {drawer.nominee_name   && <DetailRow label="Nominee"         value={drawer.nominee_name} />}
          {drawer.agent_name     && <DetailRow label="Agent"           value={drawer.agent_name} />}
          {drawer.linked_asset_id && <DetailRow label="Linked Asset"   value={assets.find(a => a.id === drawer.linked_asset_id)?.name || '—'} />}
          {drawer.notes          && <DetailRow label="Notes"           value={drawer.notes} />}
          <div style={{ marginTop: 16 }}>
            <Button label="Edit" onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer }); }} small />
          </div>
        </Drawer>
      )}
      {confirm && modal?.item && (
        <Confirm message={`Delete "${modal.item.policy_name}"?`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}
