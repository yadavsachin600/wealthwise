import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useAccountTransactions(walletId, accountId = null) {
  const transactions = useLiveQuery(
    () => {
      const q = db.accountTransactions.where('wallet_id').equals(walletId).and(t => t.is_active);
      return accountId
        ? q.and(t => t.account_id === accountId).toArray()
        : q.toArray();
    },
    [walletId, accountId]
  );

  const addTransaction = async (data) => {
    await db.accountTransactions.add({
      ...data,
      id: uid(),
      wallet_id: walletId,
      is_active: true,
      created_at: new Date().toISOString(),
    });
  };

  const updateTransaction = async (id, changes) => {
    await db.accountTransactions.update(id, changes);
  };

  const deleteTransaction = async (id) => {
    await db.accountTransactions.update(id, { is_active: false });
  };

  return {
    transactions: transactions ?? [],
    addTransaction,
    updateTransaction,
    deleteTransaction,
  };
}
