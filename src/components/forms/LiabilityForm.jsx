import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';

const today = () => new Date().toISOString().slice(0, 10);
const BLANK = { name: '', liability_type: 'Mortgage', lender: '', currency: 'INR', principal: '', outstanding: '', interest_rate: '', emi_amount: '', start_date: today(), end_date: '', country: 'IN', owner: 'Joint', linked_asset_id: '', notes: '' };

export function LiabilityForm({ initial, assets = [], onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, principal: Number(f.principal), outstanding: Number(f.outstanding), interest_rate: Number(f.interest_rate), emi_amount: Number(f.emi_amount), linked_asset_id: f.linked_asset_id || null });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Loan Name"><Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Home Loan – HDFC" /></Field>
      <Row2>
        <Field label="Type">
          <Select value={f.liability_type} onChange={e => set('liability_type', e.target.value)}>
            {['Mortgage', 'Auto', 'Personal', 'Student', 'CreditCard', 'Business', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Lender"><Input value={f.lender} onChange={e => set('lender', e.target.value)} placeholder="Bank name" /></Field>
      </Row2>
      <Row2>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
      </Row2>
      <Row2>
        <Field label="Principal Amount"><Input required type="number" value={f.principal} onChange={e => set('principal', e.target.value)} /></Field>
        <Field label="Outstanding Balance"><Input required type="number" value={f.outstanding} onChange={e => set('outstanding', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Interest Rate (% p.a.)"><Input required type="number" step="0.01" value={f.interest_rate} onChange={e => set('interest_rate', e.target.value)} /></Field>
        <Field label="EMI Amount"><Input required type="number" value={f.emi_amount} onChange={e => set('emi_amount', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Start Date"><Input type="date" value={f.start_date} onChange={e => set('start_date', e.target.value)} /></Field>
        <Field label="End Date"><Input type="date" value={f.end_date} onChange={e => set('end_date', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Owner"><Select value={f.owner} onChange={e => set('owner', e.target.value)}>{['Self', 'Partner', 'Joint'].map(o => <option key={o}>{o}</option>)}</Select></Field>
        <Field label="Linked Asset (optional)">
          <Select value={f.linked_asset_id || ''} onChange={e => set('linked_asset_id', e.target.value || '')}>
            <option value="">None</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
      </Row2>
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
