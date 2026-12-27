import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useIncome(walletId) {
  const [income, setIncome] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('income')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setIncome(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addIncome = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('income').insert({
      ...data, id: uid(), wallet_id: walletId, is_active: true, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateIncome = async (id, changes) => {
    await supabase.from('income').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  const deleteIncome = async (id) => {
    await supabase.from('income').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  return { income, addIncome, updateIncome, deleteIncome };
}
