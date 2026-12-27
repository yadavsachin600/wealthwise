import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useGoals(walletId) {
  const [goals, setGoals]                     = useState([]);
  const [goalLinks, setGoalLinks]             = useState([]);
  const [accountGoalLinks, setAccountGoalLinks] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const [{ data: g }, { data: gl }, { data: agl }] = await Promise.all([
      supabase.from('goals').select('*').eq('wallet_id', walletId).eq('is_achieved', false),
      supabase.from('goalLinks').select('*'),
      supabase.from('accountGoalLinks').select('*'),
    ]);
    setGoals(g ?? []);
    setGoalLinks(gl ?? []);
    setAccountGoalLinks(agl ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addGoal = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('goals').insert({
      ...data, id: uid(), wallet_id: walletId, is_achieved: false, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateGoal = async (id, changes) => {
    await supabase.from('goals').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  const deleteGoal = async (id) => {
    await supabase.from('goals').update({ is_achieved: true, updated_at: new Date().toISOString() }).eq('id', id);
    await supabase.from('goalLinks').delete().eq('goal_id', id);
    await supabase.from('accountGoalLinks').delete().eq('goal_id', id);
    await refetch();
  };

  return { goals, goalLinks, accountGoalLinks, addGoal, updateGoal, deleteGoal };
}
