import Dexie from 'dexie';
import { uid } from '../utils/uid';

export const db = new Dexie('WealthWiseDB');

db.version(1).stores({
  wallet:        'id, name',
  users:         'id, wallet_id, display_name',
  assets:        'id, wallet_id, asset_type, country, owner, is_active',
  accounts:      'id, wallet_id, account_type, country, owner, is_active',
  liabilities:   'id, wallet_id, liability_type, country, owner, is_active, linked_asset_id',
  income:        'id, wallet_id, income_type, owner, is_active',
  expenses:      'id, wallet_id, category, is_active',
  investments:   'id, wallet_id, investment_type, country, owner, is_active',
  goals:         'id, wallet_id, goal_type, is_achieved',
  goalLinks:     'id, goal_id, investment_id',
  insurance:     'id, wallet_id, insurance_type, country, status, linked_asset_id',
  exchangeRates: 'id, effective_date',
  updateLog:     'id, wallet_id, entity_type, entity_id, created_at',
});

db.version(2).stores({
  investmentTransactions: 'id, investment_id, date, type',
}).upgrade(async tx => {
  const investments = await tx.table('investments').toArray();
  for (const inv of investments) {
    if (inv.invested_amount && inv.invested_amount > 0) {
      const txCount = await tx.table('investmentTransactions')
        .where('investment_id').equals(inv.id).count();
      if (txCount === 0) {
        await tx.table('investmentTransactions').add({
          id: uid(),
          investment_id: inv.id,
          date: inv.start_date || '2020-01-01',
          type: ['Mutual Fund', 'ETF', 'Equity'].includes(inv.investment_type) ? 'Buy' : 'Contribution',
          amount: inv.invested_amount,
          units: inv.current_units || null,
          price_per_unit: null,
          notes: 'Migrated from invested_amount',
          created_at: new Date().toISOString(),
        });
      }
    }
  }
});

db.version(3).stores({}).upgrade(async tx => {
  await tx.table('users').toCollection().modify(user => {
    if (!user.birth_year) user.birth_year = 1990;
  });
});

db.version(4).stores({
  accountGoalLinks: 'id, goal_id, account_id',
}).upgrade(async tx => {
  await tx.table('assets').toCollection().modify(asset => {
    if (asset.include_in_net_worth === undefined) asset.include_in_net_worth = true;
  });
});

db.version(6).stores({
  accountTransactions: 'id, wallet_id, account_id, date, type, is_active',
});

db.version(7).stores({
  expenseActuals: 'id, wallet_id, expense_id, year_month, [expense_id+year_month]',
});

db.version(5).stores({
  institutions: 'id, wallet_id, name, institution_type, country, is_active',
  accounts:     'id, wallet_id, account_type, country, owner, is_active, institution_id',
  investments:  'id, wallet_id, investment_type, country, owner, is_active, institution_id',
}).upgrade(async tx => {
  const accounts = await tx.table('accounts').toArray();
  const instMap = {};
  for (const acct of accounts) {
    if (!acct.institution) continue;
    if (!instMap[acct.institution]) {
      const id = uid();
      await tx.table('institutions').add({
        id,
        wallet_id: acct.wallet_id,
        name: acct.institution,
        institution_type: 'Bank',
        country: acct.country || 'IN',
        website: '', customer_care_phone: '', customer_care_email: '',
        ifsc_code: '', swift_code: '', branch: '', rm_name: '', rm_phone: '', notes: '',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      instMap[acct.institution] = id;
    }
    await tx.table('accounts').update(acct.id, { institution_id: instMap[acct.institution] });
  }
});
