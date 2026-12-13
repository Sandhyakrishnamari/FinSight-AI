import React, { useEffect, useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import {
  AlertTriangle,
  BrainCircuit,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatCurrencyExact, formatDateShort } from '../lib/format';
import type { CategoryItem, CurrencyCode, TransactionItem } from '../types/finance';

interface TransactionsViewProps {
  currency: CurrencyCode;
  categories: CategoryItem[];
  onDataChanged: () => void;
}

const PAYMENT_METHODS = ['UPI', 'Credit Card', 'Debit Card', 'Bank Transfer', 'Net Banking', 'Cash'];

interface ParsedImportRow {
  description: string;
  amount: number;
  type: 'expense' | 'income';
  category?: string;
  date: string;
  paymentMethod?: string;
  notes?: string;
}

function normalizeDateCell(raw: unknown): string {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  currency,
  categories,
  onDataChanged,
}) => {
  const [rows, setRows] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [formDesc, setFormDesc] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formType, setFormType] = useState<'expense' | 'income'>('expense');
  const [formCategory, setFormCategory] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formMethod, setFormMethod] = useState('UPI');
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState('');

  // Live ML Prediction state
  const [mlPrediction, setMlPrediction] = useState<{
    predictedCategory: string;
    confidence: number;
    alternatives: Array<{ category: string; probability: number }>;
  } | null>(null);

  // Import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ParsedImportRow[]>([]);
  const [importing, setImporting] = useState(false);

  const loadTransactions = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (methodFilter !== 'all') params.set('paymentMethod', methodFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await authFetch(`/api/transactions?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch transactions');
      setRows(json.transactions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, [search, categoryFilter, typeFilter, methodFilter, startDate, endDate]);

  // Debounced live ML prediction when typing description
  useEffect(() => {
    if (!modalOpen || formDesc.trim().length < 3) {
      setMlPrediction(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await authFetch('/api/ml/categorize', {
          method: 'POST',
          body: JSON.stringify({ description: formDesc.trim(), type: formType }),
        });
        const json = await res.json();
        if (res.ok && json.prediction) {
          setMlPrediction(json.prediction);
          if (!editingTx && !formCategory) {
            setFormCategory(json.prediction.predictedCategory);
          }
        }
      } catch {
        // ignore transient typing prediction error
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [formDesc, formType, modalOpen]);

  const openNewModal = () => {
    setEditingTx(null);
    setFormDesc('');
    setFormAmount('');
    setFormType('expense');
    setFormCategory('');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormMethod('UPI');
    setFormNotes('');
    setDuplicateWarning('');
    setMlPrediction(null);
    setModalOpen(true);
  };

  const openEditModal = (tx: TransactionItem) => {
    setEditingTx(tx);
    setFormDesc(tx.description);
    setFormAmount(String(tx.amount));
    setFormType(tx.type);
    setFormCategory(tx.category);
    setFormDate(tx.date);
    setFormMethod(tx.paymentMethod);
    setFormNotes(tx.notes || '');
    setDuplicateWarning('');
    setMlPrediction(null);
    setModalOpen(true);
  };

  const submitTransaction = async (allowDuplicate = false) => {
    setSaving(true);
    setError('');
    setSuccessMsg('');
    setDuplicateWarning('');
    try {
      const payload = {
        description: formDesc.trim(),
        amount: Number(formAmount),
        type: formType,
        category: formCategory.trim() || undefined,
        date: formDate,
        paymentMethod: formMethod,
        notes: formNotes.trim(),
        allowDuplicate,
      };

      const res = editingTx
        ? await authFetch(`/api/transactions/${editingTx.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await authFetch('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      const json = await res.json();
      if (res.status === 409 && json.code === 'DUPLICATE_TRANSACTION') {
        setDuplicateWarning(json.error || 'A matching transaction already exists.');
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Could not save transaction');

      setModalOpen(false);
      setSuccessMsg(
        editingTx
          ? 'Transaction updated and ML model refreshed.'
          : 'Transaction saved and scored by ML categorization & anomaly models.',
      );
      onDataChanged();
      await loadTransactions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitTransaction(false);
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      const res = await authFetch(`/api/transactions/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Delete failed');
      setSuccessMsg('Transaction deleted.');
      onDataChanged();
      await loadTransactions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete transaction.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      let tableRows: unknown[][] = [];
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        tableRows = parseCsvLines(text);
      } else {
        tableRows = await readSheet(file);
      }

      if (tableRows.length < 2) {
        setError('Spreadsheet must contain a header row and at least one transaction row.');
        return;
      }

      const headers = tableRows[0].map((h) => String(h ?? '').toLowerCase().trim());
      const mapped: ParsedImportRow[] = [];

      for (const row of tableRows.slice(1)) {
        const lowerMap = new Map<string, unknown>();
        headers.forEach((h, idx) => lowerMap.set(h, row[idx]));

        const desc = String(
          lowerMap.get('description') ||
            lowerMap.get('merchant') ||
            lowerMap.get('narration') ||
            lowerMap.get('title') ||
            '',
        ).trim();

        const rawAmt = Number(
          String(lowerMap.get('amount') || lowerMap.get('value') || lowerMap.get('debit') || '0').replace(
            /[^0-9.-]/g,
            '',
          ),
        );
        if (!desc || !Number.isFinite(rawAmt) || rawAmt === 0) continue;

        const rawType = String(lowerMap.get('type') || '').toLowerCase();
        const type: 'expense' | 'income' =
          rawType.includes('income') || rawType.includes('credit') ? 'income' : 'expense';

        mapped.push({
          description: desc.slice(0, 180),
          amount: Math.abs(rawAmt),
          type,
          category: String(lowerMap.get('category') || '').trim() || undefined,
          date: normalizeDateCell(lowerMap.get('date') || lowerMap.get('transaction date')),
          paymentMethod: String(lowerMap.get('payment method') || lowerMap.get('method') || 'Bank Transfer').trim(),
          notes: String(lowerMap.get('notes') || '').trim(),
        });
      }

      if (mapped.length === 0) {
        setError('No valid rows detected. Include columns such as Date, Description, Amount, Type.');
      } else {
        setImportPreview(mapped.slice(0, 200));
      }
    } catch {
      setError('Could not read file. Upload a valid .csv or .xlsx spreadsheet.');
    } finally {
      e.target.value = '';
    }
  };

  const confirmImport = async () => {
    if (importPreview.length === 0) return;
    setImporting(true);
    setError('');
    try {
      const res = await authFetch('/api/transactions/import', {
        method: 'POST',
        body: JSON.stringify({ rows: importPreview }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Import failed');
      const skippedNote =
        json.skippedDuplicates > 0 ? ` (${json.skippedDuplicates} duplicate row(s) skipped)` : '';
      setSuccessMsg(`Imported ${json.importedCount} transactions with ML categorization${skippedNote}.`);
      setImportPreview([]);
      onDataChanged();
      await loadTransactions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import transactions.');
    } finally {
      setImporting(false);
    }
  };

  const exportTransactionsCsv = () => {
    if (rows.length === 0) return;
    const headers = ['Date', 'Description', 'Type', 'Category', 'Payment Method', 'Amount', 'Notes'];
    const lines = [
      headers.join(','),
      ...rows.map((t) =>
        [
          t.date,
          `"${t.description.replace(/"/g, '""')}"`,
          t.type,
          `"${t.category}"`,
          `"${t.paymentMethod}"`,
          t.amount.toFixed(2),
          `"${(t.notes || '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinSight_Transactions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCategories = categories.filter((c) => c.type === formType);
  const allCategoryNames = Array.from(new Set(categories.map((c) => c.name)));

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828] dark:text-white">
            Transactions Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add, edit, filter, or import CSV/Excel statements with live ML categorization
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={exportTransactionsCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#101828] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV / Excel</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* CSV/Excel Import Preview */}
      {importPreview.length > 0 && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-[#2563EB]" />
              <div>
                <p className="text-sm font-semibold text-[#101828] dark:text-white">
                  Ready to import {importPreview.length} rows
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Missing categories will be automatically predicted by the ML classifier.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportPreview([])}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={confirmImport}
                className="px-4 py-1.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {importing ? 'Importing...' : `Confirm Import (${importPreview.length})`}
              </button>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500">
                <tr>
                  <th className="text-left px-3 py-2">Date</th>
                  <th className="text-left px-3 py-2">Description</th>
                  <th className="text-left px-3 py-2">Type</th>
                  <th className="text-left px-3 py-2">Category</th>
                  <th className="text-right px-3 py-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {importPreview.slice(0, 10).map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5 font-mono">{r.date}</td>
                    <td className="px-3 py-1.5">{r.description}</td>
                    <td className="px-3 py-1.5">{r.type}</td>
                    <td className="px-3 py-1.5 text-slate-400">{r.category || 'Auto-predict'}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{r.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, category, notes..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
        >
          <option value="all">All Types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
        >
          <option value="all">All Categories</option>
          {allCategoryNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
        >
          <option value="all">All Methods</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
          />
        </div>
      </div>

      {/* Transactions Data Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading transactions...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#101828] dark:text-white">
              No transactions match your filters
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add a new transaction or upload a CSV/Excel file to populate your ledger.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Date</th>
                  <th className="text-left font-medium px-4 py-3">Description</th>
                  <th className="text-left font-medium px-4 py-3">Category & ML</th>
                  <th className="text-left font-medium px-4 py-3">Method</th>
                  <th className="text-right font-medium px-4 py-3">Amount</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-3 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateShort(tx.date)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#101828] dark:text-slate-100">
                          {tx.description}
                        </span>
                        {tx.isAnomaly && (
                          <span
                            title={tx.anomalyReason}
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Unusual ({tx.anomalyScore.toFixed(2)})
                          </span>
                        )}
                      </div>
                      {tx.notes && (
                        <p className="text-xs text-slate-400 truncate max-w-md">{tx.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-slate-700 dark:text-slate-300 font-medium">
                        {tx.category}
                      </div>
                      <div className="text-slate-400 font-mono">
                        {tx.isManuallyCorrected
                          ? 'Corrected · saved to training'
                          : tx.confidenceScore > 0
                            ? `ML ${Math.round(tx.confidenceScore * 100)}%`
                            : 'Manual'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-[#16A34A]'
                          : 'text-[#101828] dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrencyExact(tx.amount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(tx)}
                          aria-label="Edit transaction"
                          className="p-1.5 text-slate-500 hover:text-[#2563EB] rounded-md cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          aria-label="Delete transaction"
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#101828] dark:text-white">
                {editingTx ? 'Edit Transaction' : 'New Transaction'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setFormType(t);
                      setFormCategory('');
                    }}
                    className={`py-2 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                      formType === t
                        ? 'bg-white dark:bg-slate-900 text-[#101828] dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="e.g., Swiggy food order, Uber ride, Salary credit"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                {mlPrediction && (
                  <div className="mt-2 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-[#2563EB] dark:text-blue-300">
                      <BrainCircuit className="w-4 h-4 shrink-0" />
                      <span>
                        Predicted: <strong>{mlPrediction.predictedCategory}</strong>
                      </span>
                    </div>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {Math.round(mlPrediction.confidence * 100)}% confidence
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                  >
                    <option value="">Auto-categorize with ML</option>
                    {filteredCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={formMethod}
                    onChange={(e) => setFormMethod(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Receipt reference or memo"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white"
                />
              </div>

              {duplicateWarning && (
                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 space-y-2.5">
                  <p className="font-medium">{duplicateWarning}</p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDuplicateWarning('')}
                      className="px-3 py-1.5 rounded-md border border-amber-300 dark:border-amber-800 font-medium cursor-pointer"
                    >
                      Review Entry
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitTransaction(true)}
                      className="px-3 py-1.5 rounded-md bg-amber-600 text-white font-semibold cursor-pointer"
                    >
                      Save Anyway
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingTx ? 'Save Changes' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
