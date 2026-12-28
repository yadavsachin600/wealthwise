-- WealthWise V2 — Row Level Security Policies
-- Run AFTER 001_schema.sql.
-- These policies enforce that users can only access data belonging to their wallet.

-- ─── Grant table-level privileges to authenticated role ──────────────────────
-- RLS controls row access; GRANT controls table access. Both are required.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallets                  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wallet_members           TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users                    TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assets                   TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.accounts                 TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.liabilities              TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.income                   TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses                 TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.investments              TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."investmentTransactions" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals                    TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."goalLinks"              TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."accountGoalLinks"       TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.insurance                TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."exchangeRates"          TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."updateLog"              TO authenticated;

-- ─── Helper: is the current user a member of this wallet? ────────────────────
-- Used inline in each policy so the check happens at the DB layer, not the API layer.

-- ─── Enable RLS on all tables ────────────────────────────────────────────────
ALTER TABLE wallets               ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_members        ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets                ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE liabilities           ENABLE ROW LEVEL SECURITY;
ALTER TABLE income                ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses              ENABLE ROW LEVEL SECURITY;
ALTER TABLE investments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "investmentTransactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "goalLinks"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "accountGoalLinks"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE insurance             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exchangeRates"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "updateLog"           ENABLE ROW LEVEL SECURITY;

-- ─── wallet_members: users see/manage only their own rows ────────────────────
CREATE POLICY "wallet_members_own" ON wallet_members
  FOR ALL USING (user_id = auth.uid());

-- ─── wallets: readable if you're a member ────────────────────────────────────
CREATE POLICY "wallets_member_read" ON wallets
  FOR SELECT USING (
    id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- ─── users: readable if same wallet ─────────────────────────────────────────
CREATE POLICY "users_wallet_access" ON users
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- ─── Entity tables: full access if wallet member ─────────────────────────────
-- assets
CREATE POLICY "assets_wallet_access" ON assets
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- accounts
CREATE POLICY "accounts_wallet_access" ON accounts
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- liabilities
CREATE POLICY "liabilities_wallet_access" ON liabilities
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- income
CREATE POLICY "income_wallet_access" ON income
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- expenses
CREATE POLICY "expenses_wallet_access" ON expenses
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- investments
CREATE POLICY "investments_wallet_access" ON investments
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- goals
CREATE POLICY "goals_wallet_access" ON goals
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- insurance
CREATE POLICY "insurance_wallet_access" ON insurance
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- exchangeRates (wallet-scoped via updateLog pattern — all rates are shared for now)
-- For V1 simplicity, allow any authenticated user to read/write exchange rates.
CREATE POLICY "exchange_rates_authenticated" ON "exchangeRates"
  FOR ALL USING (auth.uid() IS NOT NULL);

-- updateLog: access if wallet member
CREATE POLICY "update_log_wallet_access" ON "updateLog"
  FOR ALL USING (
    wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
  );

-- ─── Join tables: access via parent table membership ─────────────────────────

-- investmentTransactions: accessible if the investment belongs to user's wallet
CREATE POLICY "inv_transactions_access" ON "investmentTransactions"
  FOR ALL USING (
    investment_id IN (
      SELECT id FROM investments
      WHERE wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
    )
  );

-- goalLinks: accessible if the goal belongs to user's wallet
CREATE POLICY "goal_links_access" ON "goalLinks"
  FOR ALL USING (
    goal_id IN (
      SELECT id FROM goals
      WHERE wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
    )
  );

-- accountGoalLinks: accessible if the goal belongs to user's wallet
CREATE POLICY "account_goal_links_access" ON "accountGoalLinks"
  FOR ALL USING (
    goal_id IN (
      SELECT id FROM goals
      WHERE wallet_id IN (SELECT wallet_id FROM wallet_members WHERE user_id = auth.uid())
    )
  );
