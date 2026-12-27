import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

export function useAssets(walletId) {
  const [assets, setAssets] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('assets')
      .select('*')
      .eq('wallet_id', walletId)
      .eq('is_active', true);
    setAssets(data ?? []);
  }, [walletId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addAsset = async (data) => {
    const now = new Date().toISOString();
    await supabase.from('assets').insert({
      ...data, id: uid(), wallet_id: walletId, is_active: true,
      last_updated: now, created_at: now, updated_at: now,
    });
    await refetch();
  };

  const updateAsset = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = assets.find(a => a.id === id);
    if (existing && changes.current_value !== undefined && changes.current_value !== existing.current_value) {
      await supabase.from('updateLog').insert({
        id: uid(), wallet_id: walletId, entity_type: 'Asset', entity_id: id,
        field_name: 'current_value', old_value: existing.current_value, new_value: changes.current_value,
        currency: existing.currency, created_at: now,
      });
    }
    await supabase.from('assets').update({ ...changes, updated_at: now, last_updated: now }).eq('id', id);
    await refetch();
  };

  const deleteAsset = async (id) => {
    await supabase.from('assets').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  return { assets, addAsset, updateAsset, deleteAsset };
}
