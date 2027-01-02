import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useInvestments(walletId) {
  const investments = useLiveQuery(
    () => db.investments.where('wallet_id').equals(walletId).and(i => i.is_active).toArray(),
    [walletId]
  );

  // goalAllocations: [{ goalId, pct }]
  const addInvestment = async (data, goalAllocations = []) => {
    const now = new Date().toISOString();
    const id = uid();
    await db.transaction('rw', db.investments, db.goalLinks, async () => {
      await db.investments.add({ ...data, id, wallet_id: walletId, is_active: true, last_updated: now, created_at: now, updated_at: now });
      for (const { goalId, pct } of goalAllocations) {
        await db.goalLinks.add({ id: uid(), goal_id: goalId, investment_id: id, pct });
      }
    });
  };

  const updateInvestment = async (id, changes, goalAllocations) => {
    const now = new Date().toISOString();
    await db.transaction('rw', db.investments, db.goalLinks, db.updateLog, async () => {
      const existing = await db.investments.get(id);
      if (changes.current_value !== undefined && changes.current_value !== existing.current_value) {
        await db.updateLog.add({
          id: uid(), wallet_id: walletId, entity_type: 'Investment', entity_id: id,
          field_name: 'current_value', old_value: existing.current_value, new_value: changes.current_value,
          currency: existing.currency, created_at: now,
        });
      }
      await db.investments.update(id, { ...changes, updated_at: now, last_updated: now });
      if (goalAllocations !== undefined) {
        await db.goalLinks.where('investment_id').equals(id).delete();
        for (const { goalId, pct } of goalAllocations) {
          await db.goalLinks.add({ id: uid(), goal_id: goalId, investment_id: id, pct });
        }
      }
    });
  };

  const deleteInvestment = async (id) => {
    await db.transaction('rw', db.investments, db.goalLinks, async () => {
      await db.investments.update(id, { is_active: false, updated_at: new Date().toISOString() });
      await db.goalLinks.where('investment_id').equals(id).delete();
    });
  };

  return { investments: investments ?? [], loading: investments === undefined, addInvestment, updateInvestment, deleteInvestment };
}
