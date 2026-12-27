import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { uid } from '../utils/uid';

async function recomputeUnits(investmentId) {
  const { data: allTx } = await supabase
    .from('investmentTransactions')
    .select('type, units')
    .eq('investment_id', investmentId);
  const units = (allTx ?? []).reduce((sum, t) => {
    if (['Buy', 'Bonus'].includes(t.type)) return sum + (t.units || 0);
    if (t.type === 'Sell')                 return sum - (t.units || 0);
    return sum;
  }, 0);
  await supabase.from('investments').update({ current_units: units }).eq('id', investmentId);
}

export function useInvestmentTransactions(investmentId) {
  const [transactions, setTransactions] = useState([]);

  const refetch = useCallback(async () => {
    if (!investmentId) return;
    const { data } = await supabase
      .from('investmentTransactions')
      .select('*')
      .eq('investment_id', investmentId)
      .order('date', { ascending: true });
    setTransactions(data ?? []);
  }, [investmentId]);

  useEffect(() => { refetch(); }, [refetch]);

  const addTransaction = async (data) => {
    await supabase.from('investmentTransactions').insert({
      ...data, id: uid(), investment_id: investmentId, created_at: new Date().toISOString(),
    });
    if (data.units != null) await recomputeUnits(investmentId);
    await refetch();
  };

  const deleteTransaction = async (id) => {
    const tx = transactions.find(t => t.id === id);
    await supabase.from('investmentTransactions').delete().eq('id', id);
    if (tx?.units != null) await recomputeUnits(investmentId);
    await refetch();
  };

  return { transactions, addTransaction, deleteTransaction };
}
