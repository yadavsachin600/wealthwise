import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';

const BLANK = { label: '', income_type: 'Salary', owner: 'Self', currency: 'INR', amount: '', frequency: 'Monthly', country: 'IN', notes: '' };

export function IncomeForm({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, amount: Number(f.amount) });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Label"><Input required value={f.label} onChange={e => set('label', e.target.value)} placeholder="e.g. Salary – Rahul" /></Field>
      <Row2>
        <Field label="Type">
          <Select value={f.income_type} onChange={e => set('income_type', e.target.value)}>
            {['Salary', 'Rental', 'Freelance', 'Dividend', 'Pension', 'Business', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Owner"><Select value={f.owner} onChange={e => set('owner', e.target.value)}>{['Self', 'Partner', 'Joint'].map(o => <option key={o}>{o}</option>)}</Select></Field>
      </Row2>
      <Row2>
        <Field label="Amount"><Input required type="number" value={f.amount} onChange={e => set('amount', e.target.value)} /></Field>
        <Field label="Frequency">
          <Select value={f.frequency} onChange={e => set('frequency', e.target.value)}>
            {['Monthly', 'Quarterly', 'Annual'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
      </Row2>
      <Row2>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
      </Row2>
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
