import { useState } from 'react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { INST_TYPES } from '../../utils/constants';

const BLANK = {
  name: '', institution_type: 'Bank', country: 'IN',
  website: '', customer_care_phone: '', customer_care_email: '',
  ifsc_code: '', swift_code: '', branch: '', rm_name: '', rm_phone: '', notes: '',
};

export function InstitutionForm({ initial, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(f);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Institution Name">
        <Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. HDFC Bank, Zerodha, EPFO" />
      </Field>
      <Row2>
        <Field label="Type">
          <Select value={f.institution_type} onChange={e => set('institution_type', e.target.value)}>
            {INST_TYPES.map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Country">
          <Select value={f.country} onChange={e => set('country', e.target.value)}>
            <option value="IN">🇮🇳 India</option>
            <option value="US">🇺🇸 US</option>
          </Select>
        </Field>
      </Row2>
      <Field label="Website">
        <Input type="url" value={f.website} onChange={e => set('website', e.target.value)} placeholder="https://..." />
      </Field>
      <Row2>
        <Field label="Customer Care Phone">
          <Input type="tel" value={f.customer_care_phone} onChange={e => set('customer_care_phone', e.target.value)} placeholder="e.g. 1800-266-4332" />
        </Field>
        <Field label="Support Email">
          <Input type="email" value={f.customer_care_email} onChange={e => set('customer_care_email', e.target.value)} placeholder="support@bank.com" />
        </Field>
      </Row2>
      <Row2>
        <Field label="IFSC Code" hint="For Indian banks">
          <Input value={f.ifsc_code} onChange={e => set('ifsc_code', e.target.value.toUpperCase())} placeholder="e.g. HDFC0000001" maxLength={11} />
        </Field>
        <Field label="SWIFT / BIC Code">
          <Input value={f.swift_code} onChange={e => set('swift_code', e.target.value.toUpperCase())} placeholder="e.g. HDFCINBB" />
        </Field>
      </Row2>
      <Field label="Branch">
        <Input value={f.branch} onChange={e => set('branch', e.target.value)} placeholder="Main branch name or area" />
      </Field>
      <Row2>
        <Field label="Relationship Manager">
          <Input value={f.rm_name} onChange={e => set('rm_name', e.target.value)} placeholder="Name" />
        </Field>
        <Field label="RM Phone">
          <Input type="tel" value={f.rm_phone} onChange={e => set('rm_phone', e.target.value)} placeholder="Phone number" />
        </Field>
      </Row2>
      <Field label="Notes">
        <Textarea value={f.notes} onChange={e => set('notes', e.target.value)} />
      </Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
