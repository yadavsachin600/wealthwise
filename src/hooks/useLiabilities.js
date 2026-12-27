import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useLiabilities(walletId) {
  const [liabilities, setLiabilities] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('liabilities')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setLiabilities(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addLiability = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('liabilities').insert({
      ...data, id: uid(), wallet_id: walletId, is_active: true, last_updated: now, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateLiability = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = liabilities.find(l => l.id === id);
    if (existing && changes.outstanding !== undefined && changes.outstanding !== existing.outstanding) {
      await supabase.from('updateLog').insert({
        id: uid(), wallet_id: walletId, entity_type: 'Liability', entity_id: id,
        field_name: 'outstanding', old_value: existing.outstanding, new_value: changes.outstanding,
        currency: existing.currency, created_at: now,
      });
    }
    await supabase.from('liabilities').update({ ...changes, updated_at: now, last_updated: now }).eq('id', id);
    await refetch();
  };

  const deleteLiability = async (id) => {
    await supabase.from('liabilities').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  return { liabilities, addLiability, updateLiability, deleteLiability };
}
