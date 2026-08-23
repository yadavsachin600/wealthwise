import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { toMonthly } from '../../utils/currency';

const BLANK = { label: '', category: 'Fixed', currency: 'INR', budgeted_amount: '', actual_amount: '', frequency: 'Monthly', notes: '' };

export function ExpenseForm({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const monthlyEq = f.budgeted_amount ? toMonthly(Number(f.budgeted_amount), f.frequency) : null;
  const showHint  = f.frequency !== 'Monthly' && monthlyEq;

  const periodLabel = { Monthly: 'Month', Quarterly: 'Quarter', 'Half-Yearly': '6 Months', Annual: 'Year' }[f.frequency] ?? f.frequency;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, budgeted_amount: Number(f.budgeted_amount), actual_amount: Number(f.actual_amount) || 0 });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Label"><Input required value={f.label} onChange={e => set('label', e.target.value)} placeholder="e.g. Insurance Premium, Car Registration" /></Field>
      <Row2>
        <Field label="Category">
          <Select value={f.category} onChange={e => set('category', e.target.value)}>
            {['Fixed', 'Variable', 'Discretionary', 'Debt'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Frequency">
          <Select value={f.frequency} onChange={e => set('frequency', e.target.value)}>
            {['Monthly', 'Quarterly', 'Half-Yearly', 'Annual'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
      </Row2>
      <Row2>
        <Field
          label={`Amount per ${periodLabel}`}
          hint={showHint ? `≈ ₹${Math.round(monthlyEq).toLocaleString('en-IN')} / month` : undefined}
        >
          <Input required type="number" value={f.budgeted_amount} onChange={e => set('budgeted_amount', e.target.value)} />
        </Field>
        <Field label="Actual (last period)"><Input type="number" value={f.actual_amount} onChange={e => set('actual_amount', e.target.value)} /></Field>
      </Row2>
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
