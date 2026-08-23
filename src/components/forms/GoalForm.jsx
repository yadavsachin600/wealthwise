import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { FONT, C } from '../../utils/constants';

const today = () => new Date().toISOString().slice(0, 10);
const ICONS = ['🏖️', '🛡️', '🎓', '🏡', '✈️', '🎯', '💼', '🚗', '💍', '👶', '🌍', '📈'];
const COLORS = [C.primary, '#0EA472', '#4F46E5', '#D97706', '#DB2777', '#7C3AED', '#DC2626'];
const BLANK = { name: '', goal_type: 'Retirement', icon: '🎯', target_currency: 'INR', target_amount: '', target_year: new Date().getFullYear() + 10, start_date: today(), color: C.primary, priority: 5, is_achieved: false, notes: '' };

export function GoalForm({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, target_amount: Number(f.target_amount), target_year: Number(f.target_year), priority: Number(f.priority) });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Goal Name"><Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Retirement" /></Field>
      <Row2>
        <Field label="Type">
          <Select value={f.goal_type} onChange={e => set('goal_type', e.target.value)}>
            {['Retirement', 'Education', 'HomePurchase', 'EmergencyFund', 'Travel', 'Wedding', 'Business', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Icon">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            {ICONS.map(ic => (
              <button type="button" key={ic} onClick={() => set('icon', ic)} style={{ fontSize: 18, padding: '4px 6px', borderRadius: 6, border: `1.5px solid ${f.icon === ic ? C.primary : C.border}`, background: f.icon === ic ? C.primaryLight : 'transparent', cursor: 'pointer' }}>{ic}</button>
            ))}
          </div>
        </Field>
      </Row2>
      <Row2>
        <Field label="Target Amount"><Input required type="number" value={f.target_amount} onChange={e => set('target_amount', e.target.value)} /></Field>
        <Field label="Currency"><Select value={f.target_currency} onChange={e => set('target_currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
      </Row2>
      <Field label="Target Year"><Input required type="number" min={2025} max={2070} value={f.target_year} onChange={e => set('target_year', e.target.value)} /></Field>
      <Field label="Goal Start Date" hint="When you started working towards this goal">
        <Input type="date" value={f.start_date || ''} onChange={e => set('start_date', e.target.value)} />
      </Field>
      <Field label="Color">
        <div style={{ display: 'flex', gap: 8 }}>
          {COLORS.map(col => (
            <button type="button" key={col} onClick={() => set('color', col)} style={{ width: 28, height: 28, borderRadius: 99, background: col, border: f.color === col ? '3px solid #0F172A' : '2px solid transparent', cursor: 'pointer' }} />
          ))}
        </div>
      </Field>
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
