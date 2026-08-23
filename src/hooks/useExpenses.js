import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useExpenses(walletId) {
  const expenses = useLiveQuery(
    () => db.expenses.where('wallet_id').equals(walletId).and(e => e.is_active).toArray(),
    [walletId]
  );

  const addExpense = async (data) => {
    const now = new Date().toISOString();
    await db.expenses.add({ ...data, id: uid(), wallet_id: walletId, is_active: true, created_at: now, updated_at: now });
  };

  const updateExpense = async (id, changes) => {
    await db.expenses.update(id, { ...changes, updated_at: new Date().toISOString() });
  };

  const deleteExpense = async (id) => {
    await db.expenses.update(id, { is_active: false, updated_at: new Date().toISOString() });
  };

  return { expenses: expenses ?? [], addExpense, updateExpense, deleteExpense };
}
