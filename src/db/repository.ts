import { and, desc, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiChatMessages,
  aiChatSessions,
  budgets,
  categories,
  financialInsights,
  mlTrainingSamples,
  notifications,
  profiles,
  savingsContributions,
  savingsGoals,
  spendingPredictions,
  transactions,
  userPreferences,
} from './schema.ts';
import {
  analyzeSpendingClusters,
  BASE_TRAINING_CORPUS,
  detectAnomaliesIsolationForest,
  evaluateClassifier,
  ExpenseNaiveBayesClassifier,
  forecastExpenses,
  type SimpleTx,
  type TrainingSample,
} from '../ml/engine.ts';

export const DEFAULT_CATEGORIES = [
  { name: 'Food & Dining', type: 'expense', color: '#2563EB' },
  { name: 'Transportation', type: 'expense', color: '#0EA5E9' },
  { name: 'Shopping', type: 'expense', color: '#8B5CF6' },
  { name: 'Utilities & Bills', type: 'expense', color: '#F59E0B' },
  { name: 'Housing & Rent', type: 'expense', color: '#10B981' },
  { name: 'Entertainment', type: 'expense', color: '#EC4899' },
  { name: 'Healthcare', type: 'expense', color: '#EF4444' },
  { name: 'Travel', type: 'expense', color: '#14B8A6' },
  { name: 'Education', type: 'expense', color: '#6366F1' },
  { name: 'Investments', type: 'expense', color: '#16A34A' },
  { name: 'Other', type: 'expense', color: '#64748B' },
  { name: 'Salary', type: 'income', color: '#16A34A' },
  { name: 'Freelance', type: 'income', color: '#059669' },
  { name: 'Dividends', type: 'income', color: '#0D9488' },
  { name: 'Other Income', type: 'income', color: '#2563EB' },
];

export class DuplicateTransactionError extends Error {
  constructor(message = 'A matching transaction with the same date, description, and amount already exists.') {
    super(message);
    this.name = 'DuplicateTransactionError';
  }
}

function dbError(context: string, error: unknown): never {
  const safeMsg = error instanceof Error ? error.message : 'Unknown database error';
  console.error(context, safeMsg);
  throw new Error('Database operation failed. Please try again.', { cause: error });
}

export async function getOrCreateProfile(
  uid: string,
  email: string,
  fullName?: string,
  avatarUrl?: string,
) {
  try {
    const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
    if (existing[0]) {
      if (
        (email && existing[0].email !== email) ||
        (fullName && !existing[0].fullName) ||
        (avatarUrl && !existing[0].avatarUrl)
      ) {
        const updated = await db
          .update(profiles)
          .set({
            email: email || existing[0].email,
            fullName: existing[0].fullName || fullName || '',
            avatarUrl: existing[0].avatarUrl || avatarUrl || '',
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, existing[0].id))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName: fullName || email.split('@')[0] || 'FinSight Member',
        avatarUrl: avatarUrl || '',
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    const profile = inserted[0];

    const existingCats = await db
      .select()
      .from(categories)
      .where(eq(categories.profileId, profile.id))
      .limit(1);

    if (existingCats.length === 0) {
      await db.insert(categories).values(
        DEFAULT_CATEGORIES.map((c) => ({
          profileId: profile.id,
          name: c.name,
          type: c.type,
          color: c.color,
          isDefault: true,
        })),
      );
    }

    await getOrCreatePreferences(profile.id);
    return profile;
  } catch (error) {
    dbError('getOrCreateProfile failed:', error);
  }
}

export async function getOrCreatePreferences(profileId: number) {
  try {
    const existing = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.profileId, profileId))
      .limit(1);
    if (existing[0]) return existing[0];

    const [created] = await db
      .insert(userPreferences)
      .values({
        profileId,
        defaultPeriod: 'this_month',
        demoModeEnabled: false,
      })
      .onConflictDoNothing()
      .returning();

    if (created) return created;
    const [reloaded] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.profileId, profileId))
      .limit(1);
    return reloaded;
  } catch (error) {
    dbError('getOrCreatePreferences failed:', error);
  }
}

export async function updatePreferences(
  profileId: number,
  patch: { defaultPeriod?: string; demoModeEnabled?: boolean },
) {
  try {
    await getOrCreatePreferences(profileId);
    const [updated] = await db
      .update(userPreferences)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(userPreferences.profileId, profileId))
      .returning();
    return updated;
  } catch (error) {
    dbError('updatePreferences failed:', error);
  }
}

export async function updateProfile(
  profileId: number,
  patch: {
    fullName?: string;
    currency?: string;
    monthlyIncomeTarget?: string;
    themePreference?: string;
    emailAlerts?: boolean;
    anomalyAlerts?: boolean;
  },
) {
  try {
    const updated = await db
      .update(profiles)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(profiles.id, profileId))
      .returning();
    return updated[0];
  } catch (error) {
    dbError('updateProfile failed:', error);
  }
}

export async function getUserCategories(profileId: number) {
  try {
    const rows = await db
      .select()
      .from(categories)
      .where(or(eq(categories.profileId, profileId), isNull(categories.profileId)))
      .orderBy(categories.type, categories.name);

    const hasOther = rows.some((c) => c.name === 'Other' && c.type === 'expense');
    if (!hasOther) {
      const [inserted] = await db
        .insert(categories)
        .values({
          profileId,
          name: 'Other',
          type: 'expense',
          color: '#64748B',
          isDefault: true,
        })
        .returning();
      if (inserted) return [...rows, inserted];
    }

    return rows;
  } catch (error) {
    dbError('getUserCategories failed:', error);
  }
}

export async function createCategory(
  profileId: number,
  data: { name: string; type: 'expense' | 'income'; color: string },
) {
  try {
    const [created] = await db
      .insert(categories)
      .values({
        profileId,
        name: data.name,
        type: data.type,
        color: data.color,
        isDefault: false,
      })
      .returning();
    return created;
  } catch (error) {
    dbError('createCategory failed:', error);
  }
}

export async function getClassifierForProfile(profileId: number) {
  try {
    const userSamples = await db
      .select()
      .from(mlTrainingSamples)
      .where(or(eq(mlTrainingSamples.profileId, profileId), isNull(mlTrainingSamples.profileId)));

    const combined: TrainingSample[] = [
      ...BASE_TRAINING_CORPUS,
      ...userSamples.map((s) => ({
        description: s.description,
        category: s.category,
        txType: (s.txType === 'income' ? 'income' : 'expense') as 'expense' | 'income',
      })),
    ];

    return {
      classifier: new ExpenseNaiveBayesClassifier(combined),
      samples: combined,
      userSamples,
    };
  } catch (error) {
    dbError('getClassifierForProfile failed:', error);
  }
}

export async function retrainAndEvaluateClassifier(profileId: number) {
  try {
    const { samples, userSamples } = await getClassifierForProfile(profileId);
    const evaluation = evaluateClassifier(samples);

    await db.insert(financialInsights).values({
      profileId,
      insightType: 'classifier_eval',
      title: `Classifier Retrained (${evaluation.totalSamples} samples)`,
      summary: `TF-IDF + Multinomial Naive Bayes 5-fold CV accuracy ${(evaluation.accuracy * 100).toFixed(1)}% (Macro-F1 ${(evaluation.macroF1 * 100).toFixed(1)}%).`,
      severity: evaluation.accuracy >= 0.8 ? 'positive' : 'info',
      metadata: {
        accuracy: evaluation.accuracy,
        macroF1: evaluation.macroF1,
        userSamplesCount: userSamples.length,
      },
    });

    return {
      evaluation,
      userSamplesCount: userSamples.length,
      retrainedAt: new Date().toISOString(),
    };
  } catch (error) {
    dbError('retrainAndEvaluateClassifier failed:', error);
  }
}

export async function getTransactionsForProfile(
  profileId: number,
  filters?: {
    search?: string;
    category?: string;
    type?: string;
    paymentMethod?: string;
    startDate?: string;
    endDate?: string;
  },
) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const conditions = [
      eq(transactions.profileId, profileId),
      eq(transactions.isDemo, prefs.demoModeEnabled),
    ];
    if (filters?.startDate) conditions.push(gte(transactions.date, filters.startDate));
    if (filters?.endDate) conditions.push(lte(transactions.date, filters.endDate));
    if (filters?.category && filters.category !== 'all') {
      conditions.push(eq(transactions.category, filters.category));
    }
    if (filters?.type && filters.type !== 'all') {
      conditions.push(eq(transactions.type, filters.type));
    }
    if (filters?.paymentMethod && filters.paymentMethod !== 'all') {
      conditions.push(eq(transactions.paymentMethod, filters.paymentMethod));
    }

    const rows = await db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.date), desc(transactions.id));

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      return rows.filter(
        (r) =>
          r.description.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.paymentMethod.toLowerCase().includes(q),
      );
    }

    return rows;
  } catch (error) {
    dbError('getTransactionsForProfile failed:', error);
  }
}

export async function recomputeAnomaliesAndAlerts(
  profileId: number,
  notifyNew = true,
  isDemoScope?: boolean,
) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const activeDemoScope = isDemoScope ?? prefs.demoModeEnabled;
    const allRows = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.profileId, profileId), eq(transactions.isDemo, activeDemoScope)));

    const simple: SimpleTx[] = allRows.map((r) => ({
      id: r.id,
      description: r.description,
      amount: Number(r.amount),
      type: r.type === 'income' ? 'income' : 'expense',
      category: r.category,
      date: r.date,
    }));

    const scored = detectAnomaliesIsolationForest(simple);
    const prevAnomalyMap = new Map(allRows.map((r) => [r.id, r.isAnomaly]));

    for (const item of scored) {
      const current = allRows.find((r) => r.id === item.transactionId);
      if (!current) continue;
      if (
        current.isAnomaly !== item.isAnomaly ||
        Math.abs(current.anomalyScore - item.anomalyScore) > 0.01 ||
        current.anomalyReason !== item.reason
      ) {
        await db
          .update(transactions)
          .set({
            isAnomaly: item.isAnomaly,
            anomalyScore: item.anomalyScore,
            anomalyReason: item.reason,
          })
          .where(and(eq(transactions.id, item.transactionId), eq(transactions.profileId, profileId)));

        if (notifyNew && item.isAnomaly && !prevAnomalyMap.get(item.transactionId)) {
          await db.insert(notifications).values({
            profileId,
            title: `Unusual ${current.category} expense detected`,
            message: `${current.description} (${Number(current.amount).toLocaleString()}) scored ${item.anomalyScore.toFixed(2)} on Isolation Forest (${item.ratioToMean.toFixed(1)}x category average).`,
            type: 'anomaly',
          });
        }
      }
    }

    return scored;
  } catch (error) {
    dbError('recomputeAnomaliesAndAlerts failed:', error);
  }
}

function buildDuplicateSignature(date: string, amount: number, description: string, type: string): string {
  return `${date}|${amount.toFixed(2)}|${type}|${description.trim().toLowerCase()}`;
}

export async function createTransaction(
  profileId: number,
  input: {
    description: string;
    amount: number;
    type: 'expense' | 'income';
    category?: string;
    date: string;
    paymentMethod: string;
    notes?: string;
    allowDuplicate?: boolean;
  },
) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const cleanDesc = input.description.trim();

    if (!input.allowDuplicate) {
      const sameDayTxs = await db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.profileId, profileId),
            eq(transactions.date, input.date),
            eq(transactions.isDemo, prefs.demoModeEnabled),
          ),
        );
      const targetSig = buildDuplicateSignature(input.date, input.amount, cleanDesc, input.type);
      const duplicate = sameDayTxs.find(
        (t) =>
          buildDuplicateSignature(t.date, Number(t.amount), t.description, t.type) === targetSig,
      );
      if (duplicate) {
        throw new DuplicateTransactionError(
          `Duplicate detected: "${cleanDesc}" on ${input.date} already exists in your ledger.`,
        );
      }
    }

    const { classifier } = await getClassifierForProfile(profileId);
    const userCats = await getUserCategories(profileId);
    const allowedCats = userCats.filter((c) => c.type === input.type).map((c) => c.name);
    const pred = classifier.predict(cleanDesc, input.type, allowedCats);

    const chosenCategory = input.category?.trim() || pred.predictedCategory;
    const isManuallyCorrected =
      Boolean(input.category?.trim()) && input.category?.trim() !== pred.predictedCategory;

    const [created] = await db
      .insert(transactions)
      .values({
        profileId,
        description: cleanDesc,
        amount: input.amount.toFixed(2),
        type: input.type,
        category: chosenCategory,
        predictedCategory: pred.predictedCategory,
        confidenceScore: pred.confidence,
        isManuallyCorrected,
        date: input.date,
        paymentMethod: input.paymentMethod,
        notes: input.notes?.trim() || '',
        isDemo: prefs.demoModeEnabled,
      })
      .returning();

    if (isManuallyCorrected) {
      await db.insert(mlTrainingSamples).values({
        profileId,
        description: cleanDesc,
        category: chosenCategory,
        txType: input.type,
        source: 'user_correction',
      });
    }

    await recomputeAnomaliesAndAlerts(profileId, true, prefs.demoModeEnabled);
    await checkBudgetThresholds(profileId, input.date.slice(0, 7));

    const [fresh] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, created.id), eq(transactions.profileId, profileId)));

    return fresh ?? created;
  } catch (error) {
    if (error instanceof DuplicateTransactionError) {
      throw error;
    }
    dbError('createTransaction failed:', error);
  }
}

export async function bulkImportTransactions(
  profileId: number,
  rows: Array<{
    description: string;
    amount: number;
    type: 'expense' | 'income';
    category?: string;
    date: string;
    paymentMethod?: string;
    notes?: string;
  }>,
  options?: { isDemo?: boolean },
) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const targetDemo = options?.isDemo ?? prefs.demoModeEnabled;

    const existingRows = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.profileId, profileId), eq(transactions.isDemo, targetDemo)));

    const seenSignatures = new Set(
      existingRows.map((t) =>
        buildDuplicateSignature(t.date, Number(t.amount), t.description, t.type),
      ),
    );

    const { classifier } = await getClassifierForProfile(profileId);
    const userCats = await getUserCategories(profileId);
    const expenseCats = userCats.filter((c) => c.type === 'expense').map((c) => c.name);
    const incomeCats = userCats.filter((c) => c.type === 'income').map((c) => c.name);

    const toInsert: Array<typeof transactions.$inferInsert> = [];
    let skippedDuplicates = 0;

    for (const row of rows) {
      const cleanAmt = Math.abs(row.amount);
      const cleanDesc = row.description.trim();
      const sig = buildDuplicateSignature(row.date, cleanAmt, cleanDesc, row.type);

      if (seenSignatures.has(sig)) {
        skippedDuplicates += 1;
        continue;
      }
      seenSignatures.add(sig);

      const allowed = row.type === 'income' ? incomeCats : expenseCats;
      const pred = classifier.predict(cleanDesc, row.type, allowed);
      const chosen = row.category?.trim() || pred.predictedCategory;
      toInsert.push({
        profileId,
        description: cleanDesc,
        amount: cleanAmt.toFixed(2),
        type: row.type,
        category: chosen,
        predictedCategory: pred.predictedCategory,
        confidenceScore: pred.confidence,
        isManuallyCorrected: Boolean(row.category?.trim()) && row.category?.trim() !== pred.predictedCategory,
        date: row.date,
        paymentMethod: row.paymentMethod?.trim() || 'Bank Transfer',
        notes: row.notes?.trim() || 'Imported via spreadsheet',
        isDemo: targetDemo,
      });
    }

    if (toInsert.length === 0) {
      return { inserted: [], skippedDuplicates };
    }

    const inserted = await db.insert(transactions).values(toInsert).returning();
    await recomputeAnomaliesAndAlerts(profileId, true, targetDemo);
    return { inserted, skippedDuplicates };
  } catch (error) {
    dbError('bulkImportTransactions failed:', error);
  }
}

export async function updateTransaction(
  profileId: number,
  txId: number,
  input: {
    description?: string;
    amount?: number;
    type?: 'expense' | 'income';
    category?: string;
    date?: string;
    paymentMethod?: string;
    notes?: string;
  },
) {
  try {
    const [existing] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, txId), eq(transactions.profileId, profileId)));

    if (!existing) return null;

    const categoryChanged = input.category && input.category !== existing.category;
    const isManuallyCorrected =
      categoryChanged ||
      (input.category && existing.predictedCategory && input.category !== existing.predictedCategory) ||
      existing.isManuallyCorrected;

    const [updated] = await db
      .update(transactions)
      .set({
        description: input.description ?? existing.description,
        amount: input.amount !== undefined ? input.amount.toFixed(2) : existing.amount,
        type: input.type ?? existing.type,
        category: input.category ?? existing.category,
        date: input.date ?? existing.date,
        paymentMethod: input.paymentMethod ?? existing.paymentMethod,
        notes: input.notes ?? existing.notes,
        isManuallyCorrected: Boolean(isManuallyCorrected),
        updatedAt: new Date(),
      })
      .where(and(eq(transactions.id, txId), eq(transactions.profileId, profileId)))
      .returning();

    if (categoryChanged && input.category) {
      await db.insert(mlTrainingSamples).values({
        profileId,
        description: updated.description,
        category: input.category,
        txType: updated.type,
        source: 'user_correction',
      });
    }

    await recomputeAnomaliesAndAlerts(profileId, false, existing.isDemo);
    const [fresh] = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.id, txId), eq(transactions.profileId, profileId)));
    return fresh ?? updated;
  } catch (error) {
    dbError('updateTransaction failed:', error);
  }
}

export async function deleteTransaction(profileId: number, txId: number) {
  try {
    const deleted = await db
      .delete(transactions)
      .where(and(eq(transactions.id, txId), eq(transactions.profileId, profileId)))
      .returning();
    if (deleted.length > 0) {
      await recomputeAnomaliesAndAlerts(profileId, false, deleted[0].isDemo);
    }
    return deleted[0] ?? null;
  } catch (error) {
    dbError('deleteTransaction failed:', error);
  }
}

async function checkBudgetThresholds(profileId: number, month: string) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const monthBudgets = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.profileId, profileId), eq(budgets.month, month)));

    if (monthBudgets.length === 0) return;

    const monthTxs = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.profileId, profileId),
          eq(transactions.isDemo, prefs.demoModeEnabled),
          eq(transactions.type, 'expense'),
          gte(transactions.date, `${month}-01`),
          lte(transactions.date, `${month}-31`),
        ),
      );

    for (const b of monthBudgets) {
      const spent = monthTxs
        .filter((t) => t.category === b.category)
        .reduce((s, t) => s + Number(t.amount), 0);
      const limit = Number(b.monthlyLimit);
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      if (pct >= b.alertThreshold) {
        const title =
          pct >= 100 ? `Budget exceeded: ${b.category}` : `Budget alert: ${b.category} at ${pct.toFixed(0)}%`;
        const existingNotif = await db
          .select()
          .from(notifications)
          .where(and(eq(notifications.profileId, profileId), eq(notifications.title, title)))
          .limit(1);
        if (existingNotif.length === 0) {
          await db.insert(notifications).values({
            profileId,
            title,
            message: `You have spent ${spent.toLocaleString()} of your ${limit.toLocaleString()} ${b.category} budget for ${month}.`,
            type: 'budget',
          });
        }
      }
    }
  } catch (error) {
    console.error('Budget threshold check warning:', error instanceof Error ? error.message : 'Unknown error');
  }
}

export async function getBudgetsForProfile(profileId: number, month?: string) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    const rows = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.profileId, profileId), eq(budgets.month, targetMonth)));

    const monthTxs = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.profileId, profileId),
          eq(transactions.isDemo, prefs.demoModeEnabled),
          eq(transactions.type, 'expense'),
          gte(transactions.date, `${targetMonth}-01`),
          lte(transactions.date, `${targetMonth}-31`),
        ),
      );

    return rows.map((b) => {
      const spent = monthTxs
        .filter((t) => t.category === b.category)
        .reduce((s, t) => s + Number(t.amount), 0);
      return {
        ...b,
        monthlyLimit: Number(b.monthlyLimit),
        spent: Number(spent.toFixed(2)),
      };
    });
  } catch (error) {
    dbError('getBudgetsForProfile failed:', error);
  }
}

export async function upsertBudget(
  profileId: number,
  input: { category: string; monthlyLimit: number; month: string; alertThreshold: number },
) {
  try {
    const existing = await db
      .select()
      .from(budgets)
      .where(
        and(
          eq(budgets.profileId, profileId),
          eq(budgets.category, input.category),
          eq(budgets.month, input.month),
        ),
      )
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(budgets)
        .set({
          monthlyLimit: input.monthlyLimit.toFixed(2),
          alertThreshold: input.alertThreshold,
          updatedAt: new Date(),
        })
        .where(eq(budgets.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(budgets)
      .values({
        profileId,
        category: input.category,
        monthlyLimit: input.monthlyLimit.toFixed(2),
        month: input.month,
        alertThreshold: input.alertThreshold,
      })
      .returning();
    return created;
  } catch (error) {
    dbError('upsertBudget failed:', error);
  }
}

export async function deleteBudget(profileId: number, budgetId: number) {
  try {
    const [deleted] = await db
      .delete(budgets)
      .where(and(eq(budgets.id, budgetId), eq(budgets.profileId, profileId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    dbError('deleteBudget failed:', error);
  }
}

export async function getGoalsForProfile(profileId: number) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const rows = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.profileId, profileId), eq(savingsGoals.isDemo, prefs.demoModeEnabled)))
      .orderBy(desc(savingsGoals.createdAt));

    return rows.map((g) => ({
      ...g,
      targetAmount: Number(g.targetAmount),
      currentAmount: Number(g.currentAmount),
    }));
  } catch (error) {
    dbError('getGoalsForProfile failed:', error);
  }
}

export async function createGoal(
  profileId: number,
  input: {
    title: string;
    targetAmount: number;
    currentAmount: number;
    deadline: string;
    category: string;
    isDemo?: boolean;
  },
) {
  try {
    const prefs = await getOrCreatePreferences(profileId);
    const isDemo = input.isDemo ?? prefs.demoModeEnabled;
    const status = input.currentAmount >= input.targetAmount ? 'completed' : 'active';
    const [created] = await db
      .insert(savingsGoals)
      .values({
        profileId,
        title: input.title.trim(),
        targetAmount: input.targetAmount.toFixed(2),
        currentAmount: input.currentAmount.toFixed(2),
        deadline: input.deadline,
        category: input.category,
        status,
        isDemo,
      })
      .returning();

    if (input.currentAmount > 0) {
      await db.insert(savingsContributions).values({
        goalId: created.id,
        profileId,
        amount: input.currentAmount.toFixed(2),
        note: 'Initial starting balance',
      });
    }

    if (status === 'completed') {
      await db.insert(notifications).values({
        profileId,
        title: `Savings goal reached: ${input.title}`,
        message: `Congratulations! You achieved your target of ${input.targetAmount.toLocaleString()} for ${input.title}.`,
        type: 'goal',
      });
    }
    return {
      ...created,
      targetAmount: Number(created.targetAmount),
      currentAmount: Number(created.currentAmount),
    };
  } catch (error) {
    dbError('createGoal failed:', error);
  }
}

export async function updateGoal(
  profileId: number,
  goalId: number,
  input: {
    title?: string;
    targetAmount?: number;
    currentAmount?: number;
    deadline?: string;
    category?: string;
  },
) {
  try {
    const [existing] = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)));
    if (!existing) return null;

    const target = input.targetAmount ?? Number(existing.targetAmount);
    const current = input.currentAmount ?? Number(existing.currentAmount);
    const status = current >= target ? 'completed' : 'active';

    const [updated] = await db
      .update(savingsGoals)
      .set({
        title: input.title ?? existing.title,
        targetAmount: target.toFixed(2),
        currentAmount: current.toFixed(2),
        deadline: input.deadline ?? existing.deadline,
        category: input.category ?? existing.category,
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)))
      .returning();

    if (existing.status !== 'completed' && status === 'completed') {
      await db.insert(notifications).values({
        profileId,
        title: `Savings goal reached: ${updated.title}`,
        message: `You hit 100% of your ${target.toLocaleString()} savings goal for ${updated.title}!`,
        type: 'goal',
      });
    }
    return {
      ...updated,
      targetAmount: Number(updated.targetAmount),
      currentAmount: Number(updated.currentAmount),
    };
  } catch (error) {
    dbError('updateGoal failed:', error);
  }
}

export async function getGoalContributions(profileId: number, goalId: number) {
  try {
    const [goal] = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)))
      .limit(1);
    if (!goal) return null;

    const rows = await db
      .select()
      .from(savingsContributions)
      .where(and(eq(savingsContributions.goalId, goalId), eq(savingsContributions.profileId, profileId)))
      .orderBy(desc(savingsContributions.contributedAt));

    return rows.map((r) => ({
      ...r,
      amount: Number(r.amount),
    }));
  } catch (error) {
    dbError('getGoalContributions failed:', error);
  }
}

export async function addGoalContribution(
  profileId: number,
  goalId: number,
  amount: number,
  note = '',
) {
  try {
    const [existing] = await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)))
      .limit(1);
    if (!existing) return null;

    const [contribution] = await db
      .insert(savingsContributions)
      .values({
        goalId,
        profileId,
        amount: amount.toFixed(2),
        note: note.trim() || 'Savings contribution',
      })
      .returning();

    const newCurrent = Number(existing.currentAmount) + amount;
    const target = Number(existing.targetAmount);
    const status = newCurrent >= target ? 'completed' : 'active';

    const [updatedGoal] = await db
      .update(savingsGoals)
      .set({
        currentAmount: newCurrent.toFixed(2),
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)))
      .returning();

    if (existing.status !== 'completed' && status === 'completed') {
      await db.insert(notifications).values({
        profileId,
        title: `Savings goal reached: ${updatedGoal.title}`,
        message: `You hit 100% of your ${target.toLocaleString()} savings goal for ${updatedGoal.title}!`,
        type: 'goal',
      });
    }

    return {
      goal: {
        ...updatedGoal,
        targetAmount: Number(updatedGoal.targetAmount),
        currentAmount: Number(updatedGoal.currentAmount),
      },
      contribution: {
        ...contribution,
        amount: Number(contribution.amount),
      },
    };
  } catch (error) {
    dbError('addGoalContribution failed:', error);
  }
}

export async function deleteGoal(profileId: number, goalId: number) {
  try {
    const [deleted] = await db
      .delete(savingsGoals)
      .where(and(eq(savingsGoals.id, goalId), eq(savingsGoals.profileId, profileId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    dbError('deleteGoal failed:', error);
  }
}

export async function getFullMlAnalysis(profileId: number) {
  try {
    const allTxs = await getTransactionsForProfile(profileId);
    const simple: SimpleTx[] = allTxs.map((r) => ({
      id: r.id,
      description: r.description,
      amount: Number(r.amount),
      type: r.type === 'income' ? 'income' : 'expense',
      category: r.category,
      date: r.date,
    }));

    const clusters = analyzeSpendingClusters(simple);
    const forecast = forecastExpenses(simple);
    const anomalies = allTxs
      .filter((t) => t.isAnomaly)
      .map((t) => ({
        id: t.id,
        description: t.description,
        amount: Number(t.amount),
        category: t.category,
        date: t.date,
        paymentMethod: t.paymentMethod,
        anomalyScore: t.anomalyScore,
        anomalyReason: t.anomalyReason,
      }));

    if (!forecast.insufficientData) {
      const existingPred = await db
        .select()
        .from(spendingPredictions)
        .where(
          and(
            eq(spendingPredictions.profileId, profileId),
            eq(spendingPredictions.targetMonth, forecast.targetMonth),
          ),
        )
        .limit(1);

      if (existingPred.length === 0) {
        await db.insert(spendingPredictions).values({
          profileId,
          targetMonth: forecast.targetMonth,
          predictedTotal: forecast.predictedTotal.toFixed(2),
          lowerBound: forecast.lowerBound.toFixed(2),
          upperBound: forecast.upperBound.toFixed(2),
          predictedSavings: forecast.predictedSavings.toFixed(2),
          confidence: forecast.confidence,
          categoryBreakdown: forecast.categoryBreakdown.map((c) => ({
            category: c.category,
            predicted: c.predicted,
            changePct: c.changePct,
          })),
        });
      }
    }

    if (allTxs.length > 0) {
      const existingInsight = await db
        .select()
        .from(financialInsights)
        .where(
          and(
            eq(financialInsights.profileId, profileId),
            eq(financialInsights.title, `Spending Persona: ${clusters.personaName}`),
          ),
        )
        .limit(1);

      if (existingInsight.length === 0) {
        await db.insert(financialInsights).values({
          profileId,
          insightType: 'clustering',
          title: `Spending Persona: ${clusters.personaName}`,
          summary: clusters.personaDescription,
          severity: clusters.featureVector.savingsRate >= 25 ? 'positive' : 'info',
          metadata: clusters.featureVector,
        });
      }
    }

    const { samples, userSamples } = await getClassifierForProfile(profileId);
    const evaluation = evaluateClassifier(samples);

    return {
      clusters,
      forecast,
      anomalies,
      evaluation,
      userTrainingSamples: userSamples,
    };
  } catch (error) {
    dbError('getFullMlAnalysis failed:', error);
  }
}

export async function getNotificationsForProfile(profileId: number) {
  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.profileId, profileId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
  } catch (error) {
    dbError('getNotificationsForProfile failed:', error);
  }
}

export async function markNotificationRead(profileId: number, notifId?: number) {
  try {
    if (notifId) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, notifId), eq(notifications.profileId, profileId)));
    } else {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.profileId, profileId));
    }
  } catch (error) {
    dbError('markNotificationRead failed:', error);
  }
}

export async function getChatSessionsForProfile(profileId: number) {
  try {
    return await db
      .select()
      .from(aiChatSessions)
      .where(eq(aiChatSessions.profileId, profileId))
      .orderBy(desc(aiChatSessions.updatedAt));
  } catch (error) {
    dbError('getChatSessionsForProfile failed:', error);
  }
}

export async function getChatMessages(profileId: number, sessionId: number) {
  try {
    return await db
      .select()
      .from(aiChatMessages)
      .where(and(eq(aiChatMessages.sessionId, sessionId), eq(aiChatMessages.profileId, profileId)))
      .orderBy(aiChatMessages.createdAt);
  } catch (error) {
    dbError('getChatMessages failed:', error);
  }
}

export async function createOrGetChatSession(profileId: number, sessionId?: number, title?: string) {
  try {
    if (sessionId) {
      const [existing] = await db
        .select()
        .from(aiChatSessions)
        .where(and(eq(aiChatSessions.id, sessionId), eq(aiChatSessions.profileId, profileId)));
      if (existing) return existing;
    }
    const [created] = await db
      .insert(aiChatSessions)
      .values({
        profileId,
        title: title?.slice(0, 60) || 'Financial Consultation',
      })
      .returning();
    return created;
  } catch (error) {
    dbError('createOrGetChatSession failed:', error);
  }
}

export async function appendChatMessage(
  profileId: number,
  sessionId: number,
  role: 'user' | 'assistant',
  content: string,
) {
  try {
    const [msg] = await db
      .insert(aiChatMessages)
      .values({ profileId, sessionId, role, content })
      .returning();
    await db
      .update(aiChatSessions)
      .set({ updatedAt: new Date() })
      .where(eq(aiChatSessions.id, sessionId));
    return msg;
  } catch (error) {
    dbError('appendChatMessage failed:', error);
  }
}

export async function seedSampleDatasetForUser(profileId: number) {
  try {
    const existingReal = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.profileId, profileId), eq(transactions.isDemo, false)))
      .limit(1);
    if (existingReal.length > 0) {
      return {
        seeded: false,
        message: 'Account already has real transaction records. Demo mode stays isolated from live ledgers.',
      };
    }

    const existingDemo = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.profileId, profileId), eq(transactions.isDemo, true)))
      .limit(1);
    if (existingDemo.length > 0) {
      await updatePreferences(profileId, { demoModeEnabled: true });
      return { seeded: true, count: 0, message: 'Demo environment enabled.' };
    }

    await updatePreferences(profileId, { demoModeEnabled: true });

    const now = new Date();
    const monthsBack = (offset: number, day: number) => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, Math.min(28, day));
      return d.toISOString().slice(0, 10);
    };

    const sampleTxs: Array<{
      description: string;
      amount: number;
      type: 'expense' | 'income';
      category: string;
      date: string;
      paymentMethod: string;
      notes: string;
    }> = [];

    for (let m = 5; m >= 0; m--) {
      sampleTxs.push(
        { description: 'Tech Corp monthly salary credit', amount: 95000, type: 'income', category: 'Salary', date: monthsBack(m, 1), paymentMethod: 'Bank Transfer', notes: 'Monthly payroll' },
        { description: 'Monthly apartment rent transfer', amount: 24000, type: 'expense', category: 'Housing & Rent', date: monthsBack(m, 3), paymentMethod: 'Bank Transfer', notes: 'Rent' },
        { description: 'Zerodha Nifty 50 SIP mutual fund', amount: 12000, type: 'expense', category: 'Investments', date: monthsBack(m, 5), paymentMethod: 'Net Banking', notes: 'Index SIP' },
        { description: 'BigBasket weekly groceries', amount: 3400 + m * 120, type: 'expense', category: 'Food & Dining', date: monthsBack(m, 7), paymentMethod: 'UPI', notes: 'Groceries' },
        { description: 'BESCOM electricity and Airtel broadband', amount: 2850, type: 'expense', category: 'Utilities & Bills', date: monthsBack(m, 9), paymentMethod: 'UPI', notes: 'Utilities' },
        { description: 'Swiggy food delivery order', amount: 420 + (m % 2) * 80, type: 'expense', category: 'Food & Dining', date: monthsBack(m, 11), paymentMethod: 'UPI', notes: 'Dinner' },
        { description: 'Uber office commute ride', amount: 380, type: 'expense', category: 'Transportation', date: monthsBack(m, 13), paymentMethod: 'Credit Card', notes: 'Commute' },
        { description: 'Indian Oil petrol fuel refill', amount: 2100, type: 'expense', category: 'Transportation', date: monthsBack(m, 15), paymentMethod: 'Credit Card', notes: 'Fuel' },
        { description: 'Amazon household order', amount: 2450 + (5 - m) * 250, type: 'expense', category: 'Shopping', date: monthsBack(m, 17), paymentMethod: 'Credit Card', notes: 'Supplies' },
        { description: 'Netflix and Spotify subscriptions', amount: 899, type: 'expense', category: 'Entertainment', date: monthsBack(m, 19), paymentMethod: 'Credit Card', notes: 'Streaming' },
        { description: 'Zomato weekend lunch', amount: 480, type: 'expense', category: 'Food & Dining', date: monthsBack(m, 22), paymentMethod: 'UPI', notes: 'Lunch' },
        { description: 'Apollo Pharmacy medicine', amount: 650, type: 'expense', category: 'Healthcare', date: monthsBack(m, 24), paymentMethod: 'UPI', notes: 'Pharmacy' },
      );

      if (m % 2 === 0) {
        sampleTxs.push({
          description: 'Client advisory consulting payout',
          amount: 14500,
          type: 'income',
          category: 'Freelance',
          date: monthsBack(m, 18),
          paymentMethod: 'Bank Transfer',
          notes: 'Side project',
        });
      }
    }

    sampleTxs.push({
      description: 'Fine Dining Team Celebration Dinner',
      amount: 6850,
      type: 'expense',
      category: 'Food & Dining',
      date: monthsBack(0, Math.max(2, now.getDate() - 1)),
      paymentMethod: 'Credit Card',
      notes: 'Group celebration dinner',
    });

    await bulkImportTransactions(profileId, sampleTxs, { isDemo: true });

    const currentMonth = now.toISOString().slice(0, 7);
    await upsertBudget(profileId, { category: 'Food & Dining', monthlyLimit: 10000, month: currentMonth, alertThreshold: 80 });
    await upsertBudget(profileId, { category: 'Shopping', monthlyLimit: 6000, month: currentMonth, alertThreshold: 80 });
    await upsertBudget(profileId, { category: 'Transportation', monthlyLimit: 5000, month: currentMonth, alertThreshold: 80 });

    const deadlineDate = new Date(now.getFullYear(), now.getMonth() + 4, 15).toISOString().slice(0, 10);
    await createGoal(profileId, {
      title: 'Buy a Laptop',
      targetAmount: 70000,
      currentAmount: 25000,
      deadline: deadlineDate,
      category: 'Equipment',
      isDemo: true,
    });
    await createGoal(profileId, {
      title: 'Emergency Reserve Fund',
      targetAmount: 200000,
      currentAmount: 132000,
      deadline: new Date(now.getFullYear() + 1, now.getMonth(), 1).toISOString().slice(0, 10),
      category: 'Safety Net',
      isDemo: true,
    });

    return { seeded: true, count: sampleTxs.length };
  } catch (error) {
    dbError('seedSampleDatasetForUser failed:', error);
  }
}

export async function clearDemoDataForUser(profileId: number) {
  try {
    const deletedTxs = await db
      .delete(transactions)
      .where(and(eq(transactions.profileId, profileId), eq(transactions.isDemo, true)))
      .returning();

    const deletedGoals = await db
      .delete(savingsGoals)
      .where(and(eq(savingsGoals.profileId, profileId), eq(savingsGoals.isDemo, true)))
      .returning();

    await updatePreferences(profileId, { demoModeEnabled: false });

    return {
      clearedTransactions: deletedTxs.length,
      clearedGoals: deletedGoals.length,
      demoModeEnabled: false,
    };
  } catch (error) {
    dbError('clearDemoDataForUser failed:', error);
  }
}
