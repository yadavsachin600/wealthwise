import { useState } from 'react';
import { X } from 'lucide-react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { FONT, C, INST_TYPES } from '../../utils/constants';

const BLANK = { name: '', institution_id: '', account_type: 'Savings', currency: 'INR', balance: '', interest_rate: '', country: 'IN', owner: 'Self', account_number: '', opening_date: '', nominee_name: '', registered_address: '', notes: '' };

export function AccountForm({ initial, initialAllocations = [], goals = [], institutions = [], addInstitution, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial ? { ...BLANK, ...initial } : BLANK);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const [addingInst, setAddingInst]   = useState(false);
  const [newInstName, setNewInstName] = useState('');
  const [newInstType, setNewInstType] = useState('Bank');

  const handleQuickAddInst = async () => {
    if (!newInstName.trim() || !addInstitution) return;
    const id = await addInstitution({
      name: newInstName.trim(), institution_type: newInstType, country: f.country || 'IN',
      website: '', customer_care_phone: '', customer_care_email: '',
      ifsc_code: '', swift_code: '', branch: '', rm_name: '', rm_phone: '', notes: '',
    });
    set('institution_id', id);
    setAddingInst(false);
    setNewInstName('');
    setNewInstType('Bank');
  };

  const [allocs, setAllocs] = useState(initialAllocations.map(a => ({ ...a })));

  const linkedIds = allocs.map(a => a.goalId);
  const balance   = Number(f.balance) || 0;
  const allocatedTotal = allocs.reduce((s, a) => s + (a.allocType === 'percent' ? balance * ((Number(a.value) || 0) / 100) : (Number(a.value) || 0)), 0);
  const unallocated = balance - allocatedTotal;
  const overAllocated = unallocated < 0;

  const toggleGoal = (id) => {
    setAllocs(prev => {
      const exists = prev.find(a => a.goalId === id);
      if (exists) return prev.filter(a => a.goalId !== id);
      return [...prev, { goalId: id, allocType: 'percent', value: 100 }];
    });
  };

  const setAllocField = (id, key, val) => setAllocs(prev => prev.map(a => a.goalId === id ? { ...a, [key]: val } : a));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(
      { ...f, balance: Number(f.balance), interest_rate: Number(f.interest_rate) || 0 },
      allocs.map(a => ({ goalId: a.goalId, allocType: a.allocType, value: Number(a.value) || 0 })),
    );
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Account Name"><Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. HDFC Savings, Petty Cash" /></Field>
      <Row2>
        <Field label="Account Type">
          <Select value={f.account_type} onChange={e => set('account_type', e.target.value)}>
            {['Savings', 'Current', 'Checking', 'NRE', 'NRO', 'Cash', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Institution">
          {addingInst ? (
            <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 10, background: C.surfaceAlt }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 8 }}>
                <Input autoFocus value={newInstName} onChange={e => setNewInstName(e.target.value)} placeholder="Institution name" />
                <Select value={newInstType} onChange={e => setNewInstType(e.target.value)} style={{ width: 'auto' }}>
                  {INST_TYPES.map(t => <option key={t}>{t}</option>)}
                </Select>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={handleQuickAddInst} disabled={!newInstName.trim()} style={{ fontFamily: FONT, flex: 1, fontSize: 13, padding: '5px 0', borderRadius: 7, border: 'none', background: C.primary, color: '#fff', cursor: 'pointer', opacity: newInstName.trim() ? 1 : 0.5 }}>Save</button>
                <button type="button" onClick={() => { setAddingInst(false); setNewInstName(''); }} style={{ fontFamily: FONT, fontSize: 13, padding: '5px 10px', borderRadius: 7, border: `1px solid ${C.border}`, background: 'transparent', color: C.textMid, cursor: 'pointer' }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <div style={{ flex: 1 }}>
                <Select value={f.institution_id || ''} onChange={e => set('institution_id', e.target.value)}>
                  <option value="">— None —</option>
                  {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </Select>
              </div>
              <button type="button" onClick={() => setAddingInst(true)} title="Add new institution" style={{ fontFamily: FONT, fontSize: 16, lineHeight: 1, padding: '0 11px', border: `1px solid ${C.border}`, borderRadius: 8, background: 'transparent', color: C.primary, cursor: 'pointer', flexShrink: 0 }}>+</button>
            </div>
          )}
        </Field>
      </Row2>
      <Row2>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
      </Row2>
      <Row2>
        <Field label="Current Balance"><Input required type="number" value={f.balance} onChange={e => set('balance', e.target.value)} placeholder="0" /></Field>
        <Field label="Interest Rate (% p.a.)" hint="e.g. 3.5 for savings, 0 for cash">
          <Input type="number" step="any" min={0} max={20} value={f.interest_rate} onChange={e => set('interest_rate', e.target.value)} placeholder="0" />
        </Field>
      </Row2>
      <Row2>
        <Field label="Owner"><Select value={f.owner} onChange={e => set('owner', e.target.value)}>{['Self', 'Partner', 'Joint'].map(o => <option key={o}>{o}</option>)}</Select></Field>
        <Field label="Account Number (last 4)" hint="Optional — for identification only"><Input value={f.account_number} onChange={e => set('account_number', e.target.value)} placeholder="e.g. 4521" maxLength={4} /></Field>
      </Row2>
      <Row2>
        <Field label="Account Opening Date"><Input type="date" value={f.opening_date} onChange={e => set('opening_date', e.target.value)} /></Field>
        <Field label="Nominee Name"><Input value={f.nominee_name} onChange={e => set('nominee_name', e.target.value)} placeholder="e.g. Sneha Yadav" /></Field>
      </Row2>
      <Field label="Registered Address"><Textarea value={f.registered_address} onChange={e => set('registered_address', e.target.value)} placeholder="Branch address or correspondence address" /></Field>

      <Field label="Goal Allocations" hint="Earmark part of this balance toward goals — the rest counts as unallocated cash.">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          {goals.map(g => {
            const on = linkedIds.includes(g.id);
            return (
              <button type="button" key={g.id} onClick={() => toggleGoal(g.id)} style={{ fontFamily: FONT, fontSize: 12, padding: '4px 12px', borderRadius: 20, border: `1.5px solid ${on ? g.color : C.border}`, background: on ? g.color + '18' : 'transparent', color: on ? g.color : C.textMid, cursor: 'pointer', fontWeight: on ? 600 : 400 }}>
                {g.icon} {g.name}
              </button>
            );
          })}
        </div>
        {allocs.length > 0 && (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden' }}>
            {allocs.map((a, i) => {
              const g = goals.find(x => x.id === a.goalId);
              if (!g) return null;
              return (
                <div key={a.goalId} style={{ display: 'grid', gridTemplateColumns: '1fr 46px 84px 32px', gap: 6, alignItems: 'center', padding: '9px 12px', background: i % 2 === 1 ? C.surfaceAlt : C.surface, borderBottom: i < allocs.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                  <span style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{g.icon} {g.name}</span>
                  <div style={{ display: 'flex', gap: 2, background: C.surfaceAlt, borderRadius: 6, padding: 2 }}>
                    {[['percent', '%'], ['fixed', f.currency === 'USD' ? '$' : '₹']].map(([type, sym]) => (
                      <button
                        type="button" key={type}
                        onClick={() => setAllocField(a.goalId, 'allocType', type)}
                        style={{
                          fontFamily: FONT, fontSize: 12, padding: '3px 6px', borderRadius: 5, border: 'none', cursor: 'pointer',
                          background: a.allocType === type ? C.surface : 'transparent',
                          color: a.allocType === type ? C.primary : C.textSoft, fontWeight: a.allocType === type ? 600 : 400,
                        }}
                      >{sym}</button>
                    ))}
                  </div>
                  <input type="number" min={0} value={a.value} onChange={e => setAllocField(a.goalId, 'value', e.target.value)}
                    style={{ fontFamily: FONT, fontSize: 13, border: `1px solid ${C.border}`, borderRadius: 6, padding: '4px 8px', width: '100%', outline: 'none' }} />
                  <button type="button" onClick={() => toggleGoal(a.goalId)} style={{ background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, width: 28, height: 28, cursor: 'pointer', color: C.danger, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={14} /></button>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: overAllocated ? C.dangerLight : C.surfaceAlt }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid }}>Unallocated balance</span>
              <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: overAllocated ? C.danger : C.accent }}>
                {f.currency === 'USD' ? '$' : '₹'}{unallocated.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}
        {overAllocated && <div style={{ fontFamily: FONT, fontSize: 12, color: C.danger, marginTop: 6 }}>Allocations exceed the account balance by {f.currency === 'USD' ? '$' : '₹'}{Math.abs(unallocated).toLocaleString('en-IN')}</div>}
      </Field>

      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="e.g. Primary salary account…" /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
