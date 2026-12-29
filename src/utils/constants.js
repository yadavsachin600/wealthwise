export const C = {
  bg:          '#F7F8FA',
  surface:     '#FFFFFF',
  surfaceAlt:  '#F1F3F7',
  border:      '#E5E8EF',
  borderLight: '#F0F2F6',
  primary:     '#2563EB',
  primaryLight:'#EFF4FF',
  accent:      '#0EA472',
  accentLight: '#EAFAF3',
  warn:        '#D97706',
  warnLight:   '#FEF9EC',
  danger:      '#DC2626',
  dangerLight: '#FEF2F2',
  text:        '#0F172A',
  textMid:     '#475569',
  textSoft:    '#94A3B8',
  indigo:      '#4F46E5',
  indigoLight: '#EEF2FF',
  purple:      '#7C3AED',
  overlay:     'rgba(15,23,42,0.45)',
};

export const FONT = "'Plus Jakarta Sans', -apple-system, sans-serif";

export const NAV = [
  { id: 'dashboard',   path: '/',            label: 'Dashboard',          icon: 'Home' },
  { id: 'assets',      path: '/assets',      label: 'Assets & Net Worth',  icon: 'Briefcase' },
  { id: 'accounts',    path: '/accounts',    label: 'Accounts & Cash',     icon: 'Wallet' },
  { id: 'income',      path: '/income',      label: 'Income & Expenses',   icon: 'HandCoins' },
  { id: 'investments', path: '/investments', label: 'Investments',         icon: 'TrendingUp' },
  { id: 'goals',       path: '/goals',       label: 'Goals',               icon: 'Target' },
  { id: 'insurance',   path: '/insurance',   label: 'Insurance',           icon: 'ShieldCheck' },
  { id: 'liabilities',  path: '/liabilities',  label: 'Debts & Liabilities', icon: 'Landmark'  },
  { id: 'institutions', path: '/institutions', label: 'Institutions',         icon: 'Building2' },
];

export const INST_TYPES = ['Bank', 'Brokerage', 'Mutual Fund House', 'Pension Fund', 'Insurance', 'Government', 'NBFC', 'Other'];

export const TYPE_COLORS = {
  'Real Estate': C.primary,  Bank: C.accent,     Gold: C.warn,      Vehicle: C.indigo,
  'Mutual Fund': C.primary,  ETF: C.accent,       'Fixed Income': C.warn, 'Fixed Deposit': C.primary,
  Equity: C.indigo,          Pension: C.purple,
  Life: C.primary,           Health: C.accent,    Property: C.indigo, Travel: C.warn,
  Mortgage: C.primary,       Auto: C.indigo,      Student: C.warn,   Personal: C.purple,
  Salary: C.accent,          Rental: C.primary,   Freelance: C.indigo,
  Fixed: C.primary,          Variable: C.accent,  Discretionary: C.warn,
  Active: C.accent,          'Due Soon': C.warn,  Lapsed: C.danger,
  Savings: C.accent,         FD: C.primary,       Checking: C.indigo, NRE: C.warn,
  NRO: C.warn,               Cash: C.textSoft,    Current: C.purple,
};
