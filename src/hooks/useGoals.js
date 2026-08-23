import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { uid } from '../utils/uid';

export function useGoals(walletId) {
  const goals = useLiveQuery(
    () => db.goals.where('wallet_id').equals(walletId).and(g => !g.is_achieved).toArray(),
    [walletId]
  );

  const goalLinks = useLiveQuery(() => db.goalLinks.toArray(), []);
  const accountGoalLinks = useLiveQuery(() => db.accountGoalLinks.toArray(), []);

  const addGoal = async (data) => {
    const now = new Date().toISOString();
    await db.goals.add({ ...data, id: uid(), wallet_id: walletId, is_achieved: false, created_at: now, updated_at: now });
  };

  const updateGoal = async (id, changes) => {
    await db.goals.update(id, { ...changes, updated_at: new Date().toISOString() });
  };

  const deleteGoal = async (id) => {
    await db.transaction('rw', db.goals, db.goalLinks, db.accountGoalLinks, async () => {
      await db.goals.update(id, { is_achieved: true, updated_at: new Date().toISOString() });
      await db.goalLinks.where('goal_id').equals(id).delete();
      await db.accountGoalLinks.where('goal_id').equals(id).delete();
    });
  };

  return { goals: goals ?? [], goalLinks: goalLinks ?? [], accountGoalLinks: accountGoalLinks ?? [], addGoal, updateGoal, deleteGoal };
}
