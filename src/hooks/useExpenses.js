import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useExpenses(walletId) {
  const [expenses, setExpenses] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('expenses')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setExpenses(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addExpense = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('expenses').insert({
      ...data, id: uid(), wallet_id: walletId, is_active: true, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateExpense = async (id, changes) => {
    await supabase.from('expenses').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  const deleteExpense = async (id) => {
    await supabase.from('expenses').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  return { expenses, addExpense, updateExpense, deleteExpense };
}
