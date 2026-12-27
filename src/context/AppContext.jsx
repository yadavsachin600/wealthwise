import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { session } = useAuth();
  const userId = session?.user?.id;

  const [walletId, setWalletId]         = useState(null);
  const [currentUser, setCurrentUser]   = useState(null);
  const [displayCurrency, setDisplayCurrency] = useState('INR');
  const [exchangeRate, setExchangeRate] = useState(83.5);

  // Resolve walletId + currentUser from session
  useEffect(() => {
    if (!userId) return;
    async function load() {
      // Get wallet membership
      const { data: memberships } = await supabase
        .from('wallet_members')
        .select('wallet_id')
        .eq('user_id', userId)
        .limit(1);
      const wid = memberships?.[0]?.wallet_id ?? null;
      setWalletId(wid);

      if (!wid) return;

      // Get app user profile
      const { data: users } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', userId)
        .eq('wallet_id', wid)
        .limit(1);
      if (users?.[0]) setCurrentUser(users[0]);
    }
    load();
  }, [userId]);

  // Latest exchange rate
  useEffect(() => {
    if (!walletId) return;
    supabase
      .from('exchangeRates')
      .select('rate')
      .order('effective_date', { ascending: false })
      .limit(1)
      .then(({ data }) => { if (data?.[0]) setExchangeRate(data[0].rate); });
  }, [walletId]);

  const currentYear = new Date().getFullYear();

  return (
    <AppContext.Provider value={{
      walletId,
      currentUser,
      setCurrentUser,
      displayCurrency,
      setDisplayCurrency,
      exchangeRate,
      setExchangeRate,
      currentYear,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
