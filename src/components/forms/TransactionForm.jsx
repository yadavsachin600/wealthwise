import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';

const today = () => new Date().toISOString().slice(0, 10);

const UNIT_BASED_TYPES = ['Mutual Fund', 'ETF', 'Equity'];
const TYPES_WITH_UNITS = ['Buy', 'Sell', 'Bonus'];

function typeOptions(investmentType) {
  if (UNIT_BASED_TYPES.includes(investmentType)) {
    return ['Buy', 'Sell', 'Dividend', 'Bonus'];
  }
  return ['Contribution', 'Withdrawal', 'InterestCredit'];
}

export function TransactionForm({ investmentType, currency, onSave, onClose }) {
  const options = typeOptions(investmentType);
  const [f, setF] = useState({
    date:           today(),
    type:           options[0],
    amount:         '',
    units:          '',
    notes:          '',
  });
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const isUnitBased  = UNIT_BASED_TYPES.includes(investmentType);
  const showUnits    = isUnitBased && TYPES_WITH_UNITS.includes(f.type);
  const pricePerUnit = showUnits && f.amount && f.units
    ? (Number(f.amount) / Number(f.units)).toFixed(4)
    : '';

  const handleSubmit = (e) => {
    e.preventDefault();
    const amt = Number(f.amount);
    if (!amt || amt <= 0) return;
    onSave({
      date:          f.date,
      type:          f.type,
      amount:        amt,
      units:         showUnits && f.units ? Number(f.units) : null,
      price_per_unit: pricePerUnit ? Number(pricePerUnit) : null,
      notes:         f.notes,
    });
  };

  const sym = currency === 'USD' ? '$' : '₹';

  return (
    <form onSubmit={handleSubmit}>
      <Row2>
        <Field label="Date"><Input required type="date" value={f.date} onChange={e => set('date', e.target.value)} /></Field>
        <Field label="Type">
          <Select value={f.type} onChange={e => set('type', e.target.value)}>
            {options.map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
      </Row2>

      <Field label={`Amount (${sym})`}>
        <Input required type="number" step="any" min="0.01" value={f.amount}
          onChange={e => set('amount', e.target.value)} placeholder="0" />
      </Field>

      {showUnits && (
        <Row2>
          <Field label="Units" hint="Number of units / shares">
            <Input type="number" step="any" min="0" value={f.units}
              onChange={e => set('units', e.target.value)} placeholder="0" />
          </Field>
          <Field label="Price per Unit" hint="Auto-computed from Amount ÷ Units">
            <Input type="number" value={pricePerUnit} readOnly
              style={{ background: 'var(--surface-alt, #F8FAFC)', cursor: 'default' }}
              placeholder="—" />
          </Field>
        </Row2>
      )}

      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional" /></Field>
      <FormActions onCancel={onClose} />
    </form>
  );
}
