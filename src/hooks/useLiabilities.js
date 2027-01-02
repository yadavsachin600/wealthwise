import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useLiabilities(walletId) {
  const liabilities = useLiveQuery(
    () => db.liabilities.where('wallet_id').equals(walletId).and(l => l.is_active).toArray(),
    [walletId]
  );

  const addLiability = async (data) => {
    const now = new Date().toISOString();
    await db.liabilities.add({ ...data, id: uid(), wallet_id: walletId, is_active: true, last_updated: now, created_at: now, updated_at: now });
  };

  const updateLiability = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = await db.liabilities.get(id);
    if (changes.outstanding !== undefined && changes.outstanding !== existing.outstanding) {
      await db.updateLog.add({
        id: uid(), wallet_id: walletId, entity_type: 'Liability', entity_id: id,
        field_name: 'outstanding', old_value: existing.outstanding, new_value: changes.outstanding,
        currency: existing.currency, created_at: now,
      });
    }
    await db.liabilities.update(id, { ...changes, updated_at: now, last_updated: now });
  };

  const deleteLiability = async (id) => {
    await db.liabilities.update(id, { is_active: false, updated_at: new Date().toISOString() });
  };

  return { liabilities: liabilities ?? [], loading: liabilities === undefined, addLiability, updateLiability, deleteLiability };
}
