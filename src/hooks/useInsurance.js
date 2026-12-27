import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useInsurance(walletId) {
  const [insurance, setInsurance] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('insurance')
      .select('*')
      .eq('wallet_id', walletId);
    setInsurance(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addInsurance = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('insurance').insert({
      ...data, id: uid(), wallet_id: walletId, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateInsurance = async (id, changes) => {
    await supabase.from('insurance').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  const deleteInsurance = async (id) => {
    await supabase.from('insurance').delete().eq('id', id);
    await refetch();
  };

  return { insurance, addInsurance, updateInsurance, deleteInsurance };
}
