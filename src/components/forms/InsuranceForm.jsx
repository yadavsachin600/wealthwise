import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';

const today = () => new Date().toISOString().slice(0, 10);
const BLANK = { policy_name: '', insurer: '', policy_number: '', insurance_type: 'Life', currency: 'INR', cover_amount: '', premium_amount: '', frequency: 'Annual', premium_due_date: today(), policy_start_date: today(), policy_end_date: '', maturity_date: '', policy_term: '', paying_term: '', country: 'IN', status: 'Active', linked_asset_id: '', insured_members: '', nominee_name: '', agent_name: '', notes: '' };

export function InsuranceForm({ initial, assets = [], onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...f, cover_amount: Number(f.cover_amount), premium_amount: Number(f.premium_amount), linked_asset_id: f.linked_asset_id || null });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Policy Name"><Input required value={f.policy_name} onChange={e => set('policy_name', e.target.value)} placeholder="e.g. LIC Term Life" /></Field>
      <Row2>
        <Field label="Insurer"><Input required value={f.insurer} onChange={e => set('insurer', e.target.value)} placeholder="Company name" /></Field>
        <Field label="Policy Number"><Input value={f.policy_number} onChange={e => set('policy_number', e.target.value)} placeholder="e.g. 123456789" /></Field>
      </Row2>
      <Row2>
        <Field label="Type">
          <Select value={f.insurance_type} onChange={e => set('insurance_type', e.target.value)}>
            {['Life', 'Health', 'Vehicle', 'Property', 'Term', 'ULIP', 'Travel', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={f.status} onChange={e => set('status', e.target.value)}>
            {['Active', 'Due Soon', 'Lapsed', 'Expired'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
      </Row2>
      <Row2>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
      </Row2>
      <Row2>
        <Field label="Cover Amount"><Input required type="number" value={f.cover_amount} onChange={e => set('cover_amount', e.target.value)} /></Field>
        <Field label="Premium Amount"><Input required type="number" value={f.premium_amount} onChange={e => set('premium_amount', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Frequency"><Select value={f.frequency} onChange={e => set('frequency', e.target.value)}><option>Annual</option><option>Monthly</option></Select></Field>
        <Field label="Premium Due Date"><Input type="date" value={f.premium_due_date} onChange={e => set('premium_due_date', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Policy Start Date"><Input type="date" value={f.policy_start_date} onChange={e => set('policy_start_date', e.target.value)} /></Field>
        <Field label="Maturity Date"><Input type="date" value={f.maturity_date} onChange={e => set('maturity_date', e.target.value)} /></Field>
      </Row2>
      <Row2>
        <Field label="Policy Term" hint="e.g. 20 years"><Input value={f.policy_term} onChange={e => set('policy_term', e.target.value)} placeholder="e.g. 20 years" /></Field>
        <Field label="Premium Paying Term" hint="e.g. 10 years"><Input value={f.paying_term} onChange={e => set('paying_term', e.target.value)} placeholder="e.g. 10 years" /></Field>
      </Row2>
      <Row2>
        <Field label="Nominee Name"><Input value={f.nominee_name} onChange={e => set('nominee_name', e.target.value)} placeholder="e.g. Sneha Yadav" /></Field>
        <Field label="Agent Name"><Input value={f.agent_name} onChange={e => set('agent_name', e.target.value)} placeholder="Agent / advisor name" /></Field>
      </Row2>
      <Field label="Insured Members"><Input value={f.insured_members} onChange={e => set('insured_members', e.target.value)} placeholder="e.g. Rahul, Sneha" /></Field>
      <Field label="Linked Asset (optional)">
        <Select value={f.linked_asset_id || ''} onChange={e => set('linked_asset_id', e.target.value || '')}>
          <option value="">None</option>
          {assets.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
      </Field>
      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
