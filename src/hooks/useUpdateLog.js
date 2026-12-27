import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export function useUpdateLog(walletId, limit = 50) {
  const [log, setLog] = useState([]);

  const refetch = useCallback(async () => {
    if (!walletId) return;
    const { data } = await supabase
      .from('updateLog')
      .select('*')
      .eq('wallet_id', walletId)
      .order('created_at', { ascending: false })
      .limit(limit);
    setLog(data ?? []);
  }, [walletId, limit]);

  useEffect(() => { refetch(); }, [refetch]);

  return { log };
}
