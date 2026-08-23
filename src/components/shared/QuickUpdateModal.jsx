import { useState } from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { C, FONT } from '../../utils/constants';
import { calcXirr } from '../../utils/finance';

function renderRows(items, vals, setVals, nameKey, valKey, txMap) {
  return items.map(item => {
    const cur  = vals[item.id];
    const prev = item[valKey];
    const diff = cur - prev;
    const pct  = prev > 0 ? ((diff / prev) * 100).toFixed(1) : '0.0';
    const up   = diff >= 0;

    const xirrHint = (() => {
      if (!txMap || valKey !== 'current_value') return null;
      const txs = txMap instanceof Map ? txMap.get(item.id) : txMap?.[item.id];
      if (!txs || txs.length === 0) return null;
      const xirrPct = calcXirr(txs, cur);
      if (xirrPct === null) return null;
      return `${txs.length} tx · XIRR ${xirrPct >= 0 ? '+' : ''}${xirrPct}%`;
    })();

    return (
      <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 90px 160px', gap: 12, alignItems: 'center', padding: '11px 0', borderBottom: `1px solid ${C.borderLight}` }}>
        <div>
          <div style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{item[nameKey]}</div>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 1 }}>
            {item.currency} · Last: {prev?.toLocaleString('en-IN')}
          </div>
          {xirrHint && <div style={{ fontFamily: FONT, fontSize: 12, color: C.indigo, marginTop: 2 }}>{xirrHint}</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          {diff !== 0 ? (
            <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: up ? C.accent : C.danger, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
              {up ? <ArrowUp size={11} /> : <ArrowDown size={11} />} {Math.abs(pct)}%
            </div>
          ) : (
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>No change</div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontFamily: FONT, fontSize: 14, color: C.textMid }}>{item.currency === 'USD' ? '$' : '₹'}</span>
          <input
            type="number"
            value={cur}
            onChange={e => setVals(p => ({ ...p, [item.id]: Number(e.target.value) }))}
            style={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, border: `1.5px solid ${C.border}`, borderRadius: 8, padding: '6px 10px', width: '100%', outline: 'none', background: C.surfaceAlt }}
          />
        </div>
      </div>
    );
  });
}

export function QuickUpdateModal({ investments = [], assets = [], accounts = [], liabilities = [], txMap, onSave, onClose }) {
  const [invVals,   setInvVals]   = useState(() => Object.fromEntries(investments.map(i => [i.id, i.current_value])));
  const [assetVals, setAssetVals] = useState(() => Object.fromEntries(assets.map(a => [a.id, a.current_value])));
  const [acctVals,  setAcctVals]  = useState(() => Object.fromEntries(accounts.map(a => [a.id, a.balance])));
  const [liabVals,  setLiabVals]  = useState(() => Object.fromEntries(liabilities.map(l => [l.id, l.outstanding])));
  const [tab, setTab] = useState('investments');

  const changedCount = [
    ...investments.filter(i => invVals[i.id]  !== i.current_value),
    ...assets.filter(a      => assetVals[a.id] !== a.current_value),
    ...accounts.filter(a    => acctVals[a.id]  !== a.balance),
    ...liabilities.filter(l => liabVals[l.id]  !== l.outstanding),
  ].length;

  const tabs = [
    { id: 'investments', label: `Investments (${investments.length})` },
    { id: 'assets',      label: `Assets (${assets.length})` },
    { id: 'accounts',    label: `Accounts (${accounts.length})` },
    { id: 'liabilities', label: `Liabilities (${liabilities.length})` },
  ];

  const handleSave = () => {
    onSave({ invVals, assetVals, acctVals, liabVals });
    onClose();
  };

  return (
    <Modal title="Monthly Quick Update" onClose={onClose} width={640}>
      <div style={{ background: `linear-gradient(135deg,${C.primary},#3B82F6)`, borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontFamily: FONT, fontSize: 14, color: 'rgba(255,255,255,0.8)' }}>Net Worth Impact</div>
        <div style={{ fontFamily: FONT, fontSize: 16, fontWeight: 600, color: '#fff' }}>
          {changedCount} item{changedCount !== 1 ? 's' : ''} updated
        </div>
      </div>

      <div style={{ display: 'flex', gap: 3, background: C.surfaceAlt, borderRadius: 8, padding: 3, marginBottom: 16, width: 'fit-content' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ fontFamily: FONT, padding: '5px 14px', borderRadius: 6, border: 'none', background: tab === t.id ? C.surface : 'transparent', color: tab === t.id ? C.text : C.textSoft, fontSize: 12, fontWeight: tab === t.id ? 500 : 400, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ maxHeight: 380, overflowY: 'auto' }}>
        {tab === 'investments' && renderRows(investments, invVals,  setInvVals,  'name', 'current_value', txMap)}
        {tab === 'assets'      && renderRows(assets,      assetVals, setAssetVals, 'name', 'current_value', null)}
        {tab === 'accounts'    && renderRows(accounts,    acctVals,  setAcctVals,  'name', 'balance',        null)}
        {tab === 'liabilities' && renderRows(liabilities, liabVals,  setLiabVals,  'name', 'outstanding',    null)}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16, paddingTop: 16, borderTop: `1px solid ${C.border}` }}>
        <Button label="Cancel" onClick={onClose} variant="ghost" small />
        <Button label={`Save ${changedCount} Change${changedCount !== 1 ? 's' : ''}`} onClick={handleSave} small />
      </div>
    </Modal>
  );
}
