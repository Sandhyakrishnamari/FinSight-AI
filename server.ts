import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import { mlTrainingSamples } from './src/db/schema.ts';
import { and, eq } from 'drizzle-orm';
import {
  addGoalContribution,
  appendChatMessage,
  bulkImportTransactions,
  clearDemoDataForUser,
  createCategory,
  createGoal,
  createOrGetChatSession,
  createTransaction,
  deleteBudget,
  deleteGoal,
  deleteTransaction,
  DuplicateTransactionError,
  getBudgetsForProfile,
  getChatMessages,
  getChatSessionsForProfile,
  getClassifierForProfile,
  getFullMlAnalysis,
  getGoalContributions,
  getGoalsForProfile,
  getNotificationsForProfile,
  getOrCreatePreferences,
  getOrCreateProfile,
  getTransactionsForProfile,
  getUserCategories,
  markNotificationRead,
  retrainAndEvaluateClassifier,
  seedSampleDatasetForUser,
  updateGoal,
  updatePreferences,
  updateProfile,
  updateTransaction,
  upsertBudget,
} from './src/db/repository.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { createRateLimiter } from './src/middleware/rateLimit.ts';
import {
  bulkImportSchema,
  categoryCreateSchema,
  goalContributionSchema,
  goalCreateSchema,
  profileUpdateSchema,
  txCreateSchema,
} from './src/lib/validation.ts';
import {
  analyzeSpendingClusters,
  forecastExpenses,
  type SimpleTx,
} from './src/ml/engine.ts';
import {
  generateAnnualReportNarrative,
  generateFinancialAssistantReply,
  generateMonthlyReportNarrative,
  type FinancialContextSnapshot,
} from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// CORS: strict same-origin / APP_URL allowlist (never wildcard on authenticated routes)
const allowedOrigins = new Set<string>();
if (process.env.APP_URL) {
  try {
    allowedOrigins.add(new URL(process.env.APP_URL).origin);
  } catch {
    // ignore malformed APP_URL
  }
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (allowedOrigins.has(origin) || origin.startsWith('http://localhost:'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const apiLimiter = createRateLimiter(60_000, 180);
const aiLimiter = createRateLimiter(60_000, 25);

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'FinSight AI' });
});

async function resolveProfile(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email || `${uid}@finsight.local`;
  const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  const picture = typeof req.user!.picture === 'string' ? req.user!.picture : undefined;
  return getOrCreateProfile(uid, email, name, picture);
}

// ============================================================================
// Profile & Categories
// ============================================================================

app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const [cats, preferences] = await Promise.all([
      getUserCategories(profile.id),
      getOrCreatePreferences(profile.id),
    ]);
    res.json({ profile, categories: cats, preferences });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile' });
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile settings payload' });
      return;
    }
    const profile = await resolveProfile(req);
    const { defaultPeriod, ...profilePatch } = parsed.data;
    const updated = await updateProfile(profile.id, {
      ...profilePatch,
      monthlyIncomeTarget:
        profilePatch.monthlyIncomeTarget !== undefined
          ? profilePatch.monthlyIncomeTarget.toFixed(2)
          : undefined,
    });
    const preferences = defaultPeriod
      ? await updatePreferences(profile.id, { defaultPeriod })
      : await getOrCreatePreferences(profile.id);
    res.json({ profile: updated, preferences });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update profile' });
  }
});

app.post('/api/categories', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = categoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category fields' });
      return;
    }
    const profile = await resolveProfile(req);
    const created = await createCategory(profile.id, parsed.data);
    res.status(201).json({ category: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create category' });
  }
});

// ============================================================================
// Dashboard & Analytics
// ============================================================================

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const prefs = await getOrCreatePreferences(profile.id);
    const period = typeof req.query.period === 'string' ? req.query.period : prefs.defaultPeriod || 'this_month';
    const customStart = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const customEnd = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;

    const allTxs = await getTransactionsForProfile(profile.id);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    let startDate = '1970-01-01';
    let endDate = '2999-12-31';

    if (period === 'this_week') {
      const d = new Date(now);
      const day = d.getDay();
      d.setDate(d.getDate() - day);
      startDate = d.toISOString().slice(0, 10);
      endDate = todayStr;
    } else if (period === 'this_month') {
      startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      endDate = todayStr;
    } else if (period === 'last_month') {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      startDate = first.toISOString().slice(0, 10);
      endDate = last.toISOString().slice(0, 10);
    } else if (period === 'last_3_months') {
      const d = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      startDate = d.toISOString().slice(0, 10);
      endDate = todayStr;
    } else if (period === 'last_6_months') {
      const d = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      startDate = d.toISOString().slice(0, 10);
      endDate = todayStr;
    } else if (period === 'custom' && customStart && customEnd) {
      startDate = customStart;
      endDate = customEnd;
    }

    const filtered = allTxs.filter((t) => t.date >= startDate && t.date <= endDate);

    const totalIncome = filtered
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + Number(t.amount), 0);
    const totalExpenses = filtered
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + Number(t.amount), 0);

    const overallIncome = allTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + Number(t.amount), 0);
    const overallExpenses = allTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + Number(t.amount), 0);
    const currentBalance = overallIncome - overallExpenses;

    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const thisMonthIncome = allTxs
      .filter((t) => t.type === 'income' && t.date.startsWith(currentMonthKey))
      .reduce((s, t) => s + Number(t.amount), 0);
    const thisMonthExpenses = allTxs
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonthKey))
      .reduce((s, t) => s + Number(t.amount), 0);
    const prevMonthExpenses = allTxs
      .filter((t) => t.type === 'expense' && t.date.startsWith(prevMonthKey))
      .reduce((s, t) => s + Number(t.amount), 0);

    const monthlySavings = totalIncome - totalExpenses;
    const savingsPercentage = totalIncome > 0 ? Number(((monthlySavings / totalIncome) * 100).toFixed(1)) : 0;
    const expenseGrowthPct =
      prevMonthExpenses > 0
        ? Number((((thisMonthExpenses - prevMonthExpenses) / prevMonthExpenses) * 100).toFixed(1))
        : 0;

    // Monthly Income vs Expense chart (across all months in filtered or up to 6 months)
    const monthlyMap = new Map<string, { month: string; income: number; expenses: number; savings: number }>();
    for (const t of allTxs) {
      const m = t.date.slice(0, 7);
      if (!monthlyMap.has(m)) monthlyMap.set(m, { month: m, income: 0, expenses: 0, savings: 0 });
      const row = monthlyMap.get(m)!;
      if (t.type === 'income') row.income += Number(t.amount);
      else row.expenses += Number(t.amount);
      row.savings = row.income - row.expenses;
    }
    const monthlyChart = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));

    // Category distribution for filtered period
    const catTotals = new Map<string, number>();
    for (const t of filtered.filter((x) => x.type === 'expense')) {
      catTotals.set(t.category, (catTotals.get(t.category) ?? 0) + Number(t.amount));
    }
    const categoryDistribution = Array.from(catTotals.entries())
      .map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        sharePct: totalExpenses > 0 ? Number(((amount / totalExpenses) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const simpleTxs: SimpleTx[] = allTxs.map((t) => ({
      id: t.id,
      description: t.description,
      amount: Number(t.amount),
      type: t.type === 'income' ? 'income' : 'expense',
      category: t.category,
      date: t.date,
    }));

    const forecast = forecastExpenses(simpleTxs);
    const clusters = analyzeSpendingClusters(simpleTxs);
    const activeAnomalies = allTxs.filter((t) => t.isAnomaly).length;
    const budgetsList = await getBudgetsForProfile(profile.id, currentMonthKey);
    const goalsList = await getGoalsForProfile(profile.id);

    // Health indicators computed strictly from database metrics
    const budgetAdherence =
      budgetsList.length > 0
        ? Math.round(
            (budgetsList.filter((b) => b.spent <= b.monthlyLimit).length / budgetsList.length) * 100,
          )
        : 100;

    res.json({
      demoMode: prefs.demoModeEnabled,
      period: { key: period, startDate, endDate },
      metrics: {
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        currentBalance: Number(currentBalance.toFixed(2)),
        monthlySavings: Number(monthlySavings.toFixed(2)),
        savingsPercentage,
        expenseGrowthPct,
        thisMonthIncome: Number(thisMonthIncome.toFixed(2)),
        thisMonthExpenses: Number(thisMonthExpenses.toFixed(2)),
        prevMonthExpenses: Number(prevMonthExpenses.toFixed(2)),
        transactionCount: filtered.length,
        totalTransactionCount: allTxs.length,
      },
      healthIndicators: {
        savingsStatus:
          savingsPercentage >= 20 ? 'Healthy' : savingsPercentage > 0 ? 'Moderate' : 'Attention Needed',
        budgetAdherencePct: budgetAdherence,
        anomalyCount: activeAnomalies,
        spendingPersona: clusters.personaName,
      },
      monthlyChart,
      categoryDistribution,
      recentTransactions: filtered.slice(0, 8).map((t) => ({
        ...t,
        amount: Number(t.amount),
      })),
      forecast,
      budgetsCount: budgetsList.length,
      goalsCount: goalsList.length,
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load dashboard' });
  }
});

// ============================================================================
// Transactions & CSV/Excel Import
// ============================================================================

app.get('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const rows = await getTransactionsForProfile(profile.id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      paymentMethod: typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : undefined,
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    });
    res.json({
      transactions: rows.map((r) => ({ ...r, amount: Number(r.amount) })),
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load transactions' });
  }
});

app.post('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = txCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction data', details: parsed.error.flatten() });
      return;
    }
    const profile = await resolveProfile(req);
    const created = await createTransaction(profile.id, parsed.data);
    res.status(201).json({ transaction: { ...created, amount: Number(created.amount) } });
  } catch (error) {
    if (error instanceof DuplicateTransactionError) {
      res.status(409).json({ error: error.message, code: 'DUPLICATE_TRANSACTION' });
      return;
    }
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save transaction' });
  }
});

app.post('/api/transactions/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = bulkImportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid import rows. Ensure dates use YYYY-MM-DD and amounts are positive.' });
      return;
    }
    const profile = await resolveProfile(req);
    const { inserted, skippedDuplicates } = await bulkImportTransactions(profile.id, parsed.data.rows);
    res.status(201).json({ importedCount: inserted.length, skippedDuplicates });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to import transactions' });
  }
});

app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const txId = Number(req.params.id);
    if (!Number.isInteger(txId) || txId <= 0) {
      res.status(400).json({ error: 'Invalid transaction ID' });
      return;
    }
    const parsed = txCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction update fields' });
      return;
    }
    const profile = await resolveProfile(req);
    const updated = await updateTransaction(profile.id, txId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json({ transaction: { ...updated, amount: Number(updated.amount) } });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update transaction' });
  }
});

app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const txId = Number(req.params.id);
    if (!Number.isInteger(txId) || txId <= 0) {
      res.status(400).json({ error: 'Invalid transaction ID' });
      return;
    }
    const profile = await resolveProfile(req);
    const deleted = await deleteTransaction(profile.id, txId);
    if (!deleted) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json({ deletedId: txId });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete transaction' });
  }
});

// ============================================================================
// Machine Learning Endpoints (Categorization, Clustering, Anomaly, Forecast)
// ============================================================================

app.post('/api/ml/categorize', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      description: z.string().min(1).max(200),
      type: z.enum(['expense', 'income']).default('expense'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Description is required for categorization' });
      return;
    }
    const profile = await resolveProfile(req);
    const { classifier } = await getClassifierForProfile(profile.id);
    const userCats = await getUserCategories(profile.id);
    const allowed = userCats.filter((c) => c.type === parsed.data.type).map((c) => c.name);
    const prediction = classifier.predict(parsed.data.description, parsed.data.type, allowed);
    res.json({ prediction });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'ML prediction failed' });
  }
});

app.get('/api/ml/analysis', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const analysis = await getFullMlAnalysis(profile.id);
    res.json(analysis);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to run ML analysis' });
  }
});

app.post('/api/ml/training-samples', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      description: z.string().min(2).max(200),
      category: z.string().min(1).max(60),
      txType: z.enum(['expense', 'income']).default('expense'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid training sample payload' });
      return;
    }
    const profile = await resolveProfile(req);
    const [created] = await db
      .insert(mlTrainingSamples)
      .values({
        profileId: profile.id,
        description: parsed.data.description.trim(),
        category: parsed.data.category.trim(),
        txType: parsed.data.txType,
        source: 'manual_training',
      })
      .returning();
    res.status(201).json({ sample: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to add training sample' });
  }
});

app.post('/api/ml/retrain', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const result = await retrainAndEvaluateClassifier(profile.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to retrain classifier' });
  }
});

app.delete('/api/ml/training-samples/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid training sample ID' });
      return;
    }
    const profile = await resolveProfile(req);
    await db
      .delete(mlTrainingSamples)
      .where(and(eq(mlTrainingSamples.id, id), eq(mlTrainingSamples.profileId, profile.id)));
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete sample' });
  }
});

// ============================================================================
// Budgets & Savings Goals
// ============================================================================

app.get('/api/budgets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const rows = await getBudgetsForProfile(profile.id, month);
    res.json({ budgets: rows });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load budgets' });
  }
});

app.post('/api/budgets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      category: z.string().min(1).max(60),
      monthlyLimit: z.coerce.number().positive().max(100000000),
      month: z.string().regex(/^\d{4}-\d{2}$/),
      alertThreshold: z.coerce.number().int().min(10).max(100).default(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid budget payload' });
      return;
    }
    const profile = await resolveProfile(req);
    const budget = await upsertBudget(profile.id, parsed.data);
    res.status(201).json({ budget });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save budget' });
  }
});

app.delete('/api/budgets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid budget ID' });
      return;
    }
    const profile = await resolveProfile(req);
    const deleted = await deleteBudget(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete budget' });
  }
});

app.get('/api/goals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const goals = await getGoalsForProfile(profile.id);
    res.json({ goals });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load savings goals' });
  }
});

app.post('/api/goals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = goalCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid savings goal data' });
      return;
    }
    const profile = await resolveProfile(req);
    const goal = await createGoal(profile.id, parsed.data);
    res.status(201).json({ goal });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create goal' });
  }
});

app.get('/api/goals/:id/contributions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid goal ID' });
      return;
    }
    const profile = await resolveProfile(req);
    const contributions = await getGoalContributions(profile.id, id);
    if (contributions === null) {
      res.status(404).json({ error: 'Savings goal not found' });
      return;
    }
    res.json({ contributions });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load contributions' });
  }
});

app.post('/api/goals/:id/contributions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid goal ID' });
      return;
    }
    const parsed = goalContributionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Contribution amount must be positive' });
      return;
    }
    const profile = await resolveProfile(req);
    const result = await addGoalContribution(profile.id, id, parsed.data.amount, parsed.data.note);
    if (!result) {
      res.status(404).json({ error: 'Savings goal not found' });
      return;
    }
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to add contribution' });
  }
});

app.patch('/api/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid goal ID' });
      return;
    }
    const schema = z.object({
      title: z.string().min(1).max(120).optional(),
      targetAmount: z.coerce.number().positive().max(100000000).optional(),
      currentAmount: z.coerce.number().min(0).max(100000000).optional(),
      deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      category: z.string().min(1).max(50).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid goal update payload' });
      return;
    }
    const profile = await resolveProfile(req);
    const updated = await updateGoal(profile.id, id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Savings goal not found' });
      return;
    }
    res.json({ goal: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update goal' });
  }
});

app.delete('/api/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid goal ID' });
      return;
    }
    const profile = await resolveProfile(req);
    const deleted = await deleteGoal(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Savings goal not found' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete goal' });
  }
});

// ============================================================================
// Monthly Reports (with AI Summary)
// ============================================================================

app.get('/api/reports/monthly', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const month =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : new Date().toISOString().slice(0, 7);

    const includeAi = req.query.includeAi === 'true';

    const allTxs = await getTransactionsForProfile(profile.id);
    const monthTxs = allTxs.filter((t) => t.date.startsWith(month));

    const [y, m] = month.split('-').map(Number);
    const prevD = new Date(y, m - 2, 1);
    const prevMonth = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;
    const prevTxs = allTxs.filter((t) => t.date.startsWith(prevMonth));

    const income = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + Number(t.amount), 0);
    const expenses = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + Number(t.amount), 0);
    const savings = income - expenses;

    const prevExpenses = prevTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + Number(t.amount), 0);

    const catMap = new Map<string, number>();
    for (const t of monthTxs.filter((x) => x.type === 'expense')) {
      catMap.set(t.category, (catMap.get(t.category) ?? 0) + Number(t.amount));
    }
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        sharePct: expenses > 0 ? Number(((amount / expenses) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const anomalies = monthTxs
      .filter((t) => t.isAnomaly)
      .map((t) => ({
        id: t.id,
        description: t.description,
        amount: Number(t.amount),
        category: t.category,
        date: t.date,
        anomalyScore: t.anomalyScore,
        anomalyReason: t.anomalyReason,
      }));

    let aiSummary = '';
    if (includeAi) {
      if (monthTxs.length === 0) {
        aiSummary = `No transactions were recorded in ${month}. Add or import transactions to generate an AI monthly financial summary.`;
      } else {
        aiSummary = await generateMonthlyReportNarrative({
          month,
          currency: profile.currency,
          income,
          expenses,
          savings,
          prevMonthExpenses: prevExpenses,
          topCategories: categoryBreakdown.slice(0, 5).map((c) => ({
            category: c.category,
            amount: c.amount,
          })),
          anomaliesCount: anomalies.length,
        });
      }
    }

    res.json({
      report: {
        month,
        prevMonth,
        currency: profile.currency,
        totalIncome: Number(income.toFixed(2)),
        totalExpenses: Number(expenses.toFixed(2)),
        totalSavings: Number(savings.toFixed(2)),
        prevMonthExpenses: Number(prevExpenses.toFixed(2)),
        monthOverMonthChangePct:
          prevExpenses > 0 ? Number((((expenses - prevExpenses) / prevExpenses) * 100).toFixed(1)) : 0,
        highestCategory: categoryBreakdown[0] ?? null,
        categoryBreakdown,
        unusualTransactions: anomalies,
        transactions: monthTxs.map((t) => ({ ...t, amount: Number(t.amount) })),
        aiSummary,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate report' });
  }
});

app.get('/api/reports/annual', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const year =
      typeof req.query.year === 'string' && /^\d{4}$/.test(req.query.year)
        ? req.query.year
        : String(new Date().getFullYear());
    const includeAi = req.query.includeAi === 'true';

    const allTxs = await getTransactionsForProfile(profile.id);
    const yearTxs = allTxs.filter((t) => t.date.startsWith(`${year}-`));

    const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
      const mKey = `${year}-${String(idx + 1).padStart(2, '0')}`;
      const mTxs = yearTxs.filter((t) => t.date.startsWith(mKey));
      const income = mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
      const expenses = mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
      return {
        month: mKey,
        income: Number(income.toFixed(2)),
        expenses: Number(expenses.toFixed(2)),
        savings: Number((income - expenses).toFixed(2)),
      };
    });

    const totalIncome = monthlySeries.reduce((s, m) => s + m.income, 0);
    const totalExpenses = monthlySeries.reduce((s, m) => s + m.expenses, 0);
    const totalSavings = totalIncome - totalExpenses;
    const savingsRatePct = totalIncome > 0 ? Number(((totalSavings / totalIncome) * 100).toFixed(1)) : 0;

    const catMap = new Map<string, number>();
    for (const t of yearTxs.filter((x) => x.type === 'expense')) {
      catMap.set(t.category, (catMap.get(t.category) ?? 0) + Number(t.amount));
    }
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        sharePct: totalExpenses > 0 ? Number(((amount / totalExpenses) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const activeMonths = monthlySeries.filter((m) => m.expenses > 0);
    const peakSpendingMonth =
      activeMonths.length > 0
        ? [...activeMonths].sort((a, b) => b.expenses - a.expenses)[0]
        : null;

    const anomalies = yearTxs
      .filter((t) => t.isAnomaly)
      .map((t) => ({
        id: t.id,
        description: t.description,
        amount: Number(t.amount),
        category: t.category,
        date: t.date,
        anomalyScore: t.anomalyScore,
        anomalyReason: t.anomalyReason,
      }));

    let aiSummary = '';
    if (includeAi) {
      if (yearTxs.length === 0) {
        aiSummary = `No transactions were recorded in ${year}. Add or import transactions to generate an AI annual financial summary.`;
      } else {
        aiSummary = await generateAnnualReportNarrative({
          year,
          currency: profile.currency,
          income: Number(totalIncome.toFixed(2)),
          expenses: Number(totalExpenses.toFixed(2)),
          savings: Number(totalSavings.toFixed(2)),
          topCategories: categoryBreakdown.slice(0, 5).map((c) => ({
            category: c.category,
            amount: c.amount,
          })),
          peakMonth: peakSpendingMonth?.month ?? null,
          anomaliesCount: anomalies.length,
        });
      }
    }

    res.json({
      report: {
        year,
        currency: profile.currency,
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        totalSavings: Number(totalSavings.toFixed(2)),
        savingsRatePct,
        highestCategory: categoryBreakdown[0] ?? null,
        peakSpendingMonth,
        monthlySeries,
        categoryBreakdown,
        unusualTransactions: anomalies,
        transactions: yearTxs.map((t) => ({ ...t, amount: Number(t.amount) })),
        aiSummary,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate annual report' });
  }
});

// ============================================================================
// Conversational AI Financial Assistant (Grounded in User's PostgreSQL Data)
// ============================================================================

app.get('/api/assistant/sessions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const sessions = await getChatSessionsForProfile(profile.id);
    const activeSessionId = req.query.sessionId ? Number(req.query.sessionId) : sessions[0]?.id;
    const messages = activeSessionId ? await getChatMessages(profile.id, activeSessionId) : [];
    res.json({ sessions, activeSessionId: activeSessionId ?? null, messages });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load chat sessions' });
  }
});

app.post('/api/assistant/chat', requireAuth, aiLimiter, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      sessionId: z.number().int().positive().optional(),
      message: z.string().min(1).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid question.' });
      return;
    }

    const profile = await resolveProfile(req);
    const session = await createOrGetChatSession(
      profile.id,
      parsed.data.sessionId,
      parsed.data.message,
    );

    const history = await getChatMessages(profile.id, session.id);
    const allTxs = await getTransactionsForProfile(profile.id);
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevD = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;

    const thisMonthIncome = allTxs
      .filter((t) => t.type === 'income' && t.date.startsWith(currentMonth))
      .reduce((s, t) => s + Number(t.amount), 0);
    const thisMonthExpenses = allTxs
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
      .reduce((s, t) => s + Number(t.amount), 0);
    const prevMonthExpenses = allTxs
      .filter((t) => t.type === 'expense' && t.date.startsWith(prevMonth))
      .reduce((s, t) => s + Number(t.amount), 0);
    const totalBalance =
      allTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0) -
      allTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);

    const catMap = new Map<string, number>();
    for (const t of allTxs.filter((x) => x.type === 'expense' && x.date.startsWith(currentMonth))) {
      catMap.set(t.category, (catMap.get(t.category) ?? 0) + Number(t.amount));
    }
    const topCategories = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        sharePct: thisMonthExpenses > 0 ? Number(((amount / thisMonthExpenses) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    const simpleTxs: SimpleTx[] = allTxs.map((t) => ({
      id: t.id,
      description: t.description,
      amount: Number(t.amount),
      type: t.type === 'income' ? 'income' : 'expense',
      category: t.category,
      date: t.date,
    }));
    const forecast = forecastExpenses(simpleTxs);
    const clusters = analyzeSpendingClusters(simpleTxs);
    const budgetsList = await getBudgetsForProfile(profile.id, currentMonth);
    const goalsList = await getGoalsForProfile(profile.id);

    const context: FinancialContextSnapshot = {
      currency: profile.currency,
      currentMonth,
      thisMonthIncome: Number(thisMonthIncome.toFixed(2)),
      thisMonthExpenses: Number(thisMonthExpenses.toFixed(2)),
      prevMonthExpenses: Number(prevMonthExpenses.toFixed(2)),
      totalBalance: Number(totalBalance.toFixed(2)),
      savingsRatePct:
        thisMonthIncome > 0
          ? Number((((thisMonthIncome - thisMonthExpenses) / thisMonthIncome) * 100).toFixed(1))
          : 0,
      topCategories,
      recentTransactions: allTxs.slice(0, 15).map((t) => ({
        date: t.date,
        description: t.description,
        category: t.category,
        amount: Number(t.amount),
        type: t.type,
      })),
      anomalies: allTxs
        .filter((t) => t.isAnomaly)
        .slice(0, 6)
        .map((t) => ({
          date: t.date,
          description: t.description,
          category: t.category,
          amount: Number(t.amount),
          score: t.anomalyScore,
        })),
      budgets: budgetsList.map((b) => ({
        category: b.category,
        limit: b.monthlyLimit,
        spent: b.spent,
      })),
      goals: goalsList.map((g) => ({
        title: g.title,
        current: g.currentAmount,
        target: g.targetAmount,
        deadline: g.deadline,
      })),
      forecast: forecast.insufficientData
        ? null
        : {
            targetMonth: forecast.targetMonth,
            predictedTotal: forecast.predictedTotal,
            predictedSavings: forecast.predictedSavings,
            confidence: forecast.confidence,
          },
      spendingPersona: clusters.personaName,
    };

    const userMsg = await appendChatMessage(profile.id, session.id, 'user', parsed.data.message);
    const replyText = await generateFinancialAssistantReply({
      question: parsed.data.message,
      history: history.map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: h.content,
      })),
      context,
    });
    const assistantMsg = await appendChatMessage(profile.id, session.id, 'assistant', replyText);

    res.json({
      sessionId: session.id,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (error) {
    console.error('AI assistant error:', error);
    res.status(500).json({
      error:
        error instanceof Error
          ? error.message
          : 'Failed to generate AI financial response. Please verify your API configuration.',
    });
  }
});

// ============================================================================
// Notifications & Optional Sample Dataset Bootstrap
// ============================================================================

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const items = await getNotificationsForProfile(profile.id);
    res.json({ notifications: items });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load notifications' });
  }
});

app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const id = typeof req.body?.id === 'number' ? req.body.id : undefined;
    await markNotificationRead(profile.id, id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update notifications' });
  }
});

app.post('/api/demo-seed', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const result = await seedSampleDatasetForUser(profile.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load sample dataset' });
  }
});

app.post('/api/demo/clear', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveProfile(req);
    const result = await clearDemoDataForUser(profile.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to exit demo mode' });
  }
});

// ============================================================================
// Vite Dev Middleware / Production Static Serving
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinSight AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
