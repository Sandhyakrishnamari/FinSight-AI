import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BrainCircuit, Plus, RefreshCw, ShieldAlert, Trash2, TrendingUp } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatCurrency, formatDateShort, formatMonthLabel } from '../lib/format';
import type {
  CategoryItem,
  ClassifierEvaluation,
  CurrencyCode,
  ForecastOutput,
  SpendingClusterResult,
  TransactionItem,
} from '../types/finance';

interface MlAnalysisResponse {
  clusters: SpendingClusterResult;
  forecast: ForecastOutput;
  anomalies: Array<{
    id: number;
    description: string;
    amount: number;
    category: string;
    date: string;
    paymentMethod: string;
    anomalyScore: number;
    anomalyReason: string;
  }>;
  evaluation: ClassifierEvaluation;
  userTrainingSamples: Array<{
    id: number;
    description: string;
    category: string;
    txType: string;
    source: string;
  }>;
}

const COLORS = ['#2563EB', '#16A34A', '#0EA5E9', '#8B5CF6', '#F59E0B', '#EC4899'];

export const AnalyticsView: React.FC<{ currency: CurrencyCode }> = ({ currency }) => {
  const [txs, setTxs] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/transactions');
        const json = await res.json();
        if (res.ok) setTxs(json.transactions || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading analytics...</div>;

  if (txs.length === 0) {
    return (
      <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
        <h2 className="font-display text-lg font-semibold text-[#101828] dark:text-white">
          No analytics data yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Add or import transactions to inspect category trends, payment method distribution, and savings velocity.
        </p>
      </div>
    );
  }

  const expenses = txs.filter((t) => t.type === 'expense');
  const byCategory = new Map<string, number>();
  const byMethod = new Map<string, number>();
  const byMonth = new Map<string, { month: string; income: number; expense: number; savings: number }>();

  for (const t of txs) {
    const m = t.date.slice(0, 7);
    if (!byMonth.has(m)) byMonth.set(m, { month: m, income: 0, expense: 0, savings: 0 });
    const mr = byMonth.get(m)!;
    if (t.type === 'income') mr.income += t.amount;
    else {
      mr.expense += t.amount;
      byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
      byMethod.set(t.paymentMethod, (byMethod.get(t.paymentMethod) ?? 0) + t.amount);
    }
    mr.savings = mr.income - mr.expense;
  }

  const monthlyData = Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
  const categoryData = Array.from(byCategory.entries())
    .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value);
  const methodData = Array.from(byMethod.entries())
    .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
          Financial Analytics
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Deep-dive cash flow, category concentration, and payment channel metrics
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
            Monthly Cash Flow & Savings Velocity
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                <XAxis dataKey="month" tickFormatter={formatMonthLabel} tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0), currency)}
                  labelFormatter={(l) => formatMonthLabel(String(l))}
                />
                <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="savings" name="Net Savings" stroke="#0F172A" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
            Payment Method Split
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={methodData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
                  {methodData.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), currency)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
          Category Expenditure Ranking ({expenses.length} expense records)
        </h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} layout="vertical" margin={{ left: 32 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
              <XAxis type="number" tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: '#64748B' }} />
              <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0), currency)} />
              <Bar dataKey="value" name="Spent" fill="#2563EB" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export const ForecastingView: React.FC<{ currency: CurrencyCode }> = ({ currency }) => {
  const [forecast, setForecast] = useState<ForecastOutput | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await authFetch('/api/ml/analysis');
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to compute spending forecast');
        setForecast(json.forecast);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load expense forecast.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading && !forecast) {
    return <div className="p-8 text-sm text-slate-500">Computing time-series spending forecast...</div>;
  }

  if (error || !forecast) {
    return <div className="p-6 text-sm text-red-600">{error || 'Forecast unavailable'}</div>;
  }

  const forecastChartData = [
    ...forecast.historicalSeries.map((h) => ({
      month: h.month,
      actual: h.actual,
      trend: h.trend,
      predicted: null as number | null,
    })),
    ...(forecast.insufficientData
      ? []
      : [
          {
            month: forecast.targetMonth,
            actual: null as number | null,
            trend: forecast.predictedTotal,
            predicted: forecast.predictedTotal,
          },
        ]),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
          Predictive Expense Forecasting
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Hybrid Ordinary Least Squares (OLS) linear trend and Exponential Smoothing (alpha = 0.45) over historical monthly outflows
        </p>
      </div>

      {!forecast.insufficientData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Projected Spend ({formatMonthLabel(forecast.targetMonth)})
            </p>
            <p className="font-mono text-2xl font-bold text-[#101828] dark:text-white mt-1.5 tabular-nums">
              {formatCurrency(forecast.predictedTotal, currency)}
            </p>
            <p className="text-xs text-slate-400 font-mono mt-1">
              Range: {formatCurrency(forecast.lowerBound, currency)} – {formatCurrency(forecast.upperBound, currency)}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Projected Income</p>
            <p className="font-mono text-2xl font-bold text-[#101828] dark:text-white mt-1.5 tabular-nums">
              {formatCurrency(forecast.predictedIncome, currency)}
            </p>
            <p className="text-xs text-slate-400 mt-1">Mean of active income months</p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Expected Net Savings</p>
            <p
              className={`font-mono text-2xl font-bold mt-1.5 tabular-nums ${
                forecast.predictedSavings >= 0 ? 'text-[#16A34A]' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCurrency(forecast.predictedSavings, currency)}
            </p>
            <p className="text-xs text-slate-400 mt-1">Projected income minus expenses</p>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Model Confidence</p>
            <p className="font-mono text-2xl font-bold text-[#2563EB] mt-1.5 tabular-nums">
              {Math.round(forecast.confidence * 100)}%
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Based on {forecast.historicalMonthsCount} historical months
            </p>
          </div>
        </div>
      )}

      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex items-center gap-2 text-[#16A34A] text-xs font-semibold">
          <TrendingUp className="w-4 h-4" />
          <span>Historical Monthly Expenses vs {formatMonthLabel(forecast.targetMonth)} Projection</span>
        </div>

        {forecast.insufficientData ? (
          <div className="p-6 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-600 dark:text-slate-300 space-y-1">
            <p className="font-semibold text-[#101828] dark:text-white">
              Insufficient Historical Data for Time-Series Forecasting
            </p>
            <p>
              At least 2 distinct months of historical transactions are required to estimate an OLS regression trend and confidence interval. Currently found {forecast.historicalMonthsCount} month(s).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                  <XAxis dataKey="month" tickFormatter={formatMonthLabel} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(v) => formatCurrency(Number(v ?? 0), currency)}
                    labelFormatter={(l) => formatMonthLabel(String(l))}
                  />
                  <Bar dataKey="actual" name="Historical Spend" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="predicted" name="Forecasted Spend" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="trend" name="OLS Trend" stroke="#F59E0B" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="lg:col-span-5 overflow-y-auto max-h-72 border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500">
                  <tr>
                    <th className="text-left px-3 py-2.5">Category</th>
                    <th className="text-right px-3 py-2.5">Last Month</th>
                    <th className="text-right px-3 py-2.5">Predicted</th>
                    <th className="text-right px-3 py-2.5">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {forecast.categoryBreakdown.map((c) => (
                    <tr key={c.category}>
                      <td className="px-3 py-2.5 font-medium text-[#101828] dark:text-slate-200">
                        {c.category}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-500">
                        {formatCurrency(c.lastMonth, currency)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {formatCurrency(c.predicted, currency)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                          c.changePct > 0 ? 'text-amber-600' : 'text-[#16A34A]'
                        }`}
                      >
                        {c.changePct > 0 ? `+${c.changePct}%` : `${c.changePct}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const AiInsightsView: React.FC<{ currency: CurrencyCode; categories: CategoryItem[] }> = ({
  currency,
  categories,
}) => {
  const [analysis, setAnalysis] = useState<MlAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sampleDesc, setSampleDesc] = useState('');
  const [sampleCat, setSampleCat] = useState('Food & Dining');
  const [sampleType, setSampleType] = useState<'expense' | 'income'>('expense');
  const [addingSample, setAddingSample] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [retrainNotice, setRetrainNotice] = useState('');

  const loadAnalysis = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/ml/analysis');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to run ML pipeline');
      setAnalysis(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ML analysis.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
  }, []);

  const handleAddSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sampleDesc.trim()) return;
    setAddingSample(true);
    try {
      const res = await authFetch('/api/ml/training-samples', {
        method: 'POST',
        body: JSON.stringify({
          description: sampleDesc.trim(),
          category: sampleCat,
          txType: sampleType,
        }),
      });
      if (res.ok) {
        setSampleDesc('');
        await loadAnalysis();
      }
    } finally {
      setAddingSample(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    setRetrainNotice('');
    try {
      const res = await authFetch('/api/ml/retrain', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Retraining failed');
      setRetrainNotice(
        `Retrained TF-IDF + Multinomial Naive Bayes on ${json.evaluation.totalSamples} samples (${json.userSamplesCount} user corrections). 5-fold CV accuracy: ${(json.evaluation.accuracy * 100).toFixed(1)}%.`,
      );
      await loadAnalysis();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to retrain model.');
    } finally {
      setRetraining(false);
    }
  };

  const handleDeleteSample = async (id: number) => {
    await authFetch(`/api/ml/training-samples/${id}`, { method: 'DELETE' });
    await loadAnalysis();
  };

  if (loading && !analysis) {
    return <div className="p-8 text-sm text-slate-500">Running ML models on your PostgreSQL ledger...</div>;
  }

  if (error || !analysis) {
    return <div className="p-6 text-sm text-red-600">{error || 'ML analysis unavailable'}</div>;
  }

  const clusterChartData = [
    { metric: 'Food Share', pct: analysis.clusters.featureVector.foodShare },
    { metric: 'Shopping', pct: analysis.clusters.featureVector.shoppingShare },
    { metric: 'Transport', pct: analysis.clusters.featureVector.transportShare },
    { metric: 'Essentials', pct: analysis.clusters.featureVector.essentialShare },
    { metric: 'Savings Rate', pct: Math.max(0, analysis.clusters.featureVector.savingsRate) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
          AI & Machine Learning Insights
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          K-Means behavioral clustering, Isolation Forest unusual transaction detection, and explicit Naive Bayes retraining evaluation
        </p>
      </div>

      {/* K-Means Spending Clustering */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-[#2563EB] text-xs font-semibold">
            <BrainCircuit className="w-4 h-4" />
            <span>K-Means Spending Persona</span>
          </div>
          <h3 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            {analysis.clusters.personaName}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {analysis.clusters.personaDescription}
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cluster Separation (Silhouette Est.)</span>
            <span className="font-mono font-semibold text-[#101828] dark:text-white">
              {analysis.clusters.silhouetteEstimate}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h4 className="font-display text-sm font-semibold text-[#101828] dark:text-white mb-4">
            Behavioral Allocation Vector (%)
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clusterChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip formatter={(v) => `${Number(v ?? 0)}%`} />
                <Bar dataKey="pct" name="Share %" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Isolation Forest Unusual Transaction Detection */}
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold mb-1">
              <ShieldAlert className="w-4 h-4" />
              <span>Isolation Forest Anomaly Detection (64 Trees)</span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#101828] dark:text-white">
              Unusual Transactions Flagged for Review ({analysis.anomalies.length})
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Statistical outlier detection only — flagged items are unusual amounts, not confirmed fraud.
          </p>
        </div>

        {analysis.anomalies.length === 0 ? (
          <div className="p-6 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-sm text-slate-500 dark:text-slate-400">
            No unusual spending outliers detected across your transaction history.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {analysis.anomalies.map((a) => (
              <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-semibold text-sm text-[#101828] dark:text-white">
                      {a.description}
                    </span>
                    <span className="text-xs text-slate-400">
                      · {a.category} · {formatDateShort(a.date)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{a.anomalyReason}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-base font-bold text-[#101828] dark:text-white tabular-nums">
                    {formatCurrency(a.amount, currency)}
                  </p>
                  <p className="text-xs font-mono text-amber-600 dark:text-amber-400">
                    Score: {a.anomalyScore.toFixed(3)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Model Evaluation, Retraining & Training Dataset Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
                Auto-Categorization Model Evaluation ({analysis.evaluation.folds}-Fold CV)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                TF-IDF + Multinomial Naive Bayes evaluated across {analysis.evaluation.totalSamples} labeled records
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right font-mono text-xs">
                <div className="font-semibold text-[#16A34A]">
                  Accuracy: {(analysis.evaluation.accuracy * 100).toFixed(1)}%
                </div>
                <div className="text-slate-500">
                  Macro-F1: {(analysis.evaluation.macroF1 * 100).toFixed(1)}%
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetrain}
                disabled={retraining}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#101828] dark:text-white rounded-lg cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
                <span>{retraining ? 'Retraining...' : 'Retrain & Evaluate'}</span>
              </button>
            </div>
          </div>

          {retrainNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {retrainNotice}
            </div>
          )}

          <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500">
                <tr>
                  <th className="text-left px-3 py-2">Category</th>
                  <th className="text-right px-3 py-2">Precision</th>
                  <th className="text-right px-3 py-2">Recall</th>
                  <th className="text-right px-3 py-2">F1</th>
                  <th className="text-right px-3 py-2">Samples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analysis.evaluation.perCategory.map((row) => (
                  <tr key={row.category}>
                    <td className="px-3 py-2 font-medium text-[#101828] dark:text-slate-200">
                      {row.category}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{row.precision.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono">{row.recall.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono">{row.f1.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-mono">{row.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
              Training Dataset Corrections
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Corrected descriptions saved in PostgreSQL are incorporated when you retrain the classifier.
            </p>
          </div>

          <form onSubmit={handleAddSample} className="space-y-3">
            <input
              type="text"
              required
              value={sampleDesc}
              onChange={(e) => setSampleDesc(e.target.value)}
              placeholder="Merchant description (e.g., Blue Tokai Coffee)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value as 'expense' | 'income')}
                className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <select
                value={sampleCat}
                onChange={(e) => setSampleCat(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
              >
                {categories
                  .filter((c) => c.type === sampleType)
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={addingSample}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addingSample ? 'Adding...' : 'Save Training Example'}</span>
            </button>
          </form>

          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {analysis.userTrainingSamples.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                No custom training overrides yet. Manual transaction category corrections also appear here automatically.
              </p>
            ) : (
              analysis.userTrainingSamples.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between text-xs gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-[#101828] dark:text-slate-200 truncate">
                      {s.description}
                    </p>
                    <p className="text-slate-400">
                      {s.category} · {s.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSample(s.id)}
                    aria-label="Remove training sample"
                    className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
