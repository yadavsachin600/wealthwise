import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useIncome(walletId) {
  const income = useLiveQuery(
    () => db.income.where('wallet_id').equals(walletId).and(i => i.is_active).toArray(),
    [walletId]
  );

  const addIncome = async (data) => {
    const now = new Date().toISOString();
    await db.income.add({ ...data, id: uid(), wallet_id: walletId, is_active: true, created_at: now, updated_at: now });
  };

  const updateIncome = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = await db.income.get(id);
    if (changes.amount !== undefined && changes.amount !== existing.amount) {
      await db.updateLog.add({
        id: uid(), wallet_id: walletId, entity_type: 'Income', entity_id: id,
        field_name: 'amount', old_value: existing.amount, new_value: changes.amount,
        currency: existing.currency, created_at: now,
      });
    }
    await db.income.update(id, { ...changes, updated_at: now });
  };

  const deleteIncome = async (id) => {
    await db.income.update(id, { is_active: false, updated_at: new Date().toISOString() });
  };

  return { income: income ?? [], loading: income === undefined, addIncome, updateIncome, deleteIncome };
}
