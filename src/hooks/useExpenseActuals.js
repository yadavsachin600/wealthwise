import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useExpenseActuals(walletId) {
  const actuals = useLiveQuery(
    () => db.expenseActuals.where('wallet_id').equals(walletId).toArray(),
    [walletId]
  );

  const saveActual = async (expenseId, yearMonth, actualAmount, currency) => {
    const existing = await db.expenseActuals
      .where('[expense_id+year_month]').equals([expenseId, yearMonth]).first();
    const now = new Date().toISOString();
    if (existing) {
      await db.expenseActuals.update(existing.id, { actual_amount: actualAmount, updated_at: now });
    } else {
      await db.expenseActuals.add({
        id: uid(), wallet_id: walletId, expense_id: expenseId,
        year_month: yearMonth, actual_amount: actualAmount, currency,
        created_at: now, updated_at: now,
      });
    }
  };

  return { actuals: actuals ?? [], loading: actuals === undefined, saveActual };
}
