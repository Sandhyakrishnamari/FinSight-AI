import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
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
  BudgetItem,
  CategoryItem,
  CurrencyCode,
  NotificationItem,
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
// Savings Goals View
// ============================================================================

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

  const addContribution = async (goal: SavingsGoalItem, delta: number) => {
    await authFetch(`/api/goals/${goal.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ currentAmount: goal.currentAmount + delta }),
    });
    onDataChanged();
    await load();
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
          Track target milestones, deadlines, and automated completion alerts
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
                </div>

                {!completed && (
                  <div className="flex items-center gap-2 pt-1">
                    {[1000, 5000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => addContribution(g, inc)}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                      >
                        + {formatCurrency(inc, currency)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Monthly Reports View (with PDF & CSV export + Gemini Summary)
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
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadReport = async (includeAi = false) => {
    if (includeAi) setGeneratingAi(true);
    else setLoading(true);
    try {
      const res = await authFetch(`/api/reports/monthly?month=${month}&includeAi=${includeAi}`);
      const json = await res.json();
      if (res.ok) setReport(json.report);
    } finally {
      setLoading(false);
      setGeneratingAi(false);
    }
  };

  useEffect(() => {
    loadReport(false);
  }, [month]);

  const exportCsv = () => {
    if (!report) return;
    const headers = ['Date', 'Description', 'Type', 'Category', 'Payment Method', 'Amount', 'Unusual'];
    const lines = [
      headers.join(','),
      ...report.transactions.map((t) =>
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
    a.download = `FinSight_Report_${report.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!report) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`FinSight AI — Monthly Financial Report (${formatMonthLabel(report.month)})`, 14, 20);
    doc.setFontSize(10);
    doc.text(
      `Income: ${formatCurrencyExact(report.totalIncome, currency)}  |  Expenses: ${formatCurrencyExact(report.totalExpenses, currency)}  |  Savings: ${formatCurrencyExact(report.totalSavings, currency)}`,
      14,
      30,
    );

    if (report.aiSummary) {
      doc.setFontSize(11);
      doc.text('AI Financial Summary:', 14, 42);
      doc.setFontSize(9);
      const split = doc.splitTextToSize(report.aiSummary, 180);
      doc.text(split, 14, 48);
    }

    autoTable(doc, {
      startY: report.aiSummary ? 95 : 40,
      head: [['Category', 'Amount', 'Share %']],
      body: report.categoryBreakdown.map((c) => [
        c.category,
        formatCurrencyExact(c.amount, currency),
        `${c.sharePct}%`,
      ]),
    });

    doc.save(`FinSight_Report_${report.month}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            Monthly Financial Reports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate AI executive summaries and export verified PDF or CSV statements
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white"
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {loading || !report ? (
        <p className="text-sm text-slate-500">Generating monthly statement...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Income</p>
              <p className="font-mono text-xl font-bold text-[#101828] dark:text-white mt-1 tabular-nums">
                {formatCurrency(report.totalIncome, currency)}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Expenditure</p>
              <p className="font-mono text-xl font-bold text-[#101828] dark:text-white mt-1 tabular-nums">
                {formatCurrency(report.totalExpenses, currency)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {report.monthOverMonthChangePct >= 0 ? '+' : ''}
                {report.monthOverMonthChangePct}% vs {formatMonthLabel(report.prevMonth)}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Savings</p>
              <p className="font-mono text-xl font-bold text-[#16A34A] mt-1 tabular-nums">
                {formatCurrency(report.totalSavings, currency)}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Highest Category</p>
              <p className="font-display text-base font-bold text-[#101828] dark:text-white mt-1">
                {report.highestCategory ? report.highestCategory.category : 'None'}
              </p>
              {report.highestCategory && (
                <p className="text-xs font-mono text-slate-400 mt-1">
                  {formatCurrency(report.highestCategory.amount, currency)} ({report.highestCategory.sharePct}%)
                </p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-[#2563EB] text-sm font-semibold">
                <Sparkles className="w-4 h-4" />
                <span>AI-Generated Monthly Financial Summary</span>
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
            {report.aiSummary ? (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {report.aiSummary}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click "Generate AI Summary" to create a grounded Gemini executive summary for {formatMonthLabel(report.month)} (included in PDF exports).
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#101828] dark:text-white mb-4">
                Category Breakdown
              </h3>
              {report.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400">No expenses recorded in {formatMonthLabel(report.month)}.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {report.categoryBreakdown.map((c) => (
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
                Unusual Transactions ({report.unusualTransactions.length})
              </h3>
              {report.unusualTransactions.length === 0 ? (
                <p className="text-xs text-slate-400">No anomalous transactions flagged this month.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {report.unusualTransactions.map((u) => (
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
