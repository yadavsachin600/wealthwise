import { useState, useEffect } from 'react';
import { CheckCircle2, ArrowRight, GripVertical, Palmtree, Shield, GraduationCap, Home, Plane, Target, Landmark, Heart, Car, Briefcase } from 'lucide-react';

const GOAL_TYPE_ICONS = {
  Retirement:    Palmtree,
  EmergencyFund: Shield,
  Education:     GraduationCap,
  HomePurchase:  Home,
  Travel:        Plane,
  Health:        Heart,
  Vehicle:       Car,
  Business:      Briefcase,
  Debt:          Landmark,
};
function GoalIcon({ goal_type, size = 20, color }) {
  const Icon = GOAL_TYPE_ICONS[goal_type] || Target;
  return <Icon size={size} color={color} />;
}
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useGoals } from '../hooks/useGoals';
import { useInvestments } from '../hooks/useInvestments';
import { useAccounts } from '../hooks/useAccounts';
import { toINR, fmtFull, fmtShort } from '../utils/currency';
import { computeGoals } from '../utils/finance';
import { SectionHeader } from '../components/shared/SectionHeader';
import { DetailRow } from '../components/shared/DetailRow';
import { Card } from '../components/ui/Card';
import { Tag } from '../components/ui/Tag';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Modal } from '../components/ui/Modal';
import { Drawer } from '../components/ui/Drawer';
import { Confirm } from '../components/ui/Confirm';
import { Button } from '../components/ui/Button';
import { GoalForm } from '../components/forms/GoalForm';
import { C, FONT } from '../utils/constants';

const TYPE_ORDER  = ['Retirement', 'Education', 'HomePurchase', 'EmergencyFund', 'Travel', 'Wedding', 'Business', 'Other'];
const TYPE_LABELS = { Retirement: 'Retirement', Education: 'Education', HomePurchase: 'Home', EmergencyFund: 'Emergency Fund', Travel: 'Travel', Wedding: 'Wedding', Business: 'Business', Other: 'Other' };

export default function Goals() {
  const { walletId, displayCurrency: cur, exchangeRate: rate, currentYear } = useApp();
  const toast    = useToastCtx();
  const navigate = useNavigate();
  const location = useLocation();
  const { goals: rawGoals, goalLinks, accountGoalLinks, addGoal, updateGoal, deleteGoal } = useGoals(walletId);
  const { investments } = useInvestments(walletId);
  const { accounts } = useAccounts(walletId);

  const [modal,     setModal]     = useState(null);
  const [drawerId,  setDrawerId]  = useState(null);
  const [confirm,   setConfirm]   = useState(false);
  const [sortMode,  setSortMode]  = useState('custom'); // 'custom' | 'year' | 'amount'
  const [dragId,    setDragId]    = useState(null);

  const goals = computeGoals(rawGoals, goalLinks, investments, currentYear, rate, accounts, accountGoalLinks);
  const drawer = drawerId ? goals.find(g => g.id === drawerId) || null : null;

  const sortGroup = (list) => {
    const arr = [...list];
    if (sortMode === 'year') arr.sort((a, b) => a.target_year - b.target_year);
    else if (sortMode === 'amount') arr.sort((a, b) => b.target_amount_inr - a.target_amount_inr);
    else arr.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
    return arr;
  };

  const groupedGoals = TYPE_ORDER
    .map(type => ({ type, items: sortGroup(goals.filter(g => g.goal_type === type)) }))
    .filter(grp => grp.items.length > 0);

  const handleDrop = async (type, targetId) => {
    const sourceId = dragId;
    setDragId(null);
    if (sortMode !== 'custom' || !sourceId || sourceId === targetId) return;

    const currentGroups = TYPE_ORDER
      .map(t => ({ type: t, items: sortGroup(goals.filter(g => g.goal_type === t)) }));
    const group = currentGroups.find(g => g.type === type);
    const fromIdx = group.items.findIndex(g => g.id === sourceId);
    const toIdx   = group.items.findIndex(g => g.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...group.items];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    group.items = reordered;

    const flat = currentGroups.flatMap(g => g.items);
    await Promise.all(
      flat.map((g, idx) => (g.priority === idx + 1 ? null : updateGoal(g.id, { priority: idx + 1 })))
        .filter(Boolean)
    );
  };

  // Open drawer if navigated here with a highlight
  useEffect(() => {
    const id = location.state?.highlightId;
    if (id) {
      const g = goals.find(x => x.id === id);
      if (g) { setDrawerId(g.id); navigate('/goals', { replace: true, state: {} }); }
    }
  }, [location.state?.highlightId, goals.length]);

  const fmts = (inr) => fmtShort(inr, cur, rate);
  const fmt  = (inr) => fmtFull(inr, cur, rate);

  const handleSave = async (f) => {
    if (modal.mode === 'add') { await addGoal(f); toast.push('Goal added'); }
    else { await updateGoal(f.id, f); toast.push('Goal updated'); }
    setModal(null);
  };

  const handleDelete = async () => {
    await deleteGoal(modal.item.id);
    toast.push('Goal removed', 'warn');
    setModal(null); setConfirm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="Goals & Milestones" sub="Track life goals with linked investments" btnLabel="+ Add Goal" onBtn={() => setModal({ mode: 'add' })} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginRight: 2 }}>Sort by:</span>
        {[
          { key: 'custom', label: 'Custom Order' },
          { key: 'year',   label: 'Target Year'  },
          { key: 'amount', label: 'Amount'       },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setSortMode(key)}
            style={{
              fontFamily: FONT, fontSize: 12, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
              border: sortMode === key ? `1.5px solid ${C.primary}` : `1px solid ${C.border}`,
              background: sortMode === key ? C.primaryLight : C.surface,
              color: sortMode === key ? C.primary : C.textMid,
              fontWeight: sortMode === key ? 500 : 400,
            }}
          >
            {label}
          </button>
        ))}
        {sortMode === 'custom' && (
          <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginLeft: 6 }}>Drag tiles within a category to reorder</span>
        )}
      </div>

      {groupedGoals.map(({ type, items }) => (
        <div key={type}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 10px' }}>
            <span style={{ fontFamily: FONT, fontSize: 13, fontWeight: 600, color: C.textMid }}>{TYPE_LABELS[type] || type}</span>
            <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>({items.length})</span>
            <div style={{ flex: 1, height: 1, background: C.border }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 12, marginBottom: 20 }}>
            {items.map(g => {
              const pct     = Math.min((g.currentINR / g.target_amount_inr) * 100, 100);
              const yLeft   = g.target_year - currentYear;
              const draggableEnabled = sortMode === 'custom';
              return (
                <Card
                  key={g.id}
                  onClick={() => setDrawerId(g.id)}
                  draggable={draggableEnabled}
                  onDragStart={() => setDragId(g.id)}
                  onDragOver={e => { if (draggableEnabled) e.preventDefault(); }}
                  onDrop={e => { e.preventDefault(); handleDrop(type, g.id); }}
                  onDragEnd={() => setDragId(null)}
                  style={{ opacity: dragId === g.id ? 0.5 : 1 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      {draggableEnabled && <GripVertical size={16} color={C.textSoft} style={{ marginTop: 3, cursor: 'grab', flexShrink: 0 }} />}
                      <div>
                        <div style={{ marginBottom: 5 }}><GoalIcon goal_type={g.goal_type} size={22} color={g.color} /></div>
                        <div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 600, color: C.text }}>{g.name}</div>
                        <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 1 }}>Target: {g.target_year}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <Tag label={g.onTrack ? <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={11} /> On Track</span> : 'Behind'} color={g.onTrack ? C.accent : C.warn} />
                      <span style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer' }} onClick={e => { e.stopPropagation(); setModal({ mode: 'edit', item: g }); }}>Edit</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div><div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Current</div><div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 600, color: g.color }}>{fmts(g.currentINR)}</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Target</div><div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 600, color: C.text }}>{fmts(g.target_amount_inr)}</div></div>
                  </div>
                  <ProgressBar pct={pct} color={g.color} height={7} />
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 4, marginBottom: 10 }}>{pct.toFixed(0)}% funded · {yLeft} years left</div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', margin: '8px 0 6px' }}>
                    <div>
                      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Projected by {g.target_year}</div>
                      <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: g.onTrack ? C.accent : C.warn }}>{fmts(g.projectedINR)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Target</div>
                      <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.text }}>{fmts(g.target_amount_inr)}</div>
                    </div>
                  </div>

                  {!g.onTrack && g.deficitINR > 0 && (
                    <div style={{ background: C.warnLight, border: `1px solid ${C.warn}28`, borderRadius: 8, padding: '8px 12px', marginBottom: 8 }}>
                      <div style={{ fontFamily: FONT, fontSize: 12, color: C.warn, fontWeight: 600, marginBottom: 2 }}>Projected shortfall</div>
                      <div style={{ fontFamily: FONT, fontSize: 14, color: C.textMid }}>You'll be short by <strong style={{ color: C.danger }}>{fmts(g.deficitINR)}</strong> — consider increasing SIP or return expectations.</div>
                    </div>
                  )}

                  {g.linkedInvestments.length > 0 && (
                    <div>
                      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Linked Investments</div>
                      {g.linkedInvestments.map(inv => (
                        <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 14, padding: '5px 0', borderBottom: `1px solid ${C.borderLight}`, alignItems: 'center' }}>
                          <span style={{ color: C.textMid }}>{inv.name}</span>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ color: C.primary, fontWeight: 600 }}>{fmts(inv.allocatedINR)}</div>
                            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{inv.allocationPct}%</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {g.linkedAccounts.length > 0 && (
                    <div style={{ marginTop: g.linkedInvestments.length > 0 ? 10 : 0 }}>
                      <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Linked Cash</div>
                      {g.linkedAccounts.map(acct => (
                        <div key={acct.id} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 14, padding: '5px 0', borderBottom: `1px solid ${C.borderLight}`, alignItems: 'center' }}>
                          <span style={{ color: C.textMid }}>{acct.name}</span>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ color: C.indigo, fontWeight: 600 }}>{fmts(acct.allocatedINR)}</div>
                            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{acct.allocType === 'percent' ? `${acct.allocValue}%` : 'fixed'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      {modal && (
        <Modal title={modal.mode === 'add' ? 'Add Goal' : 'Edit Goal'} onClose={() => setModal(null)}>
          <GoalForm initial={modal.item} onSave={handleSave} onDelete={() => setConfirm(true)} onClose={() => setModal(null)} />
        </Modal>
      )}

      {drawer && (
        <Drawer title={drawer.name} onClose={() => setDrawerId(null)}>
          <DetailRow label="Type"       value={drawer.goal_type} />
          <DetailRow label="Start Date" value={drawer.start_date || 'Not set'} />
          <DetailRow label="On Track"   value={drawer.onTrack ? <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle2 size={13} /> Yes</span> : 'Behind'} color={drawer.onTrack ? C.accent : C.warn} />
          <DetailRow label="Target"     value={fmt(drawer.target_amount_inr)} sub={drawer.target_currency !== 'INR' ? `${drawer.target_amount.toLocaleString()} ${drawer.target_currency}` : undefined} />
          <DetailRow label="Target Year" value={String(drawer.target_year)} />
          <DetailRow label="Current"    value={fmt(drawer.currentINR)} color={drawer.color} />
          <DetailRow label={`Projected by ${drawer.target_year}`} value={fmt(drawer.projectedINR || 0)} color={drawer.onTrack ? C.accent : C.warn} />
          <DetailRow label="Remaining"  value={fmt(Math.max(drawer.target_amount_inr - drawer.currentINR, 0))} />
          {drawer.notes && <DetailRow label="Notes" value={drawer.notes} />}
          {drawer.linkedInvestments?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Linked Investments</div>
              {drawer.linkedInvestments.map(inv => (
                <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: C.primaryLight, borderRadius: 8, marginBottom: 6, cursor: 'pointer' }}
                  onClick={() => { setDrawerId(null); navigate('/investments'); }}>
                  <span style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{inv.name}</span>
                  <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.primary, display: 'flex', alignItems: 'center', gap: 3 }}>{fmts(toINR(inv.current_value, inv.currency, rate))} <ArrowRight size={12} /></span>
                </div>
              ))}
            </div>
          )}
          {drawer.linkedAccounts?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Linked Cash</div>
              {drawer.linkedAccounts.map(acct => (
                <div key={acct.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: C.indigoLight, borderRadius: 8, marginBottom: 6, cursor: 'pointer' }}
                  onClick={() => { setDrawerId(null); navigate('/accounts'); }}>
                  <span style={{ fontFamily: FONT, fontSize: 14, color: C.text }}>{acct.name}</span>
                  <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: C.indigo }}>{fmts(acct.allocatedINR)}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 16 }}>
            <Button label="Edit Goal" onClick={() => { setDrawerId(null); setModal({ mode: 'edit', item: drawer }); }} small />
          </div>
        </Drawer>
      )}

      {confirm && modal?.item && (
        <Confirm message={`Delete "${modal.item.name}"?`} onConfirm={handleDelete} onCancel={() => setConfirm(false)} />
      )}
    </div>
  );
}
