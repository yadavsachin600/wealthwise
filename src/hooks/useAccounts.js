import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useAccounts(walletId) {
  const accounts = useLiveQuery(
    () => db.accounts.where('wallet_id').equals(walletId).and(a => a.is_active).toArray(),
    [walletId]
  );

  // goalAllocations: [{ goalId, allocType: 'percent'|'fixed', value }]
  const addAccount = async (data, goalAllocations = []) => {
    const now = new Date().toISOString();
    const id = uid();
    await db.transaction('rw', db.accounts, db.accountGoalLinks, async () => {
      await db.accounts.add({ ...data, id, wallet_id: walletId, is_active: true, created_at: now, updated_at: now });
      for (const { goalId, allocType, value } of goalAllocations) {
        await db.accountGoalLinks.add({ id: uid(), goal_id: goalId, account_id: id, alloc_type: allocType, value });
      }
    });
  };

  const updateAccount = async (id, changes, goalAllocations) => {
    const now = new Date().toISOString();
    await db.transaction('rw', db.accounts, db.accountGoalLinks, db.updateLog, async () => {
      const existing = await db.accounts.get(id);
      if (changes.balance !== undefined && changes.balance !== existing.balance) {
        await db.updateLog.add({
          id: uid(), wallet_id: walletId, entity_type: 'Account', entity_id: id,
          field_name: 'balance', old_value: existing.balance, new_value: changes.balance,
          currency: existing.currency, created_at: now,
        });
      }
      await db.accounts.update(id, { ...changes, updated_at: now });
      if (goalAllocations !== undefined) {
        await db.accountGoalLinks.where('account_id').equals(id).delete();
        for (const { goalId, allocType, value } of goalAllocations) {
          await db.accountGoalLinks.add({ id: uid(), goal_id: goalId, account_id: id, alloc_type: allocType, value });
        }
      }
    });
  };

  const deleteAccount = async (id) => {
    await db.transaction('rw', db.accounts, db.accountGoalLinks, async () => {
      await db.accounts.update(id, { is_active: false, updated_at: new Date().toISOString() });
      await db.accountGoalLinks.where('account_id').equals(id).delete();
    });
  };

  return { accounts: accounts ?? [], addAccount, updateAccount, deleteAccount };
}
