import { createContext, useContext, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const WALLET_ID = 'wallet1';

  const [displayCurrency, setDisplayCurrency] = useState('INR');
  const [currentUser, setCurrentUser] = useState({ id: 'user1', display_name: 'Sachin' });

  const latestRate = useLiveQuery(
    () => db.exchangeRates.orderBy('effective_date').last(),
    []
  );

  const exchangeRate = latestRate?.rate ?? 83.5;
  const currentYear  = new Date().getFullYear();

  return (
    <AppContext.Provider value={{
      walletId: WALLET_ID,
      currentUser,
      setCurrentUser,
      displayCurrency,
      setDisplayCurrency,
      exchangeRate,
      currentYear,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
