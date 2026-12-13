import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Database,
  Plus,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatCurrency, formatDateShort, formatMonthLabel } from '../lib/format';
import type { AppView, CurrencyCode, ForecastOutput, TransactionItem } from '../types/finance';

interface DashboardData {
  period: { key: string; startDate: string; endDate: string };
  metrics: {
    totalIncome: number;
    totalExpenses: number;
    currentBalance: number;
    monthlySavings: number;
    savingsPercentage: number;
    expenseGrowthPct: number;
    thisMonthIncome: number;
    thisMonthExpenses: number;
    prevMonthExpenses: number;
    transactionCount: number;
    totalTransactionCount: number;
  };
  healthIndicators: {
    savingsStatus: string;
    budgetAdherencePct: number;
    anomalyCount: number;
    spendingPersona: string;
  };
  monthlyChart: Array<{ month: string; income: number; expenses: number; savings: number }>;
  categoryDistribution: Array<{ category: string; amount: number; sharePct: number }>;
  recentTransactions: TransactionItem[];
  forecast: ForecastOutput;
  budgetsCount: number;
  goalsCount: number;
}

const CHART_COLORS = ['#2563EB', '#0EA5E9', '#16A34A', '#8B5CF6', '#F59E0B', '#EC4899', '#14B8A6'];

interface DashboardViewProps {
  currency: CurrencyCode;
  onNavigate: (view: AppView) => void;
  refreshTrigger: number;
  onDataChanged: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currency,
  onNavigate,
  refreshTrigger,
  onDataChanged,
}) => {
  const [period, setPeriod] = useState<string>('this_month');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ period });
      if (period === 'custom' && customStart && customEnd) {
        params.set('startDate', customStart);
        params.set('endDate', customEnd);
      }
      const res = await authFetch(`/api/dashboard?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (period === 'custom' && (!customStart || !customEnd)) return;
    loadDashboard();
  }, [period, customStart, customEnd, refreshTrigger]);

  const handleLoadSampleDataset = async () => {
    setSeeding(true);
    setError('');
    try {
      const res = await authFetch('/api/demo-seed', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to populate sample dataset');
      onDataChanged();
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample dataset.');
    } finally {
      setSeeding(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-4">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const isEmpty = data.metrics.totalTransactionCount === 0;

  return (
    <div className="space-y-6">
      {/* Toolbar & Date Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {[
            { id: 'this_week', label: 'This week' },
            { id: 'this_month', label: 'This month' },
            { id: 'last_month', label: 'Last month' },
            { id: 'last_3_months', label: 'Last 3 months' },
            { id: 'last_6_months', label: 'Last 6 months' },
            { id: 'custom', label: 'Custom' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === item.id
                  ? 'bg-white dark:bg-slate-800 text-[#101828] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#101828] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Empty State Banner when user has no records yet */}
      {isEmpty && (
        <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-lg font-semibold text-[#101828] dark:text-white">
              Your PostgreSQL ledger is ready
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Every metric on FinSight AI is calculated from your real transactions. Add your first expense or income entry, import a CSV/Excel bank statement, or load a 6-month sample dataset to explore ML clustering, anomaly detection, and forecasting right away.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV / Excel</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSampleDataset}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 text-[#101828] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Populating...' : 'Load 6-Month Sample Dataset'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Income</p>
          <p className="font-mono text-2xl font-semibold text-[#101828] dark:text-white mt-2 tabular-nums">
            {formatCurrency(data.metrics.totalIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            {data.period.startDate} to {data.period.endDate}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Expenses</p>
          <p className="font-mono text-2xl font-semibold text-[#101828] dark:text-white mt-2 tabular-nums">
            {formatCurrency(data.metrics.totalExpenses, currency)}
          </p>
          <div className="flex items-center gap-1 text-xs mt-1.5">
            {data.metrics.expenseGrowthPct > 0 ? (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-medium">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{data.metrics.expenseGrowthPct}% vs last month
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-[#16A34A] font-medium">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {data.metrics.expenseGrowthPct}% vs last month
              </span>
            )}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current Balance</p>
          <p className="font-mono text-2xl font-semibold text-[#101828] dark:text-white mt-2 tabular-nums">
            {formatCurrency(data.metrics.currentBalance, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Net cumulative ledger balance
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Period Savings</p>
          <p
            className={`font-mono text-2xl font-semibold mt-2 tabular-nums ${
              data.metrics.monthlySavings >= 0
                ? 'text-[#16A34A]'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrency(data.metrics.monthlySavings, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            Savings rate: {data.metrics.savingsPercentage}%
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Financial Health</p>
          <p className="font-display text-lg font-semibold text-[#101828] dark:text-white mt-2">
            {data.healthIndicators.savingsStatus}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 truncate">
            {data.healthIndicators.spendingPersona}
          </p>
        </div>
      </div>

      {/* Health Indicators Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Budget Adherence</p>
            <p className="font-mono text-base font-semibold text-[#101828] dark:text-white mt-0.5 tabular-nums">
              {data.healthIndicators.budgetAdherencePct}% within limits
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Manage
          </button>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Unusual Transactions (ML)</p>
            <p className="font-mono text-base font-semibold text-[#101828] dark:text-white mt-0.5 tabular-nums">
              {data.healthIndicators.anomalyCount} flagged for review
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Inspect
          </button>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Forecast ({data.forecast.targetMonth})
            </p>
            <p className="font-mono text-base font-semibold text-[#101828] dark:text-white mt-0.5 tabular-nums">
              {data.forecast.insufficientData
                ? 'Need 2+ months'
                : formatCurrency(data.forecast.predictedTotal, currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('forecasting')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Forecast
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
                Income vs Expenses
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Monthly cash flow computed from PostgreSQL records
              </p>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              aria-label="Refresh charts"
              className="p-2 text-slate-400 hover:text-[#101828] dark:hover:text-white rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {data.monthlyChart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No monthly transaction history yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                  <XAxis
                    dataKey="month"
                    tickFormatter={formatMonthLabel}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                  />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                    labelFormatter={(label) => formatMonthLabel(String(label))}
                  />
                  <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
              Category Distribution
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Expense share across active categories
            </p>
          </div>

          {data.categoryDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No categorized expenses in this period.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categoryDistribution}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {data.categoryDistribution.map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {data.categoryDistribution.map((cat, idx) => (
                  <div key={cat.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="truncate text-slate-700 dark:text-slate-300">{cat.category}</span>
                    </div>
                    <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums shrink-0 ml-2">
                      {cat.sharePct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Spending & Savings Trend */}
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
            Monthly Spending & Net Savings Trajectory
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track outflow stability and net savings retention over time
          </p>
        </div>

        {data.monthlyChart.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-slate-400">
            Add transactions across months to visualize your spending trend.
          </div>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthLabel}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  labelFormatter={(label) => formatMonthLabel(String(label))}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#2563EB"
                  fill="#2563EB"
                  fillOpacity={0.14}
                />
                <Area
                  type="monotone"
                  dataKey="savings"
                  name="Net Savings"
                  stroke="#16A34A"
                  fill="#16A34A"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Transactions Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
              Recent Transactions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest entries in selected timeframe
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            View all transactions
          </button>
        </div>

        {data.recentTransactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No transactions recorded for this date filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Description</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  <th className="text-left font-medium px-4 py-3">Method</th>
                  <th className="text-right font-medium px-6 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap font-mono">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="px-4 py-3 text-[#101828] dark:text-slate-100 font-medium">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-xs">{tx.description}</span>
                        {tx.isAnomaly && (
                          <span
                            title={tx.anomalyReason}
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Unusual
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {tx.category}
                      {tx.confidenceScore > 0 && (
                        <span className="text-slate-400 ml-1.5 font-mono">
                          · {Math.round(tx.confidenceScore * 100)}%
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-[#16A34A]'
                          : 'text-[#101828] dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
