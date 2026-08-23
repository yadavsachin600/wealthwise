import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { Toggle } from '../ui/Toggle';

const today = () => new Date().toISOString().slice(0, 10);
const BLANK = { name: '', asset_type: 'Real Estate', currency: 'INR', current_value: '', purchase_value: '', purchase_date: today(), country: 'IN', owner: 'Joint', include_in_net_worth: true, notes: '' };

export function AssetForm({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, current_value: Number(f.current_value), purchase_value: Number(f.purchase_value) });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Asset Name"><Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Primary Home – Mumbai" /></Field>
      <Row2>
        <Field label="Type">
          <Select value={f.asset_type} onChange={e => set('asset_type', e.target.value)}>
            {['Real Estate', 'Vehicle', 'Gold', 'Jewellery', 'Art', 'Business', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Owner">
          <Select value={f.owner} onChange={e => set('owner', e.target.value)}>
            {['Self', 'Partner', 'Joint'].map(o => <option key={o}>{o}</option>)}
          </Select>
        </Field>
      </Row2>
      <Row2>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
      </Row2>
      <Row2>
        <Field label="Current Value"><Input required type="number" value={f.current_value} onChange={e => set('current_value', e.target.value)} placeholder="0" /></Field>
        <Field label="Purchase Value"><Input type="number" value={f.purchase_value} onChange={e => set('purchase_value', e.target.value)} placeholder="0" /></Field>
      </Row2>
      <Field label="Purchase Date"><Input type="date" value={f.purchase_date} onChange={e => set('purchase_date', e.target.value)} /></Field>
      <Toggle
        label="Include in Net Worth"
        hint="Turn off to exclude this asset from net worth totals (e.g. a home you don't count as liquid wealth)"
        checked={f.include_in_net_worth !== false}
        onChange={v => set('include_in_net_worth', v)}
      />
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Address, registration, description…" /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
