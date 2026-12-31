import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AreaChart, Area, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  ArrowUp, ArrowDown, ArrowRight, CheckCircle2, RefreshCw,
  Home as HomeIcon, Car, GraduationCap, FileText, Shield, HeartPulse, Landmark,
  Building2, Wallet, TrendingUp,
  Palmtree, Plane, Target, Heart, Briefcase,
} from 'lucide-react';

const GOAL_TYPE_ICONS = {
  Retirement:    Palmtree,
  EmergencyFund: Shield,
  Education:     GraduationCap,
  HomePurchase:  HomeIcon,
  Travel:        Plane,
  Health:        Heart,
  Vehicle:       Car,
  Business:      Briefcase,
  Debt:          Landmark,
};
function GoalIcon({ goal_type, size = 14 }) {
  const Icon = GOAL_TYPE_ICONS[goal_type] || Target;
  return <Icon size={size} />;
}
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
import { db } from '../db/db';
import { toINR, fmtFull, fmtShort, toMonthly } from '../utils/currency';
import {
  calcNetWorth, computeGoals, totalInvested,
  xirr, additionalSIP, projectInvestment,
} from '../utils/finance';
import { buildNetWorthHistory, buildSparkline, buildDebtHistory } from '../utils/updateLogQueries';
import { ProgressBar } from '../components/ui/ProgressBar';
import { QuickUpdateModal } from '../components/shared/QuickUpdateModal';
import { C, FONT } from '../utils/constants';

const INV_TYPE_COLORS = {
  'Mutual Fund':   '#7B7EF8', // indigo-purple
  'Equity':        '#9B9EFA', // lighter indigo
  'ETF':           '#38B2A3', // teal
  'Fixed Income':  '#F5B84A', // amber
  'Fixed Deposit': '#FAD07A', // soft gold
  'Pension':       '#38B2A3', // teal variant
  'NPS':           '#B4C4E8', // periwinkle
  'PPF':           '#FAD07A', // soft gold
  'Bonds':         '#F5B84A', // amber variant
  'REIT':          '#C084FC', // violet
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

  useEffect(() => {
    const handler = () => setShowQU(true);
    window.addEventListener('ww:quickUpdate', handler);
    return () => window.removeEventListener('ww:quickUpdate', handler);
  }, []);

  // ── Data ──────────────────────────────────────────────────────────────────
  const { assets,      updateAsset }      = useAssets(walletId);
  const { accounts,    updateAccount }    = useAccounts(walletId);
  const { investments, updateInvestment } = useInvestments(walletId);
  const { liabilities, updateLiability }  = useLiabilities(walletId);
  const { income }     = useIncome(walletId);
  const { expenses }   = useExpenses(walletId);
  const { goals: rawGoals, goalLinks, accountGoalLinks } = useGoals(walletId);
  const { insurance }  = useInsurance(walletId);

  const allLogs = useLiveQuery(() => db.updateLog.where('wallet_id').equals(walletId).toArray(), [walletId]);
  const rawTxns = useLiveQuery(() => db.investmentTransactions.toArray(), []);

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

  const debtTrendData = useMemo(() => {
    if (!allLogs) return [];
    return buildDebtHistory(allLogs, liabilities, rate, trendPeriod, currentYear);
  }, [allLogs, liabilities, rate, trendPeriod, currentYear]);

  const debtChange = useMemo(() => {
    if (debtTrendData.length < 2) return 0;
    return debtTrendData[debtTrendData.length - 1].totalDebt - debtTrendData[debtTrendData.length - 2].totalDebt;
  }, [debtTrendData]);

  const debtChangePct = useMemo(() => {
    if (debtTrendData.length < 2) return 0;
    const prev = debtTrendData[debtTrendData.length - 2].totalDebt;
    return prev ? (debtChange / prev) * 100 : 0;
  }, [debtTrendData, debtChange]);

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

  // Safety net — aggregate all EmergencyFund goals (supports India + US split)
  const emergencyGoals   = goals.filter(g => g.goal_type === 'EmergencyFund');
  const emergencyGoal    = emergencyGoals.length > 0 ? emergencyGoals[0] : null; // for "no goal" fallback UI
  const emergencyFundINR = emergencyGoals.reduce((s, g) => s + g.currentINR, 0);
  const emergencyTargetINR = emergencyGoals.reduce((s, g) => s + (g.target_amount_inr || 0), 0);
  const emergencyFundPct = emergencyTargetINR > 0
    ? Math.min((emergencyFundINR / emergencyTargetINR) * 100, 100) : 0;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontFamily: FONT, margin: 0, fontSize: 18, fontWeight: 600, color: C.text }}>
            {greeting}, {currentUser?.display_name} 👋
          </h2>
          <p style={{ fontFamily: FONT, margin: '2px 0 0', fontSize: 14, color: C.textSoft }}>
            {new Date().toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('ww:quickUpdate'))}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.primary, color: '#fff', border: 'none', borderRadius: 7, padding: '7px 14px', fontFamily: FONT, fontSize: 13, fontWeight: 500, cursor: 'pointer', letterSpacing: 0.1, flexShrink: 0 }}
        >
          <RefreshCw size={14} />
          Quick Update
        </button>
      </div>

      {/* ── Row 1: Unified Net Worth + right column ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 1.1fr', gap: 16, alignItems: 'stretch' }}>

        {/* Unified Net Worth Card */}
        <div style={{ ...CARD }}>
          {/* Header: label + period toggle */}
          <div style={{ ...PAD, paddingBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 500 }}>Total Net Worth</span>
              <div style={{ display: 'flex', gap: 2, background: C.surfaceAlt, borderRadius: 8, padding: 3 }}>
                {[['thisYear', 'This Year'], ['lastYear', 'Last Year'], ['allTime', 'All Time']].map(([key, label]) => (
                  <button key={key} onClick={() => setTrendPeriod(key)} style={{ fontFamily: FONT, padding: '4px 10px', borderRadius: 6, border: 'none', background: trendPeriod === key ? C.surface : 'transparent', color: trendPeriod === key ? C.text : C.textSoft, fontSize: 12, cursor: 'pointer', fontWeight: trendPeriod === key ? 500 : 400, boxShadow: trendPeriod === key ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {/* Big number */}
            <div style={{ fontFamily: FONT, fontSize: 36, fontWeight: 700, color: C.text, letterSpacing: -1.5, lineHeight: 1 }}>{fmtf(netWorth)}</div>
            {/* Change pill */}
            {allLogs && allLogs.length > 0 && sparkData.length > 1 ? (
              <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: nwChange >= 0 ? C.accentLight : C.dangerLight, color: nwChange >= 0 ? C.accent : C.danger, borderRadius: 99, padding: '3px 10px', fontSize: 12, fontWeight: 600, fontFamily: FONT }}>
                  {nwChange >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                  {Math.abs(nwChangePct).toFixed(1)}%
                </span>
                <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                  {nwChange >= 0 ? '+' : ''}{fmts(Math.abs(nwChange))} vs last month
                </span>
              </div>
            ) : (
              <div style={{ marginTop: 10, fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                Use Quick Update monthly to track trends
              </div>
            )}
          </div>

          {/* Area chart */}
          {allLogs && allLogs.length > 0 && trendData.length > 1 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trendData} margin={{ top: 4, right: 20, bottom: 0, left: 10 }}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={C.indigo} stopOpacity={0.12} />
                    <stop offset="95%" stopColor={C.indigo} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight} vertical={false} />
                <XAxis dataKey="month" tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={scaleFmt} tick={{ fontFamily: FONT, fontSize: 11, fill: C.textSoft }} axisLine={false} tickLine={false} width={48} />
                <Tooltip content={TrendTooltip} />
                <Area type="monotone" dataKey="netWorth" stroke={C.indigo} strokeWidth={2} fill="url(#nwGrad)" dot={false} activeDot={{ r: 4, fill: C.indigo }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontSize: 13, color: C.textSoft, textAlign: 'center', padding: '0 32px' }}>
              Update your values monthly to see your net worth trend here.
            </div>
          )}

          {/* Bottom mini stat tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', borderTop: `1px solid ${C.border}` }}>
            {[
              { label: 'Physical Assets', value: fmts(totalAssets), color: C.text,   Icon: Building2   },
              { label: 'Accounts & Cash', value: fmts(totalAccts),  color: C.text,   Icon: Wallet      },
              { label: 'Investments',     value: fmts(totalInv),    color: C.text,   Icon: TrendingUp  },
              { label: 'Total Debt',      value: fmts(totalLiab),   color: '#c0726f', Icon: Landmark    },
            ].map((tile, i) => (
              <div key={tile.label} style={{ padding: '14px 20px', borderRight: i < 3 ? `1px solid ${C.border}` : 'none' }}>
                <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 500, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <tile.Icon size={12} color={C.textSoft} />
                  {tile.label}
                </div>
                <div style={{ fontFamily: FONT, fontSize: 16, fontWeight: 700, color: tile.color }}>{tile.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right stacked column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Investments Overview — full height */}
          <div style={{ ...CARD, padding: '20px 20px 0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 13, color: C.text, marginBottom: 4 }}>Investment Allocation</div>
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 16 }}>Portfolio by type</div>

            {/* Centered large donut */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ position: 'relative', width: 160, height: 160 }}>
                <PieChart width={160} height={160}>
                  <Pie
                    data={invByType.length ? invByType : [{ name: 'Empty', value: 1, color: C.borderLight }]}
                    cx={80} cy={80} innerRadius={50} outerRadius={72}
                    dataKey="value" stroke="none" paddingAngle={invByType.length > 1 ? 3 : 0}
                  >
                    {(invByType.length ? invByType : [{ color: C.borderLight }]).map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Pie>
                </PieChart>
                <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', pointerEvents: 'none' }}>
                  <div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                    {fmts(totalInv)}
                  </div>
                  <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, marginTop: 2 }}>invested</div>
                </div>
              </div>
            </div>

            {/* Category rows */}
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {invByType.length === 0
                ? <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, padding: '8px 0' }}>No investments</div>
                : invByType.map((seg, i, arr) => (
                    <div key={seg.name} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      fontFamily: FONT, padding: '7px 0',
                      borderBottom: i < arr.length - 1 ? `1px solid ${C.borderLight}` : 'none',
                    }}>
                      <span style={{ fontSize: 12, color: C.textMid, display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ width: 9, height: 9, borderRadius: 2, background: seg.color, display: 'inline-block', flexShrink: 0 }} />
                        {seg.name}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 600, color: C.text }}>
                        {totalInv > 0 ? `${Math.round(seg.value / totalInv * 100)}%` : '0%'}
                      </span>
                    </div>
                  ))
              }
            </div>

            {/* Footer: XIRR + View all */}
            <div style={{ paddingTop: 12, paddingBottom: 16, borderTop: `1px solid ${C.borderLight}`, marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: FONT }}>
                <span style={{ fontSize: 11, color: C.textSoft, marginRight: 6 }}>XIRR</span>
                {portfolioXirr !== null
                  ? <span style={{ fontSize: 13, fontWeight: 700, color: portfolioXirr >= 0 ? C.accent : C.danger }}>
                      {portfolioXirr >= 0 ? '+' : ''}{portfolioXirr}%
                    </span>
                  : <span style={{ fontSize: 12, color: C.textSoft }}>—</span>
                }
              </div>
              <span style={{ fontFamily: FONT, fontSize: 11, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/investments')}>
                View all <ArrowRight size={11} />
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* ── Row 2: Goals Progress + Safety Net & FIRE ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 1.1fr', gap: 16, alignItems: 'start' }}>
      <div style={{ ...CARD, padding: '20px 22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 14, color: C.text }}>Goals Progress</span>
          <span style={{ fontFamily: FONT, fontSize: 12, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>View all <ArrowRight size={12} /></span>
        </div>
        {goals.length === 0 ? (
          <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, textAlign: 'center', padding: '16px 0' }}>
            No goals yet — <span style={{ color: C.primary, cursor: 'pointer' }} onClick={() => navigate('/goals')}>add one</span>
          </div>
        ) : (
          [...goals].sort((a, b) => a.target_year - b.target_year).slice(0, 8).map((g, i, arr) => {
            const pct = Math.min(g.target_amount_inr > 0 ? (g.currentINR / g.target_amount_inr) * 100 : 0, 100);
            const done = pct >= 100;
            return (
              <div key={g.id}
                onClick={() => navigate('/goals', { state: { highlightId: g.id } })}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '14px 0', borderBottom: i < arr.length - 1 ? `1px solid ${C.borderLight}` : 'none', cursor: 'pointer' }}
              >
                {/* Status indicator */}
                <div style={{ flexShrink: 0, marginTop: 1 }}>
                  {done ? (
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="10" r="10" fill={C.accent} />
                      <polyline points="5.5,10.5 8.5,13.5 14.5,7" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="10" r="9" stroke="#d5d5d5" strokeWidth="1.5" />
                    </svg>
                  )}
                </div>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7 }}>
                    <span style={{ fontFamily: FONT, fontSize: 13, fontWeight: 500, color: C.text, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <GoalIcon goal_type={g.goal_type} size={14} />{g.name}
                    </span>
                    <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, whiteSpace: 'nowrap', marginLeft: 16 }}>
                      {fmts(g.currentINR)} / {fmts(g.target_amount_inr)}
                      <span style={{ marginLeft: 12, fontWeight: 600, color: done ? C.accent : C.textMid }}>
                        {pct.toFixed(0)}%
                      </span>
                      <span style={{ marginLeft: 12, color: C.textSoft }}>{g.target_year}</span>
                    </span>
                  </div>
                  <ProgressBar pct={pct} color={C.primary} />
                </div>
              </div>
            );
          })
        )}
      </div>
      {/* Right column: Safety Net + FIRE Progress stacked */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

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
                  {fmts(emergencyFundINR)} of {fmts(emergencyTargetINR)} goal · {emergencyFundPct.toFixed(0)}% funded{emergencyGoals.length > 1 ? ` (${emergencyGoals.length} funds)` : ''}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 5 }}><Shield size={13} /> Term Insurance</span>
              {lifeCover > 0 && (
                <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.accent, background: C.accent + '18', borderRadius: 99, padding: '2px 8px' }}>Covered</span>
              )}
            </div>
            {lifeCover > 0 ? (
              <div style={{ fontFamily: FONT, fontSize: 18, fontWeight: 700, color: C.text }}>{fmts(lifeCover)}</div>
            ) : (
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>No life policies added</div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textMid, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 5 }}><HeartPulse size={13} /> Health Insurance</span>
              {healthCover > 0 && (
                <span style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.accent, background: C.accent + '18', borderRadius: 99, padding: '2px 8px' }}>Covered</span>
              )}
            </div>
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

        {/* FIRE Progress */}
        <div style={{ ...CARD, ...PAD }}>
          <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>FIRE Progress</div>
          {retirementGoal ? (
            <>
              <div style={{ fontFamily: FONT, fontSize: 28, fontWeight: 700, color: C.primary, marginBottom: 4 }}>{firePct.toFixed(0)}%</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginBottom: 12 }}>
                {fmts(retirementGoal.currentINR)} / {fmts(retirementGoal.target_amount_inr)}
              </div>
              <ProgressBar pct={firePct} color={C.primary} />
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 8 }}>
                {retirementGoal.target_year - currentYear}y to retirement
              </div>
            </>
          ) : (
            <>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 4, lineHeight: 1.6 }}>No retirement goal yet</div>
              <div style={{ fontFamily: FONT, fontSize: 12, color: C.primary, marginTop: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/goals')}>
                Set a goal <ArrowRight size={12} />
              </div>
            </>
          )}
        </div>

      </div>{/* end right column */}
      </div>{/* end Row 2 grid */}

      {/* ── Row 3: Income vs Expense + Upcoming Payments + Total Debt ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>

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

        {/* Total Debt tile */}
        <div style={{ ...CARD, padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ fontFamily: FONT, fontSize: 11, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 4 }}>Total Debt</div>
              <div style={{ fontFamily: FONT, fontSize: 22, fontWeight: 700, color: C.text, lineHeight: 1 }}>{fmts(totalLiab)}</div>
            </div>
            {debtTrendData.length >= 2 && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 3,
                background: debtChange <= 0 ? C.accentLight : C.dangerLight,
                color: debtChange <= 0 ? C.accent : C.danger,
                borderRadius: 99, padding: '3px 8px', fontFamily: FONT, fontSize: 11, fontWeight: 600,
              }}>
                {debtChange <= 0 ? <ArrowDown size={11} /> : <ArrowUp size={11} />}
                {Math.abs(debtChangePct).toFixed(1)}%
              </div>
            )}
          </div>
          {debtTrendData.length > 1 ? (
            <ResponsiveContainer width="100%" height={80}>
              <AreaChart data={debtTrendData} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={C.primary} stopOpacity={0.08} />
                    <stop offset="95%" stopColor={C.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="totalDebt" stroke={C.primary} strokeWidth={1.5}
                  fill="url(#debtGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontSize: 11, color: C.textSoft }}>
              Use Quick Update to track debt trend
            </div>
          )}
          <div style={{ paddingTop: 10, borderTop: `1px solid ${C.borderLight}`, display: 'flex', justifyContent: 'flex-end' }}>
            <span style={{ fontFamily: FONT, fontSize: 11, color: C.primary, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }} onClick={() => navigate('/liabilities')}>
              View all <ArrowRight size={11} />
            </span>
          </div>
        </div>

      </div>

      {/* ── Row 5: Retirement Projection Chart ── */}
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
