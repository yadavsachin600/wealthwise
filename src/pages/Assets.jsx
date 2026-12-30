import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useAssets } from '../hooks/useAssets';
import { useAccounts } from '../hooks/useAccounts';
import { useInvestments } from '../hooks/useInvestments';
import { useLiabilities } from '../hooks/useLiabilities';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { calcNetWorth } from '../utils/finance';
import { SectionHeader } from '../components/shared/SectionHeader';
import { DetailRow } from '../components/shared/DetailRow';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { AssetForm } from '../components/forms/AssetForm';
import { TH, TD } from '../components/forms/Field';
import { C, FONT, TYPE_COLORS } from '../utils/constants';

export default function Assets() {
  const { walletId, displayCurrency: cur, exchangeRate: rate } = useApp();
  const toast = useToastCtx();
  const { assets, addAsset, updateAsset, deleteAsset } = useAssets(walletId);
  const { accounts } = useAccounts(walletId);
  const { investments } = useInvestments(walletId);
  const { liabilities } = useLiabilities(walletId);

  const [modal,   setModal]   = useState(null);
  const [drawer,  setDrawer]  = useState(null);
  const [confirm, setConfirm] = useState(false);

  const fmt  = (v, c) => fmtFull(toINR(v, c, rate), cur, rate);
  const fmts = (inr)  => fmtShort(inr, cur, rate);

  const totalAssets = assets.filter(a => a.include_in_net_worth !== false).reduce((s, a) => s + toINR(a.current_value, a.currency, rate), 0);
  const totalAccts  = accounts.reduce((s, a) => s + toINR(a.balance, a.currency, rate), 0);
  const totalLiab   = liabilities.reduce((s, l) => s + toINR(l.outstanding, l.currency, rate), 0);
  const { netWorth } = calcNetWorth(assets, accounts, investments, liabilities, rate);

  const handleSave = async (f) => {
    if (modal.mode === 'add') { await addAsset(f); toast.push('Asset added'); }
    else { await updateAsset(f.id, f); toast.push('Asset updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteAsset(modal.item.id);
    toast.push('Asset removed', 'warn');
    setModal(null); setConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Assets & Net Worth" sub="All assets across India and US" btnLabel="+ Add Asset" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
        <StatCard label="Physical Assets"  value={fmts(totalAssets)} color={C.primary} bg={C.primaryLight} />
        <StatCard label="Accounts & Cash"  value={fmts(totalAccts)}  color={C.indigo}  bg={C.indigoLight}  />
        <StatCard label="Total Liabilities" value={fmts(totalLiab)} color={C.danger}  bg={C.dangerLight}  />
        <StatCard label="Net Worth"         value={fmts(netWorth)}   color={C.accent}  bg={C.accentLight}  />
      </div>

      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ borderBottom: `1px solid ${C.border}` }}>
            <TH>Asset</TH><TH>Type</TH><TH>Country</TH><TH>Owner</TH><TH>Current Value</TH><TH></TH>
          </tr></thead>
          <tbody>
            {assets.map(a => (
              <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => setDrawer(a)}>
                <TD style={{ fontWeight: 500 }}>
                  {a.name}
                  {a.include_in_net_worth === false && (
                    <span title="Excluded from Net Worth" style={{ marginLeft: 6, display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', cursor: 'default', color: C.textSoft }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 18v-2"/><path d="M12 6.344V6"/><path d="M15.414 15.414A2 2 0 0 1 14 16H8"/><path d="M16 8h-2.344"/><path d="M19.071 19.071A1 1 0 0 1 4.93 4.93"/><path d="m2 2 20 20"/><path d="M8.357 2.687a10 10 0 0 1 12.956 12.956"/><path d="M8.586 8.586A2 2 0 0 0 10 12h2"/>
                      </svg>
                    </span>
                  )}
                </TD>
                <TD><Tag label={a.asset_type} color={TYPE_COLORS[a.asset_type] || C.textSoft} /></TD>
                <TD style={{ color: C.textMid }}>{a.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'}</TD>
                <TD><Tag label={a.owner} color={C.textSoft} /></TD>
                <TD style={{ fontWeight: 600 }}>{fmt(a.current_value, a.currency)}</TD>
                <TD style={{ color: C.primary, fontSize: 12 }} onClick={e => { e.stopPropagation(); setModal({ mode: 'edit', item: a }); }}>Edit</TD>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => setModal({ mode: 'add' })} style={{ fontFamily: FONT, marginTop: 12, width: '100%', padding: 9, border: `1.5px dashed ${C.border}`, borderRadius: 8, background: 'transparent', color: C.textSoft, fontSize: 14, cursor: 'pointer' }}>+ Add Asset</button>
      </Card>

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Asset' : 'Edit Asset'} onClose={() => setModal(null)}>
          <AssetForm initial={modal.item} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}
      {drawer && (
        <Drawer title={drawer.name} onClose={() => setDrawer(null)}>
          <DetailRow label="Type"           value={drawer.asset_type} />
          <DetailRow label="Counted in Net Worth" value={drawer.include_in_net_worth === false ? 'No' : 'Yes'} color={drawer.include_in_net_worth === false ? C.textSoft : C.accent} />
          <DetailRow label="Country"        value={drawer.country === 'IN' ? '🇮🇳 India' : '🇺🇸 US'} />
          <DetailRow label="Owner"          value={drawer.owner} />
          <DetailRow label="Current Value"  value={fmt(drawer.current_value, drawer.currency)} color={C.primary} />
          <DetailRow label="Purchase Value" value={drawer.purchase_value ? fmt(drawer.purchase_value, drawer.currency) : '—'} />
          {drawer.purchase_value > 0 && (
            <DetailRow label="Total Gain" value={`${(((drawer.current_value - drawer.purchase_value) / drawer.purchase_value) * 100).toFixed(1)}%`} color={drawer.current_value >= drawer.purchase_value ? C.accent : C.danger} />
          )}
          <DetailRow label="Purchase Date" value={drawer.purchase_date || '—'} />
          {drawer.notes && <DetailRow label="Notes" value={drawer.notes} />}
          <div style={{ marginTop: 16 }}>
            <Button label="Edit" onClick={() => { setDrawer(null); setModal({ mode: 'edit', item: drawer }); }} small />
          </div>
        </Drawer>
      )}
      {confirm && modal?.item && (
        <Confirm message={`Delete "${modal.item.name}"? This cannot be undone.`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}
