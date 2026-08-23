import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export function useUpdateLog(walletId, limit = 50) {
  const log = useLiveQuery(
    () => db.updateLog
      .where('wallet_id').equals(walletId)
      .reverse()
      .limit(limit)
      .toArray(),
    [walletId, limit]
  );

  return { log: log ?? [] };
}
