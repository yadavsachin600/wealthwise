import { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { Field, Input, Select, Textarea, Row2, FormActions } from './Field';
import { FONT, C, INST_TYPES } from '../../utils/constants';

const today = () => new Date().toISOString().slice(0, 10);
const UNIT_BASED  = ['Mutual Fund', 'ETF', 'Equity'];
const DATE_BOUND  = ['Fixed Deposit', 'Pension', 'Bonds', 'Fixed Income', 'Other'];

const BLANK = {
  name: '', investment_type: 'Mutual Fund', institution_id: '', currency: 'INR', current_value: '',
  current_units: '', expected_return: '', country: 'IN', owner: 'Self',
  identifier: '', sip_amount: '', start_date: today(), end_date: '', notes: '',
};

export function InvestmentForm({ initial, initialAllocations = [], goals = [], institutions = [], addInstitution, onSave, onDelete, onClose }) {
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

  const linkedIds  = allocs.map(a => a.goalId);
  const totalAlloc = allocs.reduce((s, a) => s + (Number(a.pct) || 0), 0);
  const allocErr   = totalAlloc > 100 ? `Total allocation is ${totalAlloc}% — must not exceed 100%` : null;

  const toggleGoal = (id) => {
    setAllocs(prev => {
      const exists = prev.find(a => a.goalId === id);
      if (exists) return prev.filter(a => a.goalId !== id);
      return [...prev, { goalId: id, pct: 100 }];
    });
  };

  const setPct = (id, val) => setAllocs(prev => prev.map(a => a.goalId === id ? { ...a, pct: Number(val) } : a));

  const isUnitBased  = UNIT_BASED.includes(f.investment_type);
  const isDateBound  = DATE_BOUND.includes(f.investment_type);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (allocErr) return;
    onSave(
      {
        ...f,
        current_value:   Number(f.current_value),
        current_units:   isUnitBased && f.current_units ? Number(f.current_units) : null,
        sip_amount:      Number(f.sip_amount) || 0,
        track_as_expense: !!(f.track_as_expense && Number(f.sip_amount) > 0),
        expected_return:  f.expected_return !== '' ? Number(f.expected_return) : null,
      },
      allocs
    );
  };

  return (
    <form onSubmit={handleSubmit}>
      <Field label="Investment Name"><Input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Mirae Asset Flexi Cap" /></Field>
      <Row2>
        <Field label="Type">
          <Select value={f.investment_type} onChange={e => set('investment_type', e.target.value)}>
            {['Mutual Fund', 'ETF', 'Equity', 'Fixed Income', 'Fixed Deposit', 'Pension', 'Bonds', 'REIT', 'Other'].map(t => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Institution / Custodian">
          {addingInst ? (
            <div style={{ border: `1px solid ${C.border}`, borderRadius: 8, padding: 10, background: C.surfaceAlt }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 8 }}>
                <Input autoFocus value={newInstName} onChange={e => setNewInstName(e.target.value)} placeholder="Institution name" />
                <Select value={newInstType} onChange={e => setNewInstType(e.target.value)}>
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
        <Field label="Owner"><Select value={f.owner} onChange={e => set('owner', e.target.value)}>{['Self', 'Partner', 'Joint'].map(o => <option key={o}>{o}</option>)}</Select></Field>
        <Field label="Currency"><Select value={f.currency} onChange={e => set('currency', e.target.value)}><option>INR</option><option>USD</option></Select></Field>
      </Row2>
      <Row2>
        <Field label="Country"><Select value={f.country} onChange={e => set('country', e.target.value)}><option value="IN">🇮🇳 India</option><option value="US">🇺🇸 US</option></Select></Field>
        <Field label="Current Value"><Input required type="number" step="any" value={f.current_value} onChange={e => set('current_value', e.target.value)} /></Field>
      </Row2>
      {isUnitBased && (
        <Field label="Current Units" hint="Auto-updated when you add transactions">
          <Input type="number" step="any" min={0} value={f.current_units ?? ''} onChange={e => set('current_units', e.target.value)} placeholder="0" />
        </Field>
      )}
      <Row2>
        <Field label="Identifier (ISIN / Ticker)" hint="e.g. INF204K01I28 or VOO"><Input value={f.identifier} onChange={e => set('identifier', e.target.value)} /></Field>
        <Field label="Monthly SIP / Contribution"><Input type="number" step="any" value={f.sip_amount} onChange={e => set('sip_amount', e.target.value)} placeholder="0" /></Field>
      </Row2>
      {Number(f.sip_amount) > 0 && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 8, background: C.surfaceAlt, border: `1px solid ${C.border}`, marginBottom: 2 }}>
          <input type="checkbox" id="track_as_expense" checked={!!f.track_as_expense} onChange={e => set('track_as_expense', e.target.checked)}
            style={{ marginTop: 2, accentColor: C.primary, width: 15, height: 15, cursor: 'pointer', flexShrink: 0 }} />
          <label htmlFor="track_as_expense" style={{ fontFamily: FONT, fontSize: 13, color: C.text, cursor: 'pointer', lineHeight: 1.4 }}>
            Deducts from monthly income
            <span style={{ display: 'block', fontSize: 11, color: C.textSoft, marginTop: 2 }}>
              Turn on for SIPs paid from in-hand salary. Leave off for pre-salary deductions (401K, EPF, PPF, pension).
            </span>
          </label>
        </div>
      )}
      <Row2>
        <Field label="Start Date"><Input type="date" value={f.start_date} onChange={e => set('start_date', e.target.value)} /></Field>
        {isDateBound
          ? <Field label="End / Maturity Date"><Input type="date" value={f.end_date} onChange={e => set('end_date', e.target.value)} /></Field>
          : <Field label="Expected Annual Return (%)" hint="Used in goal projections">
              <Input type="number" step="any" min={0} max={50} value={f.expected_return} onChange={e => set('expected_return', e.target.value)} placeholder="e.g. 12" />
            </Field>
        }
      </Row2>
      {isDateBound && (
        <Field label="Expected Annual Return (%)" hint="Used in goal projections">
          <Input type="number" step="any" min={0} max={50} value={f.expected_return} onChange={e => set('expected_return', e.target.value)} placeholder="e.g. 12" />
        </Field>
      )}

      <Field label="Goal Allocations" hint="Link this investment to goals. Allocate what % counts towards each goal.">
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
                <div key={a.goalId} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 32px', gap: 8, alignItems: 'center', padding: '9px 12px', background: i % 2 === 1 ? C.surfaceAlt : C.surface, borderBottom: i < allocs.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                  <span style={{ fontFamily: FONT, fontSize: 13, color: C.text }}>{g.icon} {g.name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input type="number" min={1} max={100} value={a.pct} onChange={e => setPct(a.goalId, e.target.value)}
                      style={{ fontFamily: FONT, fontSize: 13, border: `1px solid ${C.border}`, borderRadius: 6, padding: '4px 8px', width: '100%', outline: 'none' }} />
                    <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>%</span>
                  </div>
                  <button type="button" onClick={() => toggleGoal(a.goalId)} style={{ background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, width: 28, height: 28, cursor: 'pointer', color: C.danger, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={14} /></button>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: totalAlloc > 100 ? C.dangerLight : totalAlloc === 100 ? C.accentLight : C.surfaceAlt }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid }}>Total allocated</span>
              <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: totalAlloc > 100 ? C.danger : totalAlloc === 100 ? C.accent : C.warn }}>{totalAlloc}%</span>
            </div>
          </div>
        )}
        {allocErr && <div style={{ fontFamily: FONT, fontSize: 12, color: C.danger, marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}><AlertTriangle size={12} /> {allocErr}</div>}
      </Field>

      <Field label="Notes"><Textarea value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
      <FormActions onCancel={onClose} onDelete={initial ? onDelete : null} />
    </form>
  );
}
