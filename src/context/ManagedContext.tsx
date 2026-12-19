import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { ManagedAccount, managedService } from '../services/managed.service';

type Ctx = {
  /** Owners who currently share pets with this person (accepted + within their dates). */
  accounts: ManagedAccount[];
  /** True when at least one owner shares pets, so the shared-pets cards and screens are worth showing. */
  hasShared: boolean;
  refreshAccounts: () => Promise<void>;
};

// Old builds stored a "Shared With Me mode" flag here. Shared pets now live inside the person's own role, so it is cleared.
const LEGACY_MODE_KEY = 'wonpet:managed';
const ManagedContext = createContext<Ctx>({ accounts: [], hasShared: false, refreshAccounts: async () => {} });
export const useManaged = () => useContext(ManagedContext);

/** Who shares pets with the signed-in user or doctor. Same as the web: no account switching, the shared pets sit inside the person's own pages. */
export function ManagedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);

  useEffect(() => { AsyncStorage.removeItem(LEGACY_MODE_KEY).catch(() => {}); }, []);

  const refreshAccounts = useCallback(async () => {
    try {
      const list = await managedService.accounts();
      setAccounts((prev) => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list));
    } catch {
      /* offline - keep what we have */
    }
  }, []);

  useEffect(() => {
    if (user?.id) refreshAccounts();
    else setAccounts([]);
  }, [user?.id, refreshAccounts]);

  return <ManagedContext.Provider value={{ accounts, hasShared: accounts.length > 0, refreshAccounts }}>{children}</ManagedContext.Provider>;
}
