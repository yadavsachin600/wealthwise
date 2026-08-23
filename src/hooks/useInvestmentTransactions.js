import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

const recomputeUnits = async (investmentId) => {
  const allTx = await db.investmentTransactions
    .where('investment_id').equals(investmentId).toArray();
  const units = allTx.reduce((sum, t) => {
    if (['Buy', 'Bonus'].includes(t.type))  return sum + (t.units || 0);
    if (t.type === 'Sell')                  return sum - (t.units || 0);
    return sum;
  }, 0);
  await db.investments.update(investmentId, { current_units: units });
};

export function useInvestmentTransactions(investmentId) {
  const transactions = useLiveQuery(
    () => investmentId
      ? db.investmentTransactions
          .where('investment_id').equals(investmentId)
          .sortBy('date')
      : Promise.resolve([]),
    [investmentId]
  );

  const addTransaction = async (data) => {
    await db.investmentTransactions.add({
      ...data,
      id: uid(),
      investment_id: investmentId,
      created_at: new Date().toISOString(),
    });
    if (data.units != null) {
      await recomputeUnits(investmentId);
    }
  };

  const deleteTransaction = async (id) => {
    const tx = await db.investmentTransactions.get(id);
    await db.investmentTransactions.delete(id);
    if (tx?.units != null) {
      await recomputeUnits(investmentId);
    }
  };

  return { transactions: transactions ?? [], addTransaction, deleteTransaction };
}
