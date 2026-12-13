import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatCurrency, formatCurrencyExact, formatDateShort, formatMonthLabel } from '../lib/format';
import type {
  AnnualReportData,
  BudgetItem,
  CategoryItem,
  CurrencyCode,
  NotificationItem,
  SavingsContributionItem,
  SavingsGoalItem,
  TransactionItem,
  UserProfile,
} from '../types/finance';

// ============================================================================
// Budgets View
// ============================================================================

export const BudgetsView: React.FC<{
  currency: CurrencyCode;
  categories: CategoryItem[];
  onDataChanged: () => void;
}> = ({ currency, categories, onDataChanged }) => {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [category, setCategory] = useState('Food & Dining');
  const [limit, setLimit] = useState('');
  const [threshold, setThreshold] = useState('80');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/budgets?month=${month}`);
      const json = await res.json();
      if (res.ok) setBudgets(json.budgets || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [month]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/budgets', {
        method: 'POST',
        body: JSON.stringify({
          category,
          monthlyLimit: Number(limit),
          month,
          alertThreshold: Number(threshold),
        }),
      });
      if (res.ok) {
        setLimit('');
        onDataChanged();
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/budgets/${id}`, { method: 'DELETE' });
    onDataChanged();
    await load();
  };

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            Budget Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Set monthly category spending limits with automated threshold notifications
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
        />
      </div>

      <form
        onSubmit={handleSave}
        className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          >
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Monthly Limit ({currency})
          </label>
          <input
            type="number"
            required
            min="1"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="10000"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Alert Threshold (%)
          </label>
          <input
            type="number"
            min="10"
            max="100"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Set Budget'}</span>
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading budgets...</p>
      ) : budgets.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          No budgets defined for {formatMonthLabel(month)}. Create one above to monitor spending limits.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b) => {
            const pct = b.monthlyLimit > 0 ? Math.min(100, (b.spent / b.monthlyLimit) * 100) : 0;
            const over = b.spent > b.monthlyLimit;
            const warn = pct >= b.alertThreshold && !over;
            return (
              <div
                key={b.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#101828] dark:text-white">
                      {b.category}
                    </h3>
                    <p className="text-xs text-slate-400">Alert at {b.alertThreshold}%</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    aria-label="Delete budget"
                    className="p-1.5 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      over ? 'bg-red-600' : warn ? 'bg-amber-500' : 'bg-[#16A34A]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#101828] dark:text-slate-200">
                    Spent: {formatCurrency(b.spent, currency)}
                  </span>
                  <span className="text-slate-500">
                    Limit: {formatCurrency(b.monthlyLimit, currency)} ({pct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Savings Goals View (with Contribution Ledger & Pace Insights)
// ============================================================================

function computeMonthlyPace(goal: SavingsGoalItem): { remaining: number; monthsLeft: number; monthlyRequired: number } {
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const now = new Date();
  const target = new Date(goal.deadline);
  if (Number.isNaN(target.getTime())) {
    return { remaining, monthsLeft: 1, monthlyRequired: remaining };
  }
  const diffDays = Math.max(1, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const monthsLeft = Math.max(1, Math.ceil(diffDays / 30));
  return {
    remaining,
    monthsLeft,
    monthlyRequired: remaining / monthsLeft,
  };
}

export const SavingsGoalsView: React.FC<{
  currency: CurrencyCode;
  onDataChanged: () => void;
}> = ({ currency, onDataChanged }) => {
  const [goals, setGoals] = useState<SavingsGoalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('0');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState('General');
  const [saving, setSaving] = useState(false);

  const [customAmounts, setCustomAmounts] = useState<Record<number, string>>({});
  const [customNotes, setCustomNotes] = useState<Record<number, string>>({});
  const [expandedGoalId, setExpandedGoalId] = useState<number | null>(null);
  const [contributionsMap, setContributionsMap] = useState<Record<number, SavingsContributionItem[]>>({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/goals');
      const json = await res.json();
      if (res.ok) setGoals(json.goals || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const loadContributions = async (goalId: number) => {
    const res = await authFetch(`/api/goals/${goalId}/contributions`);
    const json = await res.json();
    if (res.ok) {
      setContributionsMap((prev) => ({ ...prev, [goalId]: json.contributions || [] }));
    }
  };

  const toggleHistory = async (goalId: number) => {
    if (expandedGoalId === goalId) {
      setExpandedGoalId(null);
      return;
    }
    setExpandedGoalId(goalId);
    await loadContributions(goalId);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/goals', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          targetAmount: Number(target),
          currentAmount: Number(current || 0),
          deadline,
          category,
        }),
      });
      if (res.ok) {
        setTitle('');
        setTarget('');
        setCurrent('0');
        setDeadline('');
        onDataChanged();
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const addContribution = async (goalId: number, amount: number, note = '') => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const res = await authFetch(`/api/goals/${goalId}/contributions`, {
      method: 'POST',
      body: JSON.stringify({ amount, note }),
    });
    if (res.ok) {
      setCustomAmounts((prev) => ({ ...prev, [goalId]: '' }));
      setCustomNotes((prev) => ({ ...prev, [goalId]: '' }));
      onDataChanged();
      await load();
      if (expandedGoalId === goalId) {
        await loadContributions(goalId);
      }
    }
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/goals/${id}`, { method: 'DELETE' });
    onDataChanged();
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
          Savings Goals
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Track target milestones, record contributions, and monitor required monthly saving pace
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Goal Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Buy a laptop"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Target Amount
          </label>
          <input
            type="number"
            required
            min="1"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="70000"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Saved So Far
          </label>
          <input
            type="number"
            min="0"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            placeholder="25000"
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Target Date
          </label>
          <input
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
        >
          <Target className="w-3.5 h-3.5" />
          <span>{saving ? 'Creating...' : 'Create Goal'}</span>
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading savings goals...</p>
      ) : goals.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          No savings goals yet. Create your first milestone above.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
            const completed = g.status === 'completed' || pct >= 100;
            const pace = computeMonthlyPace(g);
            const isExpanded = expandedGoalId === g.id;
            const history = contributionsMap[g.id] || [];

            return (
              <div
                key={g.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white">
                      {g.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Deadline: {formatDateShort(g.deadline)} · {completed ? 'Completed' : 'In Progress'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(g.id)}
                    aria-label="Delete goal"
                    className="p-1.5 text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${completed ? 'bg-[#16A34A]' : 'bg-[#2563EB]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-[#101828] dark:text-slate-200">
                      {formatCurrency(g.currentAmount, currency)} / {formatCurrency(g.targetAmount, currency)}
                    </span>
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  {!completed && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pace insight: save <span className="font-mono font-semibold text-[#101828] dark:text-slate-200">{formatCurrency(pace.monthlyRequired, currency)}/mo</span> over {pace.monthsLeft} month(s) to reach target.
                    </p>
                  )}
                </div>

                {!completed && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {[1000, 5000].map((inc) => (
                        <button
                          key={inc}
                          type="button"
                          onClick={() => addContribution(g.id, inc, 'Quick deposit')}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                        >
                          + {formatCurrency(inc, currency)}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        placeholder="Custom amount"
                        value={customAmounts[g.id] || ''}
                        onChange={(e) =>
                          setCustomAmounts((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        className="w-32 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder="Note (optional)"
                        value={customNotes[g.id] || ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addContribution(g.id, Number(customAmounts[g.id] || 0), customNotes[g.id] || '')
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleHistory(g.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#101828] dark:hover:text-white cursor-pointer"
                  >
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    <span>Contribution History</span>
                  </button>

                  {isExpanded && (
                    <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto text-xs">
                      {history.length === 0 ? (
                        <p className="text-slate-400">No deposits recorded yet.</p>
                      ) : (
                        history.map((c) => (
                          <div key={c.id} className="flex items-center justify-between py-1">
                            <span className="text-slate-600 dark:text-slate-300">
                              {c.note || 'Contribution'} · {new Date(c.contributedAt).toLocaleDateString()}
                            </span>
                            <span className="font-mono font-semibold text-[#16A34A]">
                              +{formatCurrency(c.amount, currency)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Monthly & Annual Reports View (with PDF & CSV export + Gemini Summary)
// ============================================================================

interface MonthlyReportData {
  month: string;
  prevMonth: string;
  currency: CurrencyCode;
  totalIncome: number;
  totalExpenses: number;
  totalSavings: number;
  prevMonthExpenses: number;
  monthOverMonthChangePct: number;
  highestCategory: { category: string; amount: number; sharePct: number } | null;
  categoryBreakdown: Array<{ category: string; amount: number; sharePct: number }>;
  unusualTransactions: Array<{
    id: number;
    description: string;
    amount: number;
    category: string;
    date: string;
    anomalyScore: number;
  }>;
  transactions: TransactionItem[];
  aiSummary: string;
}

export const ReportsView: React.FC<{ currency: CurrencyCode }> = ({ currency }) => {
  const [reportMode, setReportMode] = useState<'monthly' | 'annual'>('monthly');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReportData | null>(null);
  const [annualReport, setAnnualReport] = useState<AnnualReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadReport = async (includeAi = false) => {
    if (includeAi) setGeneratingAi(true);
    else setLoading(true);
    try {
      if (reportMode === 'monthly') {
        const res = await authFetch(`/api/reports/monthly?month=${month}&includeAi=${includeAi}`);
        const json = await res.json();
        if (res.ok) setMonthlyReport(json.report);
      } else {
        const res = await authFetch(`/api/reports/annual?year=${year}&includeAi=${includeAi}`);
        const json = await res.json();
        if (res.ok) setAnnualReport(json.report);
      }
    } finally {
      setLoading(false);
      setGeneratingAi(false);
    }
  };

  useEffect(() => {
    loadReport(false);
  }, [reportMode, month, year]);

  const activeReport = reportMode === 'monthly' ? monthlyReport : annualReport;

  const exportCsv = () => {
    if (!activeReport) return;
    const headers = ['Date', 'Description', 'Type', 'Category', 'Payment Method', 'Amount', 'Unusual'];
    const lines = [
      headers.join(','),
      ...activeReport.transactions.map((t) =>
        [
          t.date,
          `"${t.description.replace(/"/g, '""')}"`,
          t.type,
          `"${t.category}"`,
          `"${t.paymentMethod}"`,
          t.amount.toFixed(2),
          t.isAnomaly ? 'Yes' : 'No',
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      reportMode === 'monthly'
        ? `FinSight_Monthly_Report_${month}.csv`
        : `FinSight_Annual_Report_${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!activeReport) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    const title =
      reportMode === 'monthly'
        ? `FinSight AI — Monthly Report (${formatMonthLabel(month)})`
        : `FinSight AI — Annual Financial Report (${year})`;
    doc.text(title, 14, 20);
    doc.setFontSize(10);
    doc.text(
      `Income: ${formatCurrencyExact(activeReport.totalIncome, currency)}  |  Expenses: ${formatCurrencyExact(activeReport.totalExpenses, currency)}  |  Savings: ${formatCurrencyExact(activeReport.totalSavings, currency)}`,
      14,
      30,
    );

    if (activeReport.aiSummary) {
      doc.setFontSize(11);
      doc.text('AI Financial Summary:', 14, 42);
      doc.setFontSize(9);
      const split = doc.splitTextToSize(activeReport.aiSummary, 180);
      doc.text(split, 14, 48);
    }

    autoTable(doc, {
      startY: activeReport.aiSummary ? 95 : 40,
      head: [['Category', 'Amount', 'Share %']],
      body: activeReport.categoryBreakdown.map((c) => [
        c.category,
        formatCurrencyExact(c.amount, currency),
        `${c.sharePct}%`,
      ]),
    });

    doc.save(
      reportMode === 'monthly'
        ? `FinSight_Monthly_Report_${month}.pdf`
        : `FinSight_Annual_Report_${year}.pdf`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            Financial Statements & Reports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate Monthly or Annual AI executive summaries and export verified PDF or CSV statements
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(['monthly', 'annual'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setReportMode(m)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                  reportMode === m
                    ? 'bg-white dark:bg-slate-800 text-[#101828] dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {reportMode === 'monthly' ? (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
            />
          ) : (
            <input
              type="number"
              min="2000"
              max="2099"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-24 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
            />
          )}

          <button
            type="button"
            onClick={exportCsv}
            disabled={!activeReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={!activeReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {loading || !activeReport ? (
        <p className="text-sm text-slate-500">Generating financial statement...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Income</p>
              <p className="font-mono text-xl font-bold text-[#101828] dark:text-white mt-1 tabular-nums">
                {formatCurrency(activeReport.totalIncome, currency)}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Expenditure</p>
              <p className="font-mono text-xl font-bold text-[#101828] dark:text-white mt-1 tabular-nums">
                {formatCurrency(activeReport.totalExpenses, currency)}
              </p>
              {reportMode === 'monthly' && monthlyReport && (
                <p className="text-xs text-slate-400 mt-1">
                  {monthlyReport.monthOverMonthChangePct >= 0 ? '+' : ''}
                  {monthlyReport.monthOverMonthChangePct}% vs {formatMonthLabel(monthlyReport.prevMonth)}
                </p>
              )}
              {reportMode === 'annual' && annualReport?.peakSpendingMonth && (
                <p className="text-xs text-slate-400 mt-1">
                  Peak: {formatMonthLabel(annualReport.peakSpendingMonth.month)}
                </p>
              )}
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Net Savings</p>
              <p className="font-mono text-xl font-bold text-[#16A34A] mt-1 tabular-nums">
                {formatCurrency(activeReport.totalSavings, currency)}
              </p>
              {reportMode === 'annual' && annualReport && (
                <p className="text-xs text-slate-400 mt-1 font-mono">
                  Savings rate: {annualReport.savingsRatePct}%
                </p>
              )}
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Highest Category</p>
              <p className="font-display text-base font-bold text-[#101828] dark:text-white mt-1">
                {activeReport.highestCategory ? activeReport.highestCategory.category : 'None'}
              </p>
              {activeReport.highestCategory && (
                <p className="text-xs font-mono text-slate-400 mt-1">
                  {formatCurrency(activeReport.highestCategory.amount, currency)} ({activeReport.highestCategory.sharePct}%)
                </p>
              )}
            </div>
          </div>

          {reportMode === 'annual' && annualReport && (
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
                12-Month Cash Flow Breakdown ({year})
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={annualReport.monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.4} />
                    <XAxis dataKey="month" tickFormatter={formatMonthLabel} tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(v) => formatCurrency(Number(v ?? 0), currency)}
                      labelFormatter={(l) => formatMonthLabel(String(l))}
                    />
                    <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-[#2563EB] text-sm font-semibold">
                <Sparkles className="w-4 h-4" />
                <span>
                  {reportMode === 'monthly'
                    ? 'AI-Generated Monthly Financial Summary'
                    : `AI-Generated Annual Executive Summary (${year})`}
                </span>
              </div>
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => loadReport(true)}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {generatingAi ? 'Generating Summary...' : 'Generate AI Summary'}
              </button>
            </div>
            {activeReport.aiSummary ? (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {activeReport.aiSummary}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click "Generate AI Summary" to create a grounded Gemini executive summary for{' '}
                {reportMode === 'monthly' ? formatMonthLabel(month) : year} (included in PDF exports).
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
                Category Breakdown
              </h3>
              {activeReport.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No expenses recorded for {reportMode === 'monthly' ? formatMonthLabel(month) : year}.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {activeReport.categoryBreakdown.map((c) => (
                    <div key={c.category} className="py-2.5 flex items-center justify-between">
                      <span className="font-medium text-[#101828] dark:text-slate-200">{c.category}</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(c.amount, currency)} · {c.sharePct}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
                Unusual Transactions ({activeReport.unusualTransactions.length})
              </h3>
              {activeReport.unusualTransactions.length === 0 ? (
                <p className="text-xs text-slate-400">No anomalous transactions flagged in this period.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {activeReport.unusualTransactions.map((u) => (
                    <div key={u.id} className="py-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        <span>{u.description}</span>
                      </div>
                      <span className="font-mono font-semibold">{formatCurrency(u.amount, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// Notifications View
// ============================================================================

export const NotificationsView: React.FC<{ onDataChanged: () => void }> = ({ onDataChanged }) => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/notifications');
      const json = await res.json();
      if (res.ok) setItems(json.notifications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await authFetch('/api/notifications/read', { method: 'POST', body: JSON.stringify({}) });
    onDataChanged();
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            Notifications & Alerts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time anomaly flags, budget warnings, and savings goal completions
          </p>
        </div>
        {items.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading alerts...</p>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-500">No notifications yet.</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-70' : 'bg-blue-50/30 dark:bg-blue-950/20'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#101828] dark:text-white">{n.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
              </div>
              <span className="text-xs text-slate-400 font-mono whitespace-nowrap">
                {new Date(n.createdAt).toLocaleDateString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================================
// User Profile & Settings Views
// ============================================================================

export const ProfileSettingsView: React.FC<{
  mode: 'profile' | 'settings';
  profile: UserProfile;
  darkMode: boolean;
  onToggleTheme: () => void;
  onProfileUpdated: (p: UserProfile) => void;
}> = ({ mode, profile, darkMode, onToggleTheme, onProfileUpdated }) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [incomeTarget, setIncomeTarget] = useState(profile.monthlyIncomeTarget);
  const [emailAlerts, setEmailAlerts] = useState(profile.emailAlerts);
  const [anomalyAlerts, setAnomalyAlerts] = useState(profile.anomalyAlerts);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          currency,
          monthlyIncomeTarget: Number(incomeTarget || 0),
          themePreference: darkMode ? 'dark' : 'light',
          emailAlerts,
          anomalyAlerts,
        }),
      });
      const json = await res.json();
      if (res.ok && json.profile) {
        onProfileUpdated(json.profile);
        setSavedMsg('Preferences saved to PostgreSQL.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
          {mode === 'profile' ? 'User Profile' : 'Workspace Settings'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {mode === 'profile'
            ? 'Manage your authenticated account identity and profile details'
            : 'Configure currency, appearance theme, and alert preferences'}
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {savedMsg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
      >
        {mode === 'profile' ? (
          <>
            <div className="flex items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <img
                src={profile.avatarUrl || '/src/assets/images/avatar_finsight_profile_1797166032335.jpg'}
                alt={profile.fullName || 'User profile'}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <p className="font-display text-base font-semibold text-[#101828] dark:text-white">
                  {profile.fullName || 'FinSight Member'}
                </p>
                <p className="text-xs text-slate-500">{profile.email}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Account Email
              </label>
              <input
                type="email"
                disabled
                value={profile.email}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500"
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Display Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="SGD">SGD (S$)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Monthly Income Target
                </label>
                <input
                  type="number"
                  min="0"
                  value={incomeTarget}
                  onChange={(e) => setIncomeTarget(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                />
              </div>
            </div>

            <div className="pt-2 space-y-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#101828] dark:text-white">Color Theme</p>
                  <p className="text-xs text-slate-500">Switch between Light and Dark workspace</p>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  {darkMode ? 'Dark Mode Active' : 'Light Mode Active'}
                </button>
              </div>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-[#101828] dark:text-white">
                  Isolation Forest Unusual Transaction Alerts
                </span>
                <input
                  type="checkbox"
                  checked={anomalyAlerts}
                  onChange={(e) => setAnomalyAlerts(e.target.checked)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-[#101828] dark:text-white">
                  Monthly Financial Digest Notifications
                </span>
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
              </label>
            </div>
          </>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
