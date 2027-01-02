import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useInsurance(walletId) {
  const insurance = useLiveQuery(
    () => db.insurance.where('wallet_id').equals(walletId).toArray(),
    [walletId]
  );

  const addInsurance = async (data) => {
    const now = new Date().toISOString();
    await db.insurance.add({ ...data, id: uid(), wallet_id: walletId, created_at: now, updated_at: now });
  };

  const updateInsurance = async (id, changes) => {
    await db.insurance.update(id, { ...changes, updated_at: new Date().toISOString() });
  };

  const deleteInsurance = async (id) => {
    await db.insurance.delete(id);
  };

  return { insurance: insurance ?? [], loading: insurance === undefined, addInsurance, updateInsurance, deleteInsurance };
}
