import { db } from './db';
import { uid } from '../utils/uid';

const C = {
  primary: '#2563EB',
  accent:  '#0EA472',
  indigo:  '#4F46E5',
  warn:    '#D97706',
};

export async function seedDatabase() {
  const count = await db.wallet.count();
  if (count > 0) return;

  const walletId = 'wallet1';
  const now = new Date().toISOString();

  await db.wallet.add({ id: walletId, name: 'Sachin & Kirti Family' });

  await db.users.bulkAdd([
    { id: 'user1', wallet_id: walletId, display_name: 'Sachin', avatar_color: '#2563EB', birth_year: 1990 },
    { id: 'user2', wallet_id: walletId, display_name: 'Kirti',  avatar_color: '#DB2777', birth_year: 1992 },
  ]);

  await db.exchangeRates.add({
    id: uid(), from_currency: 'USD', to_currency: 'INR',
    rate: 83.5, source: 'Manual', effective_date: '2026-06-01', created_at: now,
  });

  await db.assets.bulkAdd([
    { id:'a1', wallet_id:walletId, name:'Primary Home – Mumbai',  asset_type:'Real Estate', currency:'INR', current_value:12500000, purchase_value:7000000,  purchase_date:'2015-06-01', country:'IN', owner:'Joint',  is_active:true, include_in_net_worth:true, notes:'3BHK in Bandra West', last_updated:now, created_at:now, updated_at:now },
    { id:'a2', wallet_id:walletId, name:'Gold (120g)',            asset_type:'Gold',        currency:'INR', current_value:720000,   purchase_value:480000,   purchase_date:'2018-01-01', country:'IN', owner:'Joint',  is_active:true, include_in_net_worth:true, notes:'',                  last_updated:now, created_at:now, updated_at:now },
    { id:'a3', wallet_id:walletId, name:'Car – Honda City',       asset_type:'Vehicle',     currency:'INR', current_value:950000,   purchase_value:1200000,  purchase_date:'2021-03-15', country:'IN', owner:'Self',   is_active:true, include_in_net_worth:true, notes:'MH02 AB 1234',      last_updated:now, created_at:now, updated_at:now },
  ]);

  await db.accounts.bulkAdd([
    { id:'acc1', wallet_id:walletId, name:'HDFC Savings',  institution:'HDFC Bank', account_type:'Savings',  currency:'INR', balance:850000,  interest_rate:3.5, country:'IN', owner:'Self',    account_number:'4521', is_active:true, notes:'Primary salary account', created_at:now, updated_at:now },
    { id:'acc2', wallet_id:walletId, name:'SBI Savings',   institution:'SBI',       account_type:'Savings',  currency:'INR', balance:220000,  interest_rate:2.7, country:'IN', owner:'Partner', account_number:'7834', is_active:true, notes:'',                      created_at:now, updated_at:now },
    { id:'acc4', wallet_id:walletId, name:'Chase Checking', institution:'Chase',    account_type:'Checking', currency:'USD', balance:18500,   interest_rate:0.5, country:'US', owner:'Self',    account_number:'9012', is_active:true, notes:'US primary account',    created_at:now, updated_at:now },
    { id:'acc5', wallet_id:walletId, name:'Petty Cash',    institution:'',          account_type:'Cash',     currency:'INR', balance:25000,   interest_rate:0,   country:'IN', owner:'Joint',   account_number:'',     is_active:true, notes:'',                      created_at:now, updated_at:now },
  ]);

  await db.liabilities.bulkAdd([
    { id:'l1', wallet_id:walletId, name:'Home Loan – HDFC', liability_type:'Mortgage', lender:'HDFC Bank', currency:'INR', principal:9000000, outstanding:7200000, interest_rate:8.5, emi_amount:65000, start_date:'2015-06-01', end_date:'2038-06-01', country:'IN', owner:'Joint', linked_asset_id:'a1', is_active:true, notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'l2', wallet_id:walletId, name:'Car Loan – SBI',   liability_type:'Auto',     lender:'SBI',       currency:'INR', principal:600000,  outstanding:420000,  interest_rate:9.2, emi_amount:14500, start_date:'2021-03-15', end_date:'2027-03-15', country:'IN', owner:'Self',  linked_asset_id:'a3', is_active:true, notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'l3', wallet_id:walletId, name:'US Student Loan',  liability_type:'Student',  lender:'Navient',   currency:'USD', principal:15000,   outstanding:8200,    interest_rate:4.5, emi_amount:250,   start_date:'2019-08-01', end_date:'2028-08-01', country:'US', owner:'Self',  linked_asset_id:null, is_active:true, notes:'', last_updated:now, created_at:now, updated_at:now },
  ]);

  await db.income.bulkAdd([
    { id:'i1', wallet_id:walletId, label:'Salary – Sachin',  income_type:'Salary',    owner:'Self',    currency:'INR', amount:180000, frequency:'Monthly', is_active:true, country:'IN', notes:'', created_at:now, updated_at:now },
    { id:'i2', wallet_id:walletId, label:'Salary – Kirti',  income_type:'Salary',    owner:'Partner', currency:'INR', amount:120000, frequency:'Monthly', is_active:true, country:'IN', notes:'', created_at:now, updated_at:now },
    { id:'i3', wallet_id:walletId, label:'Rental Income',   income_type:'Rental',    owner:'Joint',   currency:'INR', amount:32000,  frequency:'Monthly', is_active:true, country:'IN', notes:'Flat in Pune', created_at:now, updated_at:now },
    { id:'i4', wallet_id:walletId, label:'US Consulting',   income_type:'Freelance', owner:'Self',    currency:'USD', amount:1200,   frequency:'Monthly', is_active:true, country:'US', notes:'', created_at:now, updated_at:now },
  ]);

  await db.expenses.bulkAdd([
    { id:'e1',  wallet_id:walletId, label:'Household & Groceries',     category:'Variable',      currency:'INR', budgeted_amount:35000, actual_amount:33000, frequency:'Monthly',    is_active:true, notes:'', created_at:now, updated_at:now },
    { id:'e2',  wallet_id:walletId, label:"Children's Education",      category:'Fixed',         currency:'INR', budgeted_amount:22000, actual_amount:22000, frequency:'Monthly',    is_active:true, notes:'', created_at:now, updated_at:now },
    { id:'e3',  wallet_id:walletId, label:'Travel & Leisure',          category:'Discretionary', currency:'INR', budgeted_amount:15000, actual_amount:12000, frequency:'Monthly',    is_active:true, notes:'', created_at:now, updated_at:now },
    { id:'e4',  wallet_id:walletId, label:'Utilities & Subscriptions', category:'Fixed',         currency:'INR', budgeted_amount:8500,  actual_amount:8500,  frequency:'Monthly',    is_active:true, notes:'', created_at:now, updated_at:now },
    { id:'e5',  wallet_id:walletId, label:'LIC Term Life Premium',     category:'Fixed',         currency:'INR', budgeted_amount:28000, actual_amount:28000, frequency:'Annual',     is_active:true, notes:'Due March', created_at:now, updated_at:now },
    { id:'e6',  wallet_id:walletId, label:'Star Health Premium',       category:'Fixed',         currency:'INR', budgeted_amount:32000, actual_amount:32000, frequency:'Annual',     is_active:true, notes:'Due June', created_at:now, updated_at:now },
    { id:'e7',  wallet_id:walletId, label:'Car Insurance Premium',     category:'Fixed',         currency:'INR', budgeted_amount:14500, actual_amount:14500, frequency:'Annual',     is_active:true, notes:'Due August', created_at:now, updated_at:now },
    { id:'e8',  wallet_id:walletId, label:'Vehicle Registration',      category:'Fixed',         currency:'INR', budgeted_amount:8000,  actual_amount:0,     frequency:'Annual',     is_active:true, notes:'Honda City renewal', created_at:now, updated_at:now },
    { id:'e9',  wallet_id:walletId, label:'Society Maintenance',       category:'Fixed',         currency:'INR', budgeted_amount:18000, actual_amount:18000, frequency:'Quarterly',  is_active:true, notes:'Paid every quarter', created_at:now, updated_at:now },
    { id:'e10', wallet_id:walletId, label:"US Renter's Insurance",     category:'Fixed',         currency:'USD', budgeted_amount:180,   actual_amount:180,   frequency:'Annual',     is_active:true, notes:'', created_at:now, updated_at:now },
  ]);

  // current_units computed from transaction seeds below
  await db.investments.bulkAdd([
    { id:'inv1', wallet_id:walletId, name:'Mirae Asset Flexi Cap',  investment_type:'Mutual Fund',   currency:'INR', current_value:1680000, current_units:44449, expected_return:13,  country:'IN', owner:'Self',    identifier:'INF204K01I28', sip_amount:25000, is_active:true, start_date:'2019-01-01', notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'inv2', wallet_id:walletId, name:'SBI Bluechip Fund',      investment_type:'Mutual Fund',   currency:'INR', current_value:1050000, current_units:19953, expected_return:12,  country:'IN', owner:'Partner', identifier:'INF200K01LM5', sip_amount:15000, is_active:true, start_date:'2020-03-01', notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'inv3', wallet_id:walletId, name:'US S&P 500 ETF (VOO)',   investment_type:'ETF',           currency:'USD', current_value:16400,   current_units:38,    expected_return:10,  country:'US', owner:'Self',    identifier:'VOO',          sip_amount:0,     is_active:true, start_date:'2021-06-01', notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'inv4', wallet_id:walletId, name:'PPF Account',            investment_type:'Fixed Income',  currency:'INR', current_value:690000,  current_units:null,  expected_return:7,   country:'IN', owner:'Self',    identifier:'',             sip_amount:12500, is_active:true, start_date:'2017-04-01', notes:'Matures 2032', last_updated:now, created_at:now, updated_at:now },
    { id:'inv5', wallet_id:walletId, name:'Zerodha Stocks',         investment_type:'Equity',        currency:'INR', current_value:520000,  current_units:1320,  expected_return:11,  country:'IN', owner:'Self',    identifier:'',             sip_amount:0,     is_active:true, start_date:'2020-01-01', notes:'Diversified portfolio', last_updated:now, created_at:now, updated_at:now },
    { id:'inv6', wallet_id:walletId, name:'NPS Tier-1',             investment_type:'Pension',       currency:'INR', current_value:430000,  current_units:null,  expected_return:9,   country:'IN', owner:'Self',    identifier:'',             sip_amount:6000,  is_active:true, start_date:'2018-04-01', notes:'', last_updated:now, created_at:now, updated_at:now },
    { id:'inv7', wallet_id:walletId, name:'HDFC FD – 1 Year',       investment_type:'Fixed Deposit', currency:'INR', current_value:500000,  current_units:null,  expected_return:7.1, country:'IN', owner:'Joint',   identifier:'',             sip_amount:0,     is_active:true, start_date:'2026-01-01', notes:'Matures Dec 2026', last_updated:now, created_at:now, updated_at:now },
  ]);

  await db.investmentTransactions.bulkAdd([
    // inv1 — Mirae Asset Flexi Cap — quarterly SIP ₹75k (3×₹25k) from Jan 2019 to Oct 2022
    { id:uid(), investment_id:'inv1', date:'2019-01-05', type:'Buy', amount:75000, units:3750, price_per_unit:20.00, notes:'SIP Q1 2019', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2019-04-05', type:'Buy', amount:75000, units:3623, price_per_unit:20.70, notes:'SIP Q2 2019', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2019-07-05', type:'Buy', amount:75000, units:3488, price_per_unit:21.50, notes:'SIP Q3 2019', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2019-10-05', type:'Buy', amount:75000, units:3363, price_per_unit:22.30, notes:'SIP Q4 2019', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2020-01-05', type:'Buy', amount:75000, units:3247, price_per_unit:23.10, notes:'SIP Q1 2020', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2020-04-05', type:'Buy', amount:75000, units:4286, price_per_unit:17.50, notes:'SIP Q2 2020 (COVID dip)', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2020-07-05', type:'Buy', amount:75000, units:3409, price_per_unit:22.00, notes:'SIP Q3 2020', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2020-10-05', type:'Buy', amount:75000, units:2907, price_per_unit:25.80, notes:'SIP Q4 2020', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2021-01-05', type:'Buy', amount:75000, units:2551, price_per_unit:29.40, notes:'SIP Q1 2021', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2021-04-05', type:'Buy', amount:75000, units:2259, price_per_unit:33.20, notes:'SIP Q2 2021', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2021-07-05', type:'Buy', amount:75000, units:2000, price_per_unit:37.50, notes:'SIP Q3 2021', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2021-10-05', type:'Buy', amount:75000, units:1794, price_per_unit:41.80, notes:'SIP Q4 2021', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2022-01-05', type:'Buy', amount:75000, units:1948, price_per_unit:38.50, notes:'SIP Q1 2022', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2022-04-05', type:'Buy', amount:75000, units:2131, price_per_unit:35.20, notes:'SIP Q2 2022', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2022-07-05', type:'Buy', amount:75000, units:1928, price_per_unit:38.90, notes:'SIP Q3 2022', created_at:now },
    { id:uid(), investment_id:'inv1', date:'2022-10-05', type:'Buy', amount:75000, units:1765, price_per_unit:42.50, notes:'SIP Q4 2022', created_at:now },

    // inv2 — SBI Bluechip Fund — quarterly SIP ₹50k from Mar 2020 to Dec 2023
    { id:uid(), investment_id:'inv2', date:'2020-03-05', type:'Buy', amount:50000, units:2000, price_per_unit:25.00, notes:'SIP Q1 2020', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2020-06-05', type:'Buy', amount:50000, units:2222, price_per_unit:22.50, notes:'SIP Q2 2020', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2020-09-05', type:'Buy', amount:50000, units:1786, price_per_unit:28.00, notes:'SIP Q3 2020', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2020-12-05', type:'Buy', amount:50000, units:1538, price_per_unit:32.50, notes:'SIP Q4 2020', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2021-03-05', type:'Buy', amount:50000, units:1389, price_per_unit:36.00, notes:'SIP Q1 2021', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2021-06-05', type:'Buy', amount:50000, units:1235, price_per_unit:40.50, notes:'SIP Q2 2021', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2021-09-05', type:'Buy', amount:50000, units:1111, price_per_unit:45.00, notes:'SIP Q3 2021', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2021-12-05', type:'Buy', amount:50000, units:1010, price_per_unit:49.50, notes:'SIP Q4 2021', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2022-03-05', type:'Buy', amount:50000, units:1087, price_per_unit:46.00, notes:'SIP Q1 2022', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2022-06-05', type:'Buy', amount:50000, units:1176, price_per_unit:42.50, notes:'SIP Q2 2022', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2022-09-05', type:'Buy', amount:50000, units:1075, price_per_unit:46.50, notes:'SIP Q3 2022', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2022-12-05', type:'Buy', amount:50000, units: 990, price_per_unit:50.50, notes:'SIP Q4 2022', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2023-03-05', type:'Buy', amount:50000, units: 926, price_per_unit:54.00, notes:'SIP Q1 2023', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2023-06-05', type:'Buy', amount:50000, units: 862, price_per_unit:58.00, notes:'SIP Q2 2023', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2023-09-05', type:'Buy', amount:50000, units: 800, price_per_unit:62.50, notes:'SIP Q3 2023', created_at:now },
    { id:uid(), investment_id:'inv2', date:'2023-12-05', type:'Buy', amount:50000, units: 746, price_per_unit:67.00, notes:'SIP Q4 2023', created_at:now },

    // inv3 — VOO ETF (USD) — lump sum + occasional buys
    { id:uid(), investment_id:'inv3', date:'2021-06-15', type:'Buy', amount:6000, units:20, price_per_unit:300.00, notes:'Initial', created_at:now },
    { id:uid(), investment_id:'inv3', date:'2022-03-10', type:'Buy', amount:3500, units:10, price_per_unit:350.00, notes:'',        created_at:now },
    { id:uid(), investment_id:'inv3', date:'2023-08-20', type:'Buy', amount:2500, units: 8, price_per_unit:312.50, notes:'',        created_at:now },

    // inv4 — PPF — annual contributions
    { id:uid(), investment_id:'inv4', date:'2017-04-05', type:'Contribution', amount:150000, units:null, price_per_unit:null, notes:'FY 2017-18', created_at:now },
    { id:uid(), investment_id:'inv4', date:'2018-04-05', type:'Contribution', amount:150000, units:null, price_per_unit:null, notes:'FY 2018-19', created_at:now },
    { id:uid(), investment_id:'inv4', date:'2019-04-05', type:'Contribution', amount:150000, units:null, price_per_unit:null, notes:'FY 2019-20', created_at:now },
    { id:uid(), investment_id:'inv4', date:'2020-04-05', type:'Contribution', amount:100000, units:null, price_per_unit:null, notes:'FY 2020-21', created_at:now },

    // inv5 — Zerodha Stocks — equity purchases
    { id:uid(), investment_id:'inv5', date:'2020-01-15', type:'Buy', amount:100000, units: 500, price_per_unit:200.00, notes:'',                  created_at:now },
    { id:uid(), investment_id:'inv5', date:'2020-09-10', type:'Buy', amount: 80000, units: 320, price_per_unit:250.00, notes:'Averaging down',    created_at:now },
    { id:uid(), investment_id:'inv5', date:'2021-04-05', type:'Buy', amount:100000, units: 280, price_per_unit:357.00, notes:'',                  created_at:now },
    { id:uid(), investment_id:'inv5', date:'2021-11-15', type:'Buy', amount:120000, units: 220, price_per_unit:545.45, notes:'Additional top-up', created_at:now },

    // inv6 — NPS Tier-1 — annual contributions
    { id:uid(), investment_id:'inv6', date:'2018-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2018-19', created_at:now },
    { id:uid(), investment_id:'inv6', date:'2019-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2019-20', created_at:now },
    { id:uid(), investment_id:'inv6', date:'2020-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2020-21', created_at:now },
    { id:uid(), investment_id:'inv6', date:'2021-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2021-22', created_at:now },
    { id:uid(), investment_id:'inv6', date:'2022-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2022-23', created_at:now },
    { id:uid(), investment_id:'inv6', date:'2023-04-01', type:'Contribution', amount:60000, units:null, price_per_unit:null, notes:'FY 2023-24', created_at:now },

    // inv7 — HDFC FD — single contribution
    { id:uid(), investment_id:'inv7', date:'2026-01-01', type:'Contribution', amount:500000, units:null, price_per_unit:null, notes:'FD opened', created_at:now },
  ]);

  await db.goalLinks.bulkAdd([
    { id: uid(), goal_id:'g1', investment_id:'inv1', pct:100 },
    { id: uid(), goal_id:'g3', investment_id:'inv2', pct:100 },
    { id: uid(), goal_id:'g1', investment_id:'inv3', pct:100 },
    { id: uid(), goal_id:'g2', investment_id:'inv4', pct:100 },
    { id: uid(), goal_id:'g2', investment_id:'inv7', pct:100 },
    { id: uid(), goal_id:'g1', investment_id:'inv6', pct:70  },
    { id: uid(), goal_id:'g2', investment_id:'inv6', pct:30  },
  ]);

  await db.goals.bulkAdd([
    { id:'g1', wallet_id:walletId, name:'Retirement',        goal_type:'Retirement',    icon:'🏖️', target_currency:'INR', target_amount:60000000, target_year:2045, start_date:'2019-01-01', color:C.primary, priority:1, is_achieved:false, notes:'', created_at:now, updated_at:now },
    { id:'g2', wallet_id:walletId, name:'Emergency Fund',    goal_type:'EmergencyFund', icon:'🛡️', target_currency:'INR', target_amount:2000000,  target_year:2026, start_date:'2022-01-01', color:C.accent,  priority:2, is_achieved:false, notes:'6 months expenses', created_at:now, updated_at:now },
    { id:'g3', wallet_id:walletId, name:"Child's Education", goal_type:'Education',     icon:'🎓', target_currency:'INR', target_amount:8000000,  target_year:2035, start_date:'2020-06-01', color:C.indigo,  priority:3, is_achieved:false, notes:'', created_at:now, updated_at:now },
    { id:'g4', wallet_id:walletId, name:'Home in US',        goal_type:'HomePurchase',  icon:'🏡', target_currency:'INR', target_amount:20000000, target_year:2030, start_date:'2023-01-01', color:C.warn,    priority:4, is_achieved:false, notes:'Down payment', created_at:now, updated_at:now },
    { id:'g5', wallet_id:walletId, name:'Family Vacation',   goal_type:'Travel',        icon:'✈️', target_currency:'INR', target_amount:800000,   target_year:2025, start_date:'2024-01-01', color:'#DB2777', priority:5, is_achieved:false, notes:'Europe trip', created_at:now, updated_at:now },
  ]);

  await db.accountTransactions.bulkAdd([
    { id:uid(), wallet_id:walletId, account_id:'acc1', date:'2026-03-31', type:'Interest Credit',         direction:'credit', amount:29750,  currency:'INR', notes:'FY 2025-26 interest @ 3.5%', reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc1', date:'2026-03-31', type:'TDS Deducted',            direction:'debit',  amount:2975,   currency:'INR', notes:'TDS on interest FY 2025-26',  reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc1', date:'2025-03-31', type:'Interest Credit',         direction:'credit', amount:28000,  currency:'INR', notes:'FY 2024-25 interest',          reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc1', date:'2025-03-31', type:'TDS Deducted',            direction:'debit',  amount:2800,   currency:'INR', notes:'TDS on interest FY 2024-25',   reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc1', date:'2026-02-10', type:'Loan Repayment Received', direction:'credit', amount:150000, currency:'INR', notes:'Brother repaid personal loan',  reference_number:'UPI-8832941',  is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc2', date:'2026-03-31', type:'Interest Credit',         direction:'credit', amount:5940,   currency:'INR', notes:'FY 2025-26 interest @ 2.7%',  reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc2', date:'2026-01-15', type:'Cash Deposit',            direction:'credit', amount:50000,  currency:'INR', notes:'Transferred from HDFC',         reference_number:'NEFT-7712',    is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc4', date:'2026-03-15', type:'Interest Credit',         direction:'credit', amount:92,     currency:'USD', notes:'Q1 2026 interest credit',       reference_number:'', is_active:true, created_at:now },
    { id:uid(), wallet_id:walletId, account_id:'acc4', date:'2025-12-31', type:'Interest Credit',         direction:'credit', amount:85,     currency:'USD', notes:'FY 2025 interest credit',       reference_number:'', is_active:true, created_at:now },
  ]);

  await db.insurance.bulkAdd([
    { id:'ins1', wallet_id:walletId, policy_name:'LIC Term Life',         insurer:'LIC',         policy_number:'', insurance_type:'Life',     currency:'INR', cover_amount:10000000, premium_amount:28000, frequency:'Annual', premium_due_date:'2026-03-15', policy_start_date:'2018-03-15', policy_end_date:'', insured_members:'Sachin',        linked_asset_id:null, country:'IN', status:'Active',   notes:'', created_at:now, updated_at:now },
    { id:'ins2', wallet_id:walletId, policy_name:'Star Health Family',    insurer:'Star Health', policy_number:'', insurance_type:'Health',   currency:'INR', cover_amount:1000000,  premium_amount:32000, frequency:'Annual', premium_due_date:'2025-06-30', policy_start_date:'2020-06-30', policy_end_date:'', insured_members:'Sachin, Kirti', linked_asset_id:null, country:'IN', status:'Active',   notes:'', created_at:now, updated_at:now },
    { id:'ins3', wallet_id:walletId, policy_name:'HDFC ERGO Car',         insurer:'HDFC ERGO',   policy_number:'', insurance_type:'Vehicle',  currency:'INR', cover_amount:950000,   premium_amount:14500, frequency:'Annual', premium_due_date:'2025-08-20', policy_start_date:'2024-08-20', policy_end_date:'', insured_members:'',             linked_asset_id:'a3', country:'IN', status:'Due Soon', notes:'', created_at:now, updated_at:now },
    { id:'ins4', wallet_id:walletId, policy_name:"US Renter's Insurance", insurer:'Lemonade',    policy_number:'', insurance_type:'Property', currency:'USD', cover_amount:30000,    premium_amount:180,   frequency:'Annual', premium_due_date:'2026-01-10', policy_start_date:'2023-01-10', policy_end_date:'', insured_members:'Sachin',        linked_asset_id:null, country:'US', status:'Active',   notes:'', created_at:now, updated_at:now },
  ]);
}
