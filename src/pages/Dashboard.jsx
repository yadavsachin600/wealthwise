import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  ArrowUp, ArrowDown, ArrowRight, RefreshCw, CheckCircle2,
  Home as HomeIcon, Car, GraduationCap, FileText, Shield, HeartPulse, Landmark,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToastCtx } from '../components/layout/AppShell';
import { useAssets } from '../hooks/useAssets';
import { useAccounts } from '../hooks/useAccounts';
import { useInvestments } from '../hooks/useInvestments';
import { useLiabilities } from '../hooks/useLiabilities';
import { useIncome } from '../hooks/useIncome';
import { useExpenses } from '../hooks/useExpenses';
import { useGoals } from '../hooks/useGoals';
import { useInsurance } from '../hooks/useInsurance';
import { supabase } from '../lib/supabase';
import { toINR, fmtFull, fmtShort, toMonthly } from '../utils/currency';
import {
  calcNetWorth, computeGoals, totalInvested,
  xirr, additionalSIP, projectInvestment,
} from '../utils/finance';
import { buildNetWorthHistory, buildSparkline } from '../utils/updateLogQueries';
import { ProgressBar } from '../components/ui/ProgressBar';
import { QuickUpdateModal } from '../components/shared/QuickUpdateModal';
import { C, FONT } from '../utils/constants';

const INV_TYPE_COLORS = {
  'Mutual Fund':   '#2563EB', // blue
  'Equity':        '#7C3AED', // violet
  'ETF':           '#0D9488', // teal
  'Fixed Income':  '#D97706', // amber
  'Fixed Deposit': '#0891B2', // cyan
  'Pension':       '#DB2777', // rose
  'NPS':           '#EA580C', // orange
  'PPF':           '#65A30D', // olive
  'Bonds':         '#64748B', // slate
  'REIT':          '#C026D3', // fuchsia
};

const CARD = { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' };
const PAD  = { padding: '20px 22px' };

function scaleFmt(v) {
  if (v >= 10000000) return `${(v / 10000000).toFixed(1)}Cr`;
  if (v >= 100000)   return `${(v / 100000).toFixed(0)}L`;
  return `${Math.round(v / 1000)}K`;
}

function daysUntil(dateStr) {
  const due   = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due - today) / (1000 * 60 * 60 * 24));
}

function clampedMonthDate(year, month, day) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay));
}

/** Next EMI due date for a liability, respecting its start/end dates. Returns null once fully repaid. */
function nextLiabilityDueDate(l, today) {
  const start = new Date(l.start_date);
  const end   = l.end_date ? new Date(l.end_date) : null;
  if (end && end < today) return null;
  if (start > today) return start;

  const dueDay = start.getDate();
  let candidate = clampedMonthDate(today.getFullYear(), today.getMonth(), dueDay);
  if (candidate < today) candidate = clampedMonthDate(today.getFullYear(), today.getMonth() + 1, dueDay);
  if (end && candidate > end) return null;
  return candidate;
}

export default function Dashboard() {
  const { walletId, displayCurrency: cur, exchangeRate: rate, currentYear, currentUser } = useApp();
  const toast    = useToastCtx();
  const navigate = useNavigate();

  const [showQU,      setShowQU]      = useState(false);
  const [trendPeriod, setTrendPeriod] = useState('thisYear');

  // ── Data ──────────────────────────────────────────────────────────────────
  const { assets,      updateAsset }      = useAssets(walletId);
  const { accounts,    updateAccount }    = useAccounts(walletId);
  const { investments, updateInvestment } = useInvestments(walletId);
  const { liabilities, updateLiability }  = useLiabilities(walletId);
  const { income }     = useIncome(walletId);
  const { expenses }   = useExpenses(walletId);
  const { goals: rawGoals, goalLinks, accountGoalLinks } = useGoals(walletId);
  const { insurance }  = useInsurance(walletId);

  const [allLogs, setAllLogs] = useState([]);
  const [rawTxns, setRawTxns] = useState([]);
  useEffect(() => {
    if (!walletId) return;
    supabase.from('updateLog').select('*').eq('wallet_id', walletId)
      .then(({ data }) => setAllLogs(data ?? []));
    supabase.from('investmentTransactions').select('*')
      .then(({ data }) => setRawTxns(data ?? []));
  }, [walletId]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const txMap = useMemo(() => {
    const m = new Map();
    (rawTxns || []).forEach(t => {
      if (!m.has(t.investment_id)) m.set(t.investment_id, []);
      m.get(t.investment_id).push(t);
    });
    return m;
  }, [rawTxns]);

  const goals = useMemo(
    () => computeGoals(rawGoals, goalLinks, investments, currentYear, rate, accounts, accountGoalLinks),
    [rawGoals, goalLinks, investments, currentYear, rate, accounts, accountGoalLinks],
  );

  const { totalAssets, totalAccts, totalInv, totalLiab, netWorth } = useMemo(
    () => calcNetWorth(assets, accounts, investments, liabilities, rate),
    [assets, accounts, investments, liabilities, rate],
  );

  const sparkData = useMemo(() => {
    if (!allLogs) return [];
    return buildSparkline(allLogs, assets, accounts, investments, liabilities, rate);
  }, [allLogs, assets, accounts, investments, liabilities, rate]);

  const trendData = useMemo(() => {
    if (!allLogs) return [];
    return buildNetWorthHistory(allLogs, assets, accounts, investments, liabilities, rate, trendPeriod, currentYear);
  }, [allLogs, assets, accounts, investments, liabilities, rate, trendPeriod, currentYear]);

  const nwChange = useMemo(() => {
    if (sparkData.length < 2) return 0;
    return sparkData[sparkData.length - 1].netWorth - sparkData[sparkData.length - 2].netWorth;
  }, [sparkData]);

  const nwChangePct = useMemo(() => {
    if (sparkData.length < 2) return 0;
    const prev = sparkData[sparkData.length - 2].netWorth;
    return prev ? (nwChange / prev) * 100 : 0;
  }, [sparkData, nwChange]);

  // Income / expense split
  const monthlyIncome = income.reduce((s, i) => s + toINR(toMonthly(i.amount, i.frequency), i.currency, rate), 0);
  const emiTotal      = liabilities.reduce((s, l) => s + toINR(l.emi_amount, l.currency, rate), 0);
  const insurancePremiumTotal = insurance.reduce((s, i) => s + toINR(toMonthly(i.premium_amount || 0, i.frequency), i.currency, rate), 0);
  const needsExp      = expenses.filter(e => e.category === 'Fixed')
    .reduce((s, e) => s + toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate), 0) + emiTotal + insurancePremiumTotal;
  const wantsExp      = expenses.filter(e => ['Variable', 'Discretionary'].includes(e.category))
    .reduce((s, e) => s + toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate), 0);
  const invSIP        = investments.reduce((s, i) => s + toINR(i.sip_amount || 0, i.currency, rate), 0);
  const othersExp     = expenses.filter(e => !['Fixed', 'Variable', 'Discretionary'].includes(e.category))
    .reduce((s, e) => s + toINR(toMonthly(e.budgeted_amount, e.frequency), e.currency, rate), 0);
  const totalExp      = needsExp + wantsExp + invSIP + othersExp;
  const savings       = monthlyIncome - totalExp;
  const savingsRate   = monthlyIncome > 0 ? Math.round((savings / monthlyIncome) * 100) : 0;

  // Portfolio aggregate XIRR
  const portfolioXirr = useMemo(() => {
    if (!rawTxns || !investments.length) return null;
    const flows = [];
    investments.forEach(inv => {
      (txMap.get(inv.id) || [])
        .filter(t => ['Buy', 'Contribution', 'Sell', 'Dividend', 'Withdrawal'].includes(t.type))
        .forEach(t => {
          const isOut = ['Buy', 'Contribution'].includes(t.type);
          flows.push({ date: new Date(t.date), amount: isOut ? -toINR(t.amount, inv.currency, rate) : toINR(t.amount, inv.currency, rate) });
        });
    });
    if (!flows.length) return null;
    flows.sort((a, b) => a.date - b.date);
    const terminal = investments.reduce((s, i) => s + toINR(i.current_value, i.currency, rate), 0);
    flows.push({ date: new Date(), amount: terminal });
    const r = xirr(flows);
    return r !== null ? parseFloat((r * 100).toFixed(2)) : null;
  }, [rawTxns, investments, txMap, rate]);

  // Retirement
  const retirementGoal = goals.find(g => g.goal_type === 'Retirement') || null;
  const firePct = retirementGoal
    ? Math.min(retirementGoal.target_amount_inr > 0 ? (retirementGoal.currentINR / retirementGoal.target_amount_inr) * 100 : 0, 100)
    : 0;
  const birthYear = currentUser?.birth_year || 1990;
  const retYears  = retirementGoal ? Math.max(retirementGoal.target_year - currentYear, 1) : 20;
  const retExpRet = retirementGoal?.linkedInvestments?.length
    ? retirementGoal.linkedInvestments.reduce((s, i) => s + (i.expected_return || 10) * (i.allocationPct || 100), 0) / 100
    : 12;
  const retAdditionalSIP = retirementGoal?.deficitINR > 0
    ? Math.round(additionalSIP(retirementGoal.deficitINR, retExpRet, retYears))
    : 0;

  const retirementChartData = useMemo(() => {
    if (!retirementGoal) return [];
    const years = retirementGoal.target_year - currentYear;
    if (years <= 0) return [];
    return Array.from({ length: years + 1 }, (_, i) => {
      const yr = currentYear + i;
      const projected = (retirementGoal.linkedInvestments || []).reduce(
        (sum, inv) => sum + projectInvestment(inv, inv.allocationPct, yr, currentYear, rate), 0,
      );
      const target = (retirementGoal.target_amount_inr / years) * i;
      return { year: yr, age: yr - birthYear, projected: Math.round(projected), target: Math.round(target) };
    });
  }, [retirementGoal, currentYear, birthYear, rate]);

  // Investment type donut
  const invByType = useMemo(() => {
    const m = {};
    investments.forEach(inv => {
      const v = toINR(inv.current_value, inv.currency, rate);
      m[inv.investment_type] = (m[inv.investment_type] || 0) + v;
    });
    return Object.entries(m)
      .map(([type, value]) => ({ name: type, value: Math.round(value), color: INV_TYPE_COLORS[type] || C.textSoft }))
      .sort((a, b) => b.value - a.value);
  }, [investments, rate]);

  // Safety net
  const emergencyGoal    = goals.find(g => g.goal_type === 'EmergencyFund') || null;
  const emergencyFundINR = emergencyGoal ? emergencyGoal.currentINR : 0;
  const emergencyFundPct = emergencyGoal && emergencyGoal.target_amount_inr > 0
    ? Math.min((emergencyGoal.currentINR / emergencyGoal.target_amount_inr) * 100, 100) : 0;
  const monthsCovered    = totalExp > 0 ? emergencyFundINR / totalExp : Infinity;
  const lifeCover        = insurance.filter(i => ['Life', 'Term'].includes(i.insurance_type))
    .reduce((s, i) => s + toINR(i.cover_amount, i.currency, rate), 0);
  const healthCover      = insurance.filter(i => i.insurance_type === 'Health')
    .reduce((s, i) => s + toINR(i.cover_amount, i.currency, rate), 0);
  const healthMembers    = [...new Set(
    insurance.filter(i => i.insurance_type === 'Health').flatMap(i => i.insured_members || []),
  )];
  const safetyStatus = monthsCovered >= 6
    ? { label: 'Healthy', color: C.accent }
    : monthsCovered >= 3
    ? { label: 'Moderate', color: C.warn }
    : { label: 'Low', color: C.danger };

  // Upcoming payments
  const upcomingPayments = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const emiRows = liabilities
      .map(l => {
        const due = nextLiabilityDueDate(l, today);
        if (!due) return null;
        return {
          icon: l.liability_type === 'Mortgage' ? HomeIcon : l.liability_type === 'Auto' ? Car : l.liability_type === 'Student' ? GraduationCap : FileText,
          label: `${l.name} EMI`,
          amount: toINR(l.emi_amount, l.currency, rate),
          days: Math.ceil((due - today) / (1000 * 60 * 60 * 24)),
        };
      })
      .filter(Boolean);

    const insRows = insurance
      .filter(i => i.premium_due_date)
      .map(i => {
        // A premium can't be due before the policy has actually started.
        const effectiveDue = i.policy_start_date && new Date(i.policy_start_date) > new Date(i.premium_due_date)
          ? i.policy_start_date : i.premium_due_date;
        return {
          icon: ['Life', 'Term'].includes(i.insurance_type) ? Shield : i.insurance_type === 'Health' ? HeartPulse : FileText,
          label: i.policy_name,
          amount: toINR(i.premium_amount || 0, i.currency, rate),
          days: daysUntil(effectiveDue),
        };
      })
      .filter(r => r.days >= 0 && r.days <= 60);

    const expRows = expenses
      .filter(e => e.frequency !== 'Monthly')
      .map(e => {
        const created = new Date(e.created_at);
        const base    = new Date(today.getFullYear(), created.getMonth(), created.getDate());
        let nextDue;
        if (e.frequency === 'Annual') {
          nextDue = base <= today ? new Date(today.getFullYear() + 1, created.getMonth(), created.getDate()) : base;
        } else if (e.frequency === 'Quarterly') {
          nextDue = new Date(today); nextDue.setMonth(nextDue.getMonth() + 3);
        } else if (e.frequency === 'Half-Yearly') {
          nextDue = new Date(today); nextDue.setMonth(nextDue.getMonth() + 6);
        } else return null;
        return {
          icon: FileText,
          label: e.label,
          amount: toINR(e.budgeted_amount, e.currency, rate),
          days: daysUntil(nextDue.toISOString().slice(0, 10)),
        };
      })
      .filter(Boolean);

    return [...emiRows, ...insRows, ...expRows]
      .filter(r => r.amount > 0)
      .sort((a, b) => a.days - b.days)
      .slice(0, 5);
  }, [liabilities, insurance, expenses, rate]);

  // Formatters
  const fmts = (inr) => fmtShort(inr, cur, rate);
  const fmtf = (inr) => fmtFull(inr, cur, rate);

  const handleQuickUpdateSave = async ({ invVals, assetVals, acctVals, liabVals }) => {
    const promises = [
      ...investments.filter(i => invVals[i.id]  !== i.current_value).map(i => updateInvestment(i.id, { current_value: invVals[i.id] })),
      ...assets.filter(a      => assetVals[a.id] !== a.current_value).map(a => updateAsset(a.id,      { current_value: assetVals[a.id] })),
      ...accounts.filter(a    => acctVals[a.id]  !== a.balance)      .map(a => updateAccount(a.id,    { balance: acctVals[a.id] })),
      ...liabilities.filter(l => liabVals[l.id]  !== l.outstanding)  .map(l => updateLiability(l.id, { outstanding: liabVals[l.id] })),
    ];
    await Promise.all(promises);
    toast.push(`Quick update saved — ${promises.length} value${promises.length !== 1 ? 's' : ''} updated`);
  };

  const hour     = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Recharts custom tooltips (closures over fmtf / cur / rate)
  const TrendTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '8px 12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontFamily: FONT }}>
        <div style={{ fontSize: 12, color: C.textSoft }}>{label}</div>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{fmtf(payload[0].value)}</div>
      </div>
    );
  };

  const RetTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0]?.payload;
    return (
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 14px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontFamily: FONT }}>
        <div style={{ fontSize: 12, color: C.textSoft, marginBottom: 6 }}>Age {d?.age} ({d?.year})</div>
        {payload.map((p, i) => (
          <div key={i} style={{ fontSize: 13, color: p.color, marginBottom: 2 }}>
            {p.name}: {scaleFmt(p.value)}
          </div>
        ))}
      </div>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Greeting */}
      <div>
        <h2 style={{ fontFamily: FONT, margin: 0, fontSize: 18, fontWeight: 600, color: C.text }}>
          {greeting}, {currentUser?.display_name} 👋
        </h2>
        <p style={{ fontFamily: FONT, margin: '2px 0 0', fontSize: 14, color: C.textSoft }}>
          {new Date().toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* ── Row 1: Hero stat cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 0.75fr', gap: 16 }}>

        {/* Net Worth Hero */}
        <div style={{ background: 'linear-gradient(135deg,#1E40AF 0%,#2563EB 60%,#3B82F6 100%)', borderRadius: 12, padding: '20px 22px', boxShadow: '0 4px 24px rgba(37,99,235,0.18)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontFamily: FONT, fontSize: 12, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>Total Net Worth</div>
          <div style={{ fontFamily: FONT, fontSize: 34, fontWeight: 700, color: '#fff', letterSpacing: -1.5, marginBottom: 4 }}>{fmtf(netWorth)}</div>
          {allLogs && allLogs.length > 0 && sparkData.length > 1 ? (
            <div style={{ fontFamily: FONT, fontSize: 12, color: nwChange >= 0 ? '#86EFAC' : '#FCA5A5', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 3 }}>
              {nwChange >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />} {fmts(Math.abs(nwChange))} ({Math.abs(nwChangePct).toFixed(1)}%) vs last month
            </div>
          ) : (
            <div style={{ fontFamily: FONT, fontSize: 12, color: 'rgba(255,255,255,0.45)', marginBottom: 10 }}>
              Use Quick Update monthly to track trends
            </div>
          )}
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height={48}>
              <AreaChart data={sparkData} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#fff" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#fff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="netWorth" stroke="#fff" strokeWidth={1.5} fill="url(#sparkGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Savings Rate */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>Savings Rate</div>
          <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: savingsRate >= 30 ? C.accent : savingsRate >= 20 ? C.warn : C.danger, marginBottom: 4 }}>
            {savingsRate}%
          </div>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 14 }}>
            {fmts(Math.max(savings, 0))} of {fmts(monthlyIncome)}
          </div>
          <ProgressBar pct={Math.min(Math.max(savingsRate, 0), 100)} color={savingsRate >= 30 ? C.accent : savingsRate >= 20 ? C.warn : C.danger} />
        </div>

        {/* FIRE Progress */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>FIRE Progress</div>
          {retirementGoal ? (
            <>
              <div style={{ fontFamily: FONT, fontSize: 32, fontWeight: 700, color: C.primary, marginBottom: 4 }}>{firePct.toFixed(0)}%</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 14 }}>
                {fmts(retirementGoal.currentINR)} / {fmts(retirementGoal.target_amount_inr)}
              </div>
              <ProgressBar pct={firePct} color={C.primary} />
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 8 }}>
                {retirementGoal.target_year - currentYear}y to retirement
              </div>
            </>
          ) : (
            <>
              <div style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, marginTop: 8, lineHeight: 1.6 }}>No retirement goal yet</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.primary, marginTop: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>
                Set a Retirement goal <ArrowRight size={12} />
              </div>
            </>
          )}
        </div>

        {/* Quick Update */}
        <div
          onClick={() => setShowQU(true)}
          style={{ background: `linear-gradient(135deg,${C.accent},#0D9E6B)`, borderRadius: 12, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 6, cursor: 'pointer', padding: '20px 12px', boxShadow: '0 4px 16px rgba(14,164,114,0.2)' }}
        >
          <RefreshCw size={28} color="#fff" />
          <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 600, color: '#fff', textAlign: 'center' }}>Quick Update</div>
          <div style={{ fontFamily: FONT, fontSize: 12, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>Update all values</div>
        </div>

      </div>

      {/* ── Row 2: Net Worth Trend + Income vs Expense ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 16 }}>

        {/* Net Worth Trend */}
        <div style={{ ...CARD }}>
          <div style={{ ...PAD, paddingBottom: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Net Worth Trend</span>
              <div style={{ display: 'flex', gap: 2, background: C.surfaceAlt, borderRadius: 8, padding: 3 }}>
                {[['thisYear', 'This Year'], ['lastYear', 'Last Year'], ['allTime', 'All Time']].map(([key, label]) => (
                  <button key={key} onClick={() => setTrendPeriod(key)} style={{ fontFamily: FONT, padding: '4px 10px', borderRadius: 6, border: 'none', background: trendPeriod === key ? C.surface : 'transparent', color: trendPeriod === key ? C.text : C.textSoft, fontSize: 12, cursor: 'pointer', fontWeight: trendPeriod === key ? 500 : 400 }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {allLogs && allLogs.length > 0 && trendData.length > 1 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trendData} margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={C.accent} stopOpacity={0.18} />
                    <stop offset="95%" stopColor={C.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} vertical={false} />
                <XAxis dataKey="month" tick={{ fontFamily: FONT, fontSize: 12, fill: C.textSoft }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={scaleFmt} tick={{ fontFamily: FONT, fontSize: 12, fill: C.textSoft }} axisLine={false} tickLine={false} width={52} />
                <Tooltip content={TrendTooltip} />
                <Area type="monotone" dataKey="netWorth" stroke={C.accent} strokeWidth={2} fill="url(#trendGrad)" dot={false} activeDot={{ r: 4, fill: C.accent }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontSize: 14, color: C.textSoft, padding: '0 24px', textAlign: 'center' }}>
              Update your values monthly to see your net worth trend here.
            </div>
          )}
        </div>

        {/* Income vs Expense */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 16 }}>Income vs Expense</div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            {/* Donut */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <PieChart width={160} height={160}>
                <Pie
                  data={[
                    { name: 'Income',  value: Math.max(monthlyIncome, 1), color: C.accent },
                    { name: 'Expense', value: Math.max(totalExp, 1),      color: C.danger },
                  ]}
                  cx={80} cy={80} innerRadius={46} outerRadius={72}
                  dataKey="value" stroke="none" startAngle={90} endAngle={-270}
                >
                  {[C.accent, C.danger].map((color, i) => <Cell key={i} fill={color} />)}
                </Pie>
              </PieChart>
              <div style={{ position: 'absolute', top: 80, left: 80, transform: 'translate(-50%,-50%)', textAlign: 'center', pointerEvents: 'none' }}>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Savings</div>
                <div style={{ fontFamily: FONT, fontSize: 13, fontWeight: 700, color: savings >= 0 ? C.accent : C.danger }}>{fmts(Math.abs(savings))}</div>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{savingsRate}%</div>
              </div>
            </div>
            {/* Legend */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {[
                { label: 'Needs (Fixed+EMI+Insurance)', value: needsExp, color: C.danger  },
                { label: 'Wants',             value: wantsExp, color: '#F97316' },
                { label: 'Investments (SIP)', value: invSIP,   color: C.primary },
                { label: 'Others',            value: othersExp, color: C.textSoft },
              ].map(row => (
                <div key={row.label} style={{ fontFamily: FONT }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: C.textSoft, marginBottom: 2 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: row.color, display: 'inline-block', flexShrink: 0 }} />
                      {row.label}
                    </span>
                    <span style={{ color: C.textMid }}>{totalExp > 0 ? `${Math.round(row.value / totalExp * 100)}%` : '0%'}</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.text, paddingLeft: 12 }}>{fmts(row.value)}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${C.borderLight}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 12 }}>
              <span style={{ color: C.textSoft }}>Monthly Income</span>
              <span style={{ fontWeight: 600, color: C.accent }}>{fmts(monthlyIncome)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT, fontSize: 12, marginTop: 6 }}>
              <span style={{ color: C.textSoft }}>Monthly Expenses</span>
              <span style={{ fontWeight: 600, color: C.danger }}>{fmts(totalExp)}</span>
            </div>
          </div>
        </div>

      </div>

      {/* ── Row 3: Goals Progress (full width) ── */}
      <div style={{ ...CARD, ...PAD }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Goals Progress</span>
          <span style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>View all <ArrowRight size={12} /></span>
        </div>
        {goals.length === 0 ? (
          <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, textAlign: 'center', padding: '16px 0' }}>
            No goals yet — <span style={{ color: C.primary, cursor: 'pointer' }} onClick={() => navigate('/goals')}>add one</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: '16px 24px' }}>
            {[...goals].sort((a, b) => a.target_year - b.target_year).slice(0, 8).map(g => {
              const pct = Math.min(g.target_amount_inr > 0 ? (g.currentINR / g.target_amount_inr) * 100 : 0, 100);
              return (
                <div key={g.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/goals', { state: { highlightId: g.id } })}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }}>
                    <span style={{ fontFamily: FONT, fontSize: 13, color: C.text, fontWeight: 500 }}>{g.icon} {g.name}</span>
                    <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginLeft: 8, whiteSpace: 'nowrap' }}>{g.target_year}</span>
                  </div>
                  <ProgressBar pct={pct} color={g.color} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                    <span>{fmts(g.currentINR)} / {fmts(g.target_amount_inr)}</span>
                    <span style={{ color: pct >= 100 ? C.accent : C.textMid, fontWeight: pct >= 100 ? 600 : 400 }}>{pct.toFixed(0)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Row 4: Safety Net + Retirement Summary ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Safety Net */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 16 }}>Safety Net</div>

          <div style={{ marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid ${C.borderLight}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 5 }}><Landmark size={13} /> Emergency Fund</span>
              {emergencyGoal && (
                <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: safetyStatus.color, background: safetyStatus.color + '18', borderRadius: 99, padding: '2px 8px' }}>
                  {safetyStatus.label}
                </span>
              )}
            </div>
            {emergencyGoal ? (
              <>
                <div style={{ fontFamily: FONT, fontSize: 20, fontWeight: 700, color: C.text }}>
                  {isFinite(monthsCovered) ? monthsCovered.toFixed(1) : '∞'} months
                </div>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 2 }}>
                  {fmts(emergencyFundINR)} of {fmts(emergencyGoal.target_amount_inr)} goal · {emergencyFundPct.toFixed(0)}% funded
                </div>
              </>
            ) : (
              <>
                <div style={{ fontFamily: FONT, fontSize: 13, color: C.textSoft, marginTop: 4, lineHeight: 1.6 }}>No Emergency Fund goal yet</div>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.primary, marginTop: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>
                  Set an Emergency Fund goal <ArrowRight size={12} />
                </div>
              </>
            )}
          </div>

          <div style={{ marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid ${C.borderLight}` }}>
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontWeight: 500, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}><Shield size={13} /> Term Insurance</div>
            {lifeCover > 0 ? (
              <>
                <div style={{ fontFamily: FONT, fontSize: 18, fontWeight: 700, color: C.text }}>{fmts(lifeCover)}</div>
                <div style={{ fontFamily: FONT, fontSize: 12, color: C.accent, marginTop: 2, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={12} /> Covered</div>
              </>
            ) : (
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>No life policies added</div>
            )}
          </div>

          <div>
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontWeight: 500, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}><HeartPulse size={13} /> Health Insurance</div>
            {healthCover > 0 ? (
              <>
                <div style={{ fontFamily: FONT, fontSize: 18, fontWeight: 700, color: C.text }}>{fmts(healthCover)}</div>
                {healthMembers.length > 0 && (
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 2 }}>Covers: {healthMembers.join(', ')}</div>
                )}
              </>
            ) : (
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>No health policies added</div>
            )}
          </div>

          <div style={{ fontFamily: FONT, fontSize: 12, color: C.primary, marginTop: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/insurance')}>
            View all insurance <ArrowRight size={12} />
          </div>
        </div>

        {/* Retirement Goal Summary */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 16 }}>
            {retirementGoal ? `${retirementGoal.icon || '🏖️'} ${retirementGoal.name}` : 'Retirement Planning'}
          </div>

          {retirementGoal ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { label: 'Target Corpus',    value: fmts(retirementGoal.target_amount_inr),  color: C.text },
                  { label: 'Projected Corpus', value: fmts(retirementGoal.projectedINR),   color: retirementGoal.onTrack ? C.accent : C.warn },
                  { label: 'Gap',              value: retirementGoal.deficitINR > 0 ? fmts(retirementGoal.deficitINR) : 'None', color: retirementGoal.deficitINR > 0 ? C.danger : C.accent },
                ].map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT }}>
                    <span style={{ fontSize: 12, color: C.textSoft }}>{row.label}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: row.color }}>{row.value}</span>
                  </div>
                ))}
              </div>

              {retirementGoal.deficitINR > 0 ? (
                <div style={{ background: C.dangerLight, borderRadius: 10, padding: '12px 14px', marginTop: 14 }}>
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.danger, fontWeight: 600, marginBottom: 4 }}>Increase SIP to stay on track</div>
                  <div style={{ fontFamily: FONT, fontSize: 18, fontWeight: 700, color: C.danger }}>
                    {fmts(retAdditionalSIP)}<span style={{ fontSize: 12, fontWeight: 400 }}>/month</span>
                  </div>
                  <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 2 }}>
                    additional at {retExpRet.toFixed(0)}% return
                  </div>
                </div>
              ) : (
                <div style={{ background: C.accentLight, borderRadius: 10, padding: '10px 12px', marginTop: 14, fontFamily: FONT, fontSize: 12, color: C.accent, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <CheckCircle2 size={13} /> On track for retirement!
                </div>
              )}

              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 12 }}>
                Target year: {retirementGoal.target_year} · Retirement age {retirementGoal.target_year - birthYear}
              </div>
            </>
          ) : (
            <>
              <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, lineHeight: 1.6 }}>
                Set a retirement goal to see corpus projection and SIP calculator.
              </div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.primary, marginTop: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>
                Add Retirement Goal <ArrowRight size={12} />
              </div>
            </>
          )}
        </div>

      </div>

      {/* ── Row 5: Upcoming Payments + Investments Overview ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Upcoming Payments */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Upcoming Payments</span>
            <span style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/liabilities')}>View all <ArrowRight size={12} /></span>
          </div>
          {upcomingPayments.length === 0 ? (
            <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, textAlign: 'center', padding: '16px 0' }}>No upcoming payments</div>
          ) : (
            upcomingPayments.map((p, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: i < upcomingPayments.length - 1 ? `1px solid ${C.borderLight}` : 'none' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <p.icon size={18} color={C.textSoft} />
                  <div>
                    <div style={{ fontFamily: FONT, fontSize: 13, color: C.text, fontWeight: 500 }}>{p.label}</div>
                    <div style={{ fontFamily: FONT, fontSize: 12, color: p.days <= 7 ? C.danger : p.days <= 30 ? C.warn : C.textSoft }}>
                      {p.days === 0 ? 'Today' : p.days === 1 ? 'Tomorrow' : `In ${p.days} days`}
                    </div>
                  </div>
                </div>
                <div style={{ fontFamily: FONT, fontSize: 13, fontWeight: 600, color: C.text }}>{fmts(p.amount)}</div>
              </div>
            ))
          )}
        </div>

        {/* Investments Overview */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 10 }}>Investments Overview</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Total Value</div>
              <div style={{ fontFamily: FONT, fontSize: 22, fontWeight: 700, color: C.text }}>{fmts(totalInv)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Portfolio XIRR</div>
              {portfolioXirr !== null
                ? <div style={{ fontFamily: FONT, fontSize: 22, fontWeight: 700, color: portfolioXirr >= 0 ? C.accent : C.danger }}>
                    {portfolioXirr >= 0 ? '+' : ''}{portfolioXirr}%
                  </div>
                : <div style={{ fontFamily: FONT, fontSize: 18, color: C.textSoft }}>—</div>
              }
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <PieChart width={130} height={130}>
                <Pie
                  data={invByType.length ? invByType : [{ name: 'Empty', value: 1, color: C.borderLight }]}
                  cx={65} cy={65} innerRadius={35} outerRadius={58}
                  dataKey="value" stroke="none"
                >
                  {(invByType.length ? invByType : [{ color: C.borderLight }]).map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {invByType.length === 0
                ? <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>No investments</div>
                : invByType.map(seg => (
                    <div key={seg.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: FONT }}>
                      <span style={{ fontSize: 12, color: C.textMid, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: seg.color, display: 'inline-block', flexShrink: 0 }} />
                        {seg.name}
                      </span>
                      <span style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{fmts(seg.value)}</span>
                        <span style={{ fontSize: 12, color: C.textSoft, marginLeft: 6 }}>
                          {totalInv > 0 ? `${Math.round(seg.value / totalInv * 100)}%` : '0%'}
                        </span>
                      </span>
                    </div>
                  ))
              }
            </div>
          </div>
          <div style={{ marginTop: 12, fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/investments')}>
            View all investments <ArrowRight size={12} />
          </div>
        </div>

      </div>

      {/* ── Row 6: Retirement Projection Chart ── */}
      {retirementGoal && retirementChartData.length > 1 && (
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>
                Retirement Projection — Age {currentYear - birthYear} → {retirementGoal.target_year - birthYear}
              </div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 2 }}>Projected corpus vs target trajectory</div>
            </div>
            <div style={{ display: 'flex', gap: 16, fontFamily: FONT, fontSize: 12, alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 18, height: 3, background: C.primary, display: 'inline-block', borderRadius: 2 }} />
                <span style={{ color: C.textMid }}>Projected</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 18, height: 0, display: 'inline-block', borderTop: `3px dashed ${C.accent}` }} />
                <span style={{ color: C.textMid }}>Target</span>
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={retirementChartData} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} />
              <XAxis
                dataKey="age"
                tick={{ fontFamily: FONT, fontSize: 12, fill: C.textSoft }}
                axisLine={false} tickLine={false}
                label={{ value: 'Age', position: 'insideBottom', offset: -10, fontFamily: FONT, fontSize: 12, fill: C.textSoft }}
              />
              <YAxis
                tickFormatter={(v) => `${(v / 10000000).toFixed(1)}Cr`}
                tick={{ fontFamily: FONT, fontSize: 12, fill: C.textSoft }}
                axisLine={false} tickLine={false} width={56}
              />
              <Tooltip content={RetTooltip} />
              <Line type="monotone" dataKey="projected" stroke={C.primary} strokeWidth={2.5} dot={false} name="Projected" activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="target" stroke={C.accent} strokeWidth={2} strokeDasharray="6 4" dot={false} name="Target" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Quick Update Modal */}
      {showQU && (
        <QuickUpdateModal
          investments={investments}
          assets={assets}
          accounts={accounts}
          liabilities={liabilities}
          txMap={txMap}
          onSave={handleQuickUpdateSave}
          onClose={() => setShowQU(false)}
        />
      )}

    </div>
  );
}
