import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useInvestments(walletId) {
  const [investments, setInvestments] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('investments')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setInvestments(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addInvestment = async (data, goalAllocations = []) => {
    const now = new Date().toISOString();
    const id  = uid();
    await supabase.from('investments').insert({
      ...data, id, wallet_id: walletId, is_active: true, last_updated: now, created_at: now, updated_at: now,
    });
    if (goalAllocations.length) {
      await supabase.from('goalLinks').insert(
        goalAllocations.map(({ goalId, pct }) => ({ id: uid(), goal_id: goalId, investment_id: id, pct }))
      );
    }
    await refetch();
  };

  const updateInvestment = async (id, changes, goalAllocations) => {
    const now = new Date().toISOString();
    const existing = investments.find(i => i.id === id);
    if (existing && changes.current_value !== undefined && changes.current_value !== existing.current_value) {
      await supabase.from('updateLog').insert({
        id: uid(), wallet_id: walletId, entity_type: 'Investment', entity_id: id,
        field_name: 'current_value', old_value: existing.current_value, new_value: changes.current_value,
        currency: existing.currency, created_at: now,
      });
    }
    await supabase.from('investments').update({ ...changes, updated_at: now, last_updated: now }).eq('id', id);
    if (goalAllocations !== undefined) {
      await supabase.from('goalLinks').delete().eq('investment_id', id);
      if (goalAllocations.length) {
        await supabase.from('goalLinks').insert(
          goalAllocations.map(({ goalId, pct }) => ({ id: uid(), goal_id: goalId, investment_id: id, pct }))
        );
      }
    }
    await refetch();
  };

  const deleteInvestment = async (id) => {
    await supabase.from('investments').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await supabase.from('goalLinks').delete().eq('investment_id', id);
    await refetch();
  };

  return { investments, addInvestment, updateInvestment, deleteInvestment };
}
