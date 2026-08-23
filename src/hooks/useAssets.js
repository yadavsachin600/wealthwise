import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useAssets(walletId) {
  const assets = useLiveQuery(
    () => db.assets.where('wallet_id').equals(walletId).and(a => a.is_active).toArray(),
    [walletId]
  );

  const addAsset = async (data) => {
    const now = new Date().toISOString();
    await db.assets.add({ ...data, id: uid(), wallet_id: walletId, is_active: true, last_updated: now, created_at: now, updated_at: now });
  };

  const updateAsset = async (id, changes) => {
    const now = new Date().toISOString();
    const existing = await db.assets.get(id);
    if (changes.current_value !== undefined && changes.current_value !== existing.current_value) {
      await db.updateLog.add({
        id: uid(), wallet_id: walletId, entity_type: 'Asset', entity_id: id,
        field_name: 'current_value', old_value: existing.current_value, new_value: changes.current_value,
        currency: existing.currency, created_at: now,
      });
    }
    await db.assets.update(id, { ...changes, updated_at: now, last_updated: now });
  };

  const deleteAsset = async (id) => {
    await db.assets.update(id, { is_active: false, updated_at: new Date().toISOString() });
  };

  return { assets: assets ?? [], addAsset, updateAsset, deleteAsset };
}
