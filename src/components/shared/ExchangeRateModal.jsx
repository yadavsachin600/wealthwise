import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { C, FONT } from '../../utils/constants';
import { updateExchangeRate } from '../../utils/dataPortability';

export function ExchangeRateModal({ currentRate, onSave, onClose }) {
  const [rate, setRate] = useState(String(currentRate));
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    const parsed = parseFloat(rate);
    if (!parsed || parsed <= 0) return;
    setBusy(true);
    try {
      await updateExchangeRate(parsed);
      onSave();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Update Exchange Rate" onClose={onClose} width={380}>
      <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, marginBottom: 16 }}>
        Set the USD → INR conversion rate used across all views. This adds a new entry to the exchange rate history.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <div style={{ fontFamily: FONT, fontSize: 14, color: C.textMid, whiteSpace: 'nowrap' }}>1 USD =</div>
        <input
          type="number"
          value={rate}
          min="1"
          step="0.5"
          onChange={e => setRate(e.target.value)}
          style={{ fontFamily: FONT, fontSize: 18, fontWeight: 600, color: C.text, border: `1.5px solid ${C.primary}`, borderRadius: 8, padding: '8px 12px', width: '100%', outline: 'none', background: C.surfaceAlt }}
          autoFocus
        />
        <div style={{ fontFamily: FONT, fontSize: 14, color: C.textMid }}>INR</div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: C.primaryLight, borderRadius: 8, marginBottom: 20 }}>
        <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid }}>Current rate</span>
        <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.primary }}>₹{currentRate.toFixed(2)}</span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Button label="Cancel" onClick={onClose} variant="ghost" small />
        <Button label={busy ? 'Saving…' : 'Update Rate'} onClick={handleSave} small disabled={busy} />
      </div>
    </Modal>
  );
}
