export const C = {
  bg:          '#F7F8FA',
  surface:     '#ffffff',
  surfaceAlt:  '#fafafa',
  border:      '#e5e5e5',
  borderLight: '#e5e5e5',
  primary:     '#171717',
  primaryLight:'#ededed',
  accent:      '#35966a',
  accentLight: '#f0faf5',
  warn:        '#f09e0f',
  warnLight:   '#fef9ec',
  danger:      '#d42422',
  dangerLight: '#fef2f2',
  text:        '#0a0a0a',
  textMid:     '#737373',
  textSoft:    '#737373',
  indigo:      '#447dfc',
  indigoLight: '#f5f5f5',
  purple:      '#171717',
  overlay:     'rgba(10,10,10,0.45)',
};

export const FONT = "'Geist', 'Inter', system-ui, sans-serif";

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
