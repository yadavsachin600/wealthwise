import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useAccounts(walletId) {
  const [accounts, setAccounts] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('accounts')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setAccounts(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addAccount = async (data, goalAllocations = []) => {
    const now = new Date().toISOString();
    const id  = uid();
    await supabase.from('accounts').insert({
      ...data, id, wallet_id: walletId, is_active: true, created_at: now, updated_at: now,
    });
    if (goalAllocations.length) {
      await supabase.from('accountGoalLinks').insert(
        goalAllocations.map(({ goalId, allocType, value }) => ({
          id: uid(), goal_id: goalId, account_id: id, alloc_type: allocType, value,
        }))
      );
    }
    await refetch();
  };

  const updateAccount = async (id, changes, goalAllocations) => {
    const now = new Date().toISOString();
    const existing = accounts.find(a => a.id === id);
    if (existing && changes.balance !== undefined && changes.balance !== existing.balance) {
      await supabase.from('updateLog').insert({
        id: uid(), wallet_id: walletId, entity_type: 'Account', entity_id: id,
        field_name: 'balance', old_value: existing.balance, new_value: changes.balance,
        currency: existing.currency, created_at: now,
      });
    }
    await supabase.from('accounts').update({ ...changes, updated_at: now }).eq('id', id);
    if (goalAllocations !== undefined) {
      await supabase.from('accountGoalLinks').delete().eq('account_id', id);
      if (goalAllocations.length) {
        await supabase.from('accountGoalLinks').insert(
          goalAllocations.map(({ goalId, allocType, value }) => ({
            id: uid(), goal_id: goalId, account_id: id, alloc_type: allocType, value,
          }))
        );
      }
    }
    await refetch();
  };

  const deleteAccount = async (id) => {
    await supabase.from('accounts').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await supabase.from('accountGoalLinks').delete().eq('account_id', id);
    await refetch();
  };

  return { accounts, addAccount, updateAccount, deleteAccount };
}
