-- WealthWise V2 — Postgres Schema
-- All IDs are TEXT (not UUID) to stay compatible with existing uid() values from V1 export.
-- Run this in Supabase Studio → SQL Editor, then run 002_rls.sql.

-- ─── Wallets ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wallets (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

-- ─── Auth-to-wallet membership ───────────────────────────────────────────────
-- Links each Supabase auth user to one or more wallets.
CREATE TABLE IF NOT EXISTS wallet_members (
  user_id   UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_id TEXT REFERENCES wallets(id)    ON DELETE CASCADE,
  PRIMARY KEY (user_id, wallet_id)
);

-- ─── App users (display profiles, separate from auth.users) ─────────────────
CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  wallet_id    TEXT REFERENCES wallets(id),
  display_name TEXT,
  avatar_color TEXT,
  birth_year   INT,
  auth_user_id UUID REFERENCES auth.users(id)  -- set after sign-up
);

-- ─── Assets ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS assets (
  id                   TEXT PRIMARY KEY,
  wallet_id            TEXT,
  name                 TEXT,
  asset_type           TEXT,
  currency             TEXT DEFAULT 'INR',
  current_value        NUMERIC DEFAULT 0,
  purchase_value       NUMERIC,
  purchase_date        TEXT,
  country              TEXT DEFAULT 'India',
  owner                TEXT,
  is_active            BOOLEAN DEFAULT TRUE,
  include_in_net_worth BOOLEAN DEFAULT TRUE,
  notes                TEXT,
  last_updated         TEXT,
  created_at           TEXT,
  updated_at           TEXT
);

-- ─── Accounts ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS accounts (
  id             TEXT PRIMARY KEY,
  wallet_id      TEXT,
  name           TEXT,
  institution    TEXT,
  account_type   TEXT,
  currency       TEXT DEFAULT 'INR',
  balance        NUMERIC DEFAULT 0,
  interest_rate  NUMERIC,
  country        TEXT DEFAULT 'India',
  owner          TEXT,
  account_number TEXT,
  is_active      BOOLEAN DEFAULT TRUE,
  notes          TEXT,
  created_at     TEXT,
  updated_at     TEXT
);

-- ─── Liabilities ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS liabilities (
  id               TEXT PRIMARY KEY,
  wallet_id        TEXT,
  name             TEXT,
  liability_type   TEXT,
  lender           TEXT,
  currency         TEXT DEFAULT 'INR',
  principal        NUMERIC DEFAULT 0,
  outstanding      NUMERIC DEFAULT 0,
  interest_rate    NUMERIC,
  emi_amount       NUMERIC,
  start_date       TEXT,
  end_date         TEXT,
  country          TEXT DEFAULT 'India',
  owner            TEXT,
  linked_asset_id  TEXT,
  is_active        BOOLEAN DEFAULT TRUE,
  notes            TEXT,
  last_updated     TEXT,
  created_at       TEXT,
  updated_at       TEXT
);

-- ─── Income ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS income (
  id          TEXT PRIMARY KEY,
  wallet_id   TEXT,
  label       TEXT,
  income_type TEXT,
  owner       TEXT,
  currency    TEXT DEFAULT 'INR',
  amount      NUMERIC DEFAULT 0,
  frequency   TEXT DEFAULT 'Monthly',
  is_active   BOOLEAN DEFAULT TRUE,
  country     TEXT,
  notes       TEXT,
  created_at  TEXT,
  updated_at  TEXT
);

-- ─── Expenses ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS expenses (
  id              TEXT PRIMARY KEY,
  wallet_id       TEXT,
  label           TEXT,
  category        TEXT,
  currency        TEXT DEFAULT 'INR',
  budgeted_amount NUMERIC DEFAULT 0,
  actual_amount   NUMERIC DEFAULT 0,
  frequency       TEXT DEFAULT 'Monthly',
  is_active       BOOLEAN DEFAULT TRUE,
  notes           TEXT,
  created_at      TEXT,
  updated_at      TEXT
);

-- ─── Investments ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS investments (
  id              TEXT PRIMARY KEY,
  wallet_id       TEXT,
  name            TEXT,
  investment_type TEXT,
  currency        TEXT DEFAULT 'INR',
  invested_amount NUMERIC DEFAULT 0,
  current_value   NUMERIC DEFAULT 0,
  expected_return NUMERIC DEFAULT 10,
  country         TEXT DEFAULT 'India',
  owner           TEXT,
  identifier      TEXT,
  units           NUMERIC,
  current_units   NUMERIC,
  sip_amount      NUMERIC DEFAULT 0,
  is_active       BOOLEAN DEFAULT TRUE,
  start_date      TEXT,
  notes           TEXT,
  last_updated    TEXT,
  created_at      TEXT,
  updated_at      TEXT
);

-- ─── Investment Transactions ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "investmentTransactions" (
  id            TEXT PRIMARY KEY,
  investment_id TEXT REFERENCES investments(id) ON DELETE CASCADE,
  date          TEXT,
  type          TEXT,
  amount        NUMERIC DEFAULT 0,
  units         NUMERIC,
  price_per_unit NUMERIC,
  notes         TEXT,
  created_at    TEXT
);

-- ─── Goals ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS goals (
  id              TEXT PRIMARY KEY,
  wallet_id       TEXT,
  name            TEXT,
  goal_type       TEXT,
  icon            TEXT,
  target_currency TEXT DEFAULT 'INR',
  target_amount   NUMERIC DEFAULT 0,
  target_year     INT,
  target_month    INT,
  start_date      TEXT,
  color           TEXT,
  priority        INT DEFAULT 3,
  is_achieved     BOOLEAN DEFAULT FALSE,
  notes           TEXT,
  created_at      TEXT,
  updated_at      TEXT
);

-- ─── Goal–Investment links ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "goalLinks" (
  id            TEXT PRIMARY KEY,
  goal_id       TEXT REFERENCES goals(id) ON DELETE CASCADE,
  investment_id TEXT REFERENCES investments(id) ON DELETE CASCADE,
  pct           INT DEFAULT 100
);

-- ─── Account–Goal links ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "accountGoalLinks" (
  id         TEXT PRIMARY KEY,
  goal_id    TEXT REFERENCES goals(id) ON DELETE CASCADE,
  account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  alloc_type TEXT DEFAULT 'percent',
  value      NUMERIC DEFAULT 100
);

-- ─── Insurance ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS insurance (
  id                TEXT PRIMARY KEY,
  wallet_id         TEXT,
  policy_name       TEXT,
  insurer           TEXT,
  policy_number     TEXT,
  insurance_type    TEXT,
  currency          TEXT DEFAULT 'INR',
  cover_amount      NUMERIC DEFAULT 0,
  premium_amount    NUMERIC DEFAULT 0,
  frequency         TEXT DEFAULT 'Annual',
  premium_due_date  TEXT,
  policy_start_date TEXT,
  policy_end_date   TEXT,
  insured_members   TEXT,
  linked_asset_id   TEXT,
  country           TEXT DEFAULT 'India',
  status            TEXT DEFAULT 'Active',
  notes             TEXT,
  created_at        TEXT,
  updated_at        TEXT
);

-- ─── Exchange Rates ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "exchangeRates" (
  id            TEXT PRIMARY KEY,
  from_currency TEXT,
  to_currency   TEXT,
  rate          NUMERIC,
  source        TEXT DEFAULT 'Manual',
  effective_date TEXT,
  created_at    TEXT
);

-- ─── Update Log (append-only) ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "updateLog" (
  id            TEXT PRIMARY KEY,
  wallet_id     TEXT,
  entity_type   TEXT,
  entity_id     TEXT,
  field_name    TEXT,
  old_value     NUMERIC,
  new_value     NUMERIC,
  currency      TEXT,
  exchange_rate NUMERIC,
  updated_by    TEXT,
  note          TEXT,
  created_at    TEXT
);

-- ─── Seed data ───────────────────────────────────────────────────────────────
-- Pre-create wallet1. Users are added after they sign up via the app's setup flow.
INSERT INTO wallets (id, name) VALUES ('wallet1', 'Rahul & Sneha Family')
  ON CONFLICT (id) DO NOTHING;
