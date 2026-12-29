import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useInstitutions } from '../hooks/useInstitutions';
import { useAccounts } from '../hooks/useAccounts';
import { useInvestments } from '../hooks/useInvestments';
import { SectionHeader } from '../components/shared/SectionHeader';
import { DetailRow } from '../components/shared/DetailRow';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { InstitutionForm } from '../components/forms/InstitutionForm';
import { C, FONT } from '../utils/constants';

const TYPE_COLOR = {
  Bank: C.accent,
  Brokerage: C.primary,
  'Mutual Fund House': C.indigo,
  'Pension Fund': C.purple,
  Insurance: C.warn,
  Government: C.textMid,
  NBFC: C.indigo,
  Other: C.textSoft,
};

export default function Institutions() {
  const { walletId } = useApp();
  const toast = useToastCtx();
  const { institutions, addInstitution, updateInstitution, deleteInstitution } = useInstitutions(walletId);
  const { accounts } = useAccounts(walletId);
  const { investments } = useInvestments(walletId);

  const [modal,   setModal]   = useState(null);
  const [drawer,  setDrawer]  = useState(null);
  const [confirm, setConfirm] = useState(false);

  const linkedAccounts    = (id) => accounts.filter(a => a.institution_id === id);
  const linkedInvestments = (id) => investments.filter(i => i.institution_id === id);

  const handleSave = async (f) => {
    if (modal.mode === 'add') { await addInstitution(f); toast.push('Institution added'); }
    else { await updateInstitution(f.id, f); toast.push('Institution updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteInstitution(modal.item.id);
    toast.push('Institution removed', 'warn');
    setModal(null); setConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader
        title="Institutions"
        sub="Banks, brokerages, and financial institutions"
        btnLabel="+ Add Institution"
        onBtn={() => setModal({ mode: 'add' })}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        <StatCard label="Total Institutions"   value={institutions.length}                              color={C.primary} bg={C.primaryLight} />
        <StatCard label="Linked Accounts"       value={accounts.filter(a => a.institution_id).length}    color={C.accent}  bg={C.accentLight}  sub={`of ${accounts.length} accounts`} />
        <StatCard label="Linked Investments"    value={investments.filter(i => i.institution_id).length} color={C.indigo}  bg={C.indigoLight}  sub={`of ${investments.length} investments`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
        {institutions.map(inst => {
          const accts = linkedAccounts(inst.id);
          const invs  = linkedInvestments(inst.id);
          const color = TYPE_COLOR[inst.institution_type] || C.textSoft;
          return (
            <Card key={inst.id} onClick={() => setDrawer(inst)} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Building2 size={18} color={color} />
                  </div>
                  <div>
                    <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>{inst.name}</div>
                    <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{inst.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'}</div>
                  </div>
                </div>
                <Tag label={inst.institution_type} color={color} />
              </div>
              {(inst.customer_care_phone || inst.website) && (
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {inst.customer_care_phone || inst.website}
                </div>
              )}
              <div style={{ display: 'flex', gap: 12, fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                <span>{accts.length} account{accts.length !== 1 ? 's' : ''}</span>
                <span>·</span>
                <span>{invs.length} investment{invs.length !== 1 ? 's' : ''}</span>
              </div>
            </Card>
          );
        })}
        {institutions.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px 0', fontFamily: FONT, color: C.textSoft }}>
            No institutions yet — add your first bank or brokerage to get started.
          </div>
        )}
      </div>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Institution' : 'Edit Institution'} onClose={() => setModal(null)}>
          <InstitutionForm initial={modal.item} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}

      {drawer && (() => {
        const accts = linkedAccounts(drawer.id);
        const invs  = linkedInvestments(drawer.id);
        return (
          <Drawer title={drawer.name} onClose={() => setDrawer(null)}>
            <DetailRow label="Type"    value={drawer.institution_type} />
            <DetailRow label="Country" value={drawer.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'} />
            {drawer.website             && <DetailRow label="Website"       value={drawer.website} />}
            {drawer.customer_care_phone && <DetailRow label="Customer Care" value={drawer.customer_care_phone} />}
            {drawer.customer_care_email && <DetailRow label="Support Email" value={drawer.customer_care_email} />}
            {drawer.ifsc_code           && <DetailRow label="IFSC Code"     value={drawer.ifsc_code} />}
            {drawer.swift_code          && <DetailRow label="SWIFT Code"    value={drawer.swift_code} />}
            {drawer.branch              && <DetailRow label="Branch"        value={drawer.branch} />}
            {drawer.rm_name             && <DetailRow label="Rel. Manager"  value={drawer.rm_name} />}
            {drawer.rm_phone            && <DetailRow label="RM Phone"      value={drawer.rm_phone} />}
            {drawer.notes               && <DetailRow label="Notes"         value={drawer.notes} />}

            {accts.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Linked Accounts</div>
                {accts.map((a, i) => (
                  <div key={a.id} style={{ fontFamily: FONT, fontSize: 14, color: C.textMid, padding: '5px 0', borderBottom: i < accts.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                    {a.name} <span style={{ color: C.textSoft }}>({a.account_type})</span>
                  </div>
                ))}
              </div>
            )}

            {invs.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Linked Investments</div>
                {invs.map((inv, i) => (
                  <div key={inv.id} style={{ fontFamily: FONT, fontSize: 14, color: C.textMid, padding: '5px 0', borderBottom: i < invs.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                    {inv.name} <span style={{ color: C.textSoft }}>({inv.investment_type})</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <Button label="Edit" small onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer }); }} />
            </div>
          </Drawer>
        );
      })()}

      {confirm && modal?.item && (
        <Confirm
          message={`Remove "${modal.item.name}"? Linked accounts and investments will not be deleted.`}
          onConfirm={handleDelete}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  );
}
