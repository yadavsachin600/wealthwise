import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';

const TX_TYPES = [
  'Interest Credit',
  'TDS Deducted',
  'Loan Repayment Received',
  'Cash Deposit',
  'Cash Withdrawal',
  'Transfer In',
  'Transfer Out',
  'Other',
];

const DEFAULT_DIRECTION = {
  'Interest Credit':         'credit',
  'TDS Deducted':            'debit',
  'Loan Repayment Received': 'credit',
  'Cash Deposit':            'credit',
  'Cash Withdrawal':         'debit',
  'Transfer In':             'credit',
  'Transfer Out':            'debit',
  'Other':                   'credit',
};

const today = () => new Date().toISOString().slice(0, 10);

const BLANK = {
  date: today(),
  type: 'Interest Credit',
  direction: 'credit',
  amount: '',
  currency: 'INR',
  notes: '',
  reference_number: '',
};

export function AccountTransactionForm({ initial, accountCurrency = 'INR', onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : { ...BLANK, currency: accountCurrency });
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleTypeChange = (type) => {
    setF(p => ({ ...p, type, direction: DEFAULT_DIRECTION[type] ?? 'credit' }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, amount: Number(f.amount) });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Row2>
        <Field label="Date">
          <Input required type="date" value={f.date} onChange={e => set('date', e.target.value)} />
        </Field>
        <Field label="Currency">
          <Select value={f.currency} onChange={e => set('currency', e.target.value)}>
            <option>INR</option>
            <option>USD</option>
          </Select>
        </Field>
      </Row2>
      <Field label="Type">
        <Select value={f.type} onChange={e => handleTypeChange(e.target.value)}>
          {TX_TYPES.map(t => <option key={t}>{t}</option>)}
        </Select>
      </Field>
      <Row2>
        <Field label="Amount">
          <Input required type="number" min="0" step="0.01" value={f.amount} onChange={e => set('amount', e.target.value)} placeholder="0" />
        </Field>
        <Field label="Direction">
          <Select value={f.direction} onChange={e => set('direction', e.target.value)}>
            <option value="credit">Credit (+)</option>
            <option value="debit">Debit (−)</option>
          </Select>
        </Field>
      </Row2>
      <Field label="Reference No." hint="Bank ref, UPI ID, cheque no. (optional)">
        <Input value={f.reference_number} onChange={e => set('reference_number', e.target.value)} placeholder="e.g. NEFT-7712" />
      </Field>
      <Field label="Notes">
        <Textarea value={f.notes} onChange={e => set('notes', e.target.value)} />
      </Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
