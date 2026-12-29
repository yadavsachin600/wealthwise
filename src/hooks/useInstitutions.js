import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useInstitutions(walletId) {
  const institutions = useLiveQuery(
    () => db.institutions.where('wallet_id').equals(walletId).and(i => i.is_active).toArray(),
    [walletId]
  );

  const addInstitution = async (data) => {
    const now = new Date().toISOString();
    const id = uid();
    await db.institutions.add({ ...data, id, wallet_id: walletId, is_active: true, created_at: now, updated_at: now });
    return id;
  };

  const updateInstitution = async (id, changes) => {
    await db.institutions.update(id, { ...changes, updated_at: new Date().toISOString() });
  };

  const deleteInstitution = async (id) => {
    await db.institutions.update(id, { is_active: false, updated_at: new Date().toISOString() });
  };

  return { institutions: institutions ?? [], addInstitution, updateInstitution, deleteInstitution };
}
