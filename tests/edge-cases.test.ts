import assert from 'node:assert/strict';
import type { Response, NextFunction } from 'express';
import {
  analyzeSpendingClusters,
  BASE_TRAINING_CORPUS,
  detectAnomaliesIsolationForest,
  evaluateClassifier,
  ExpenseNaiveBayesClassifier,
  forecastExpenses,
} from '../src/ml/engine.ts';
import {
  bulkImportSchema,
  goalContributionSchema,
  goalCreateSchema,
  txCreateSchema,
} from '../src/lib/validation.ts';
import { requireAuth, type AuthRequest } from '../src/middleware/auth.ts';

// 1. Empty history across all ML modules
{
  const emptyClusters = analyzeSpendingClusters([]);
  assert.equal(emptyClusters.personaName, 'Insufficient Data');
  assert.equal(emptyClusters.monthlyClusters.length, 0);

  const emptyAnomalies = detectAnomaliesIsolationForest([]);
  assert.equal(emptyAnomalies.length, 0);

  const emptyForecast = forecastExpenses([]);
  assert.equal(emptyForecast.insufficientData, true);
  assert.equal(emptyForecast.predictedTotal, 0);
}

// 2. Insufficient forecasting data (< 2 months)
{
  const oneMonthOnly = [
    { id: 1, description: 'Swiggy', amount: 450, type: 'expense' as const, category: 'Food & Dining', date: '2026-08-05' },
    { id: 2, description: 'Uber', amount: 300, type: 'expense' as const, category: 'Transportation', date: '2026-08-10' },
  ];
  const fc = forecastExpenses(oneMonthOnly);
  assert.equal(fc.insufficientData, true);
  assert.equal(fc.historicalMonthsCount, 1);
}

// 3. Invalid transaction amounts, dates, and descriptions (Zod validation)
{
  const negAmount = txCreateSchema.safeParse({
    description: 'Coffee',
    amount: -50,
    type: 'expense',
    date: '2026-09-10',
    paymentMethod: 'UPI',
  });
  assert.equal(negAmount.success, false, 'Negative amount must be rejected');

  const zeroAmount = txCreateSchema.safeParse({
    description: 'Coffee',
    amount: 0,
    type: 'expense',
    date: '2026-09-10',
    paymentMethod: 'UPI',
  });
  assert.equal(zeroAmount.success, false, 'Zero amount must be rejected');

  const badDate = txCreateSchema.safeParse({
    description: 'Coffee',
    amount: 120,
    type: 'expense',
    date: '10/09/2026',
    paymentMethod: 'UPI',
  });
  assert.equal(badDate.success, false, 'Non-ISO date must be rejected');

  const emptyDesc = txCreateSchema.safeParse({
    description: '   ',
    amount: 120,
    type: 'expense',
    date: '2026-09-10',
    paymentMethod: 'UPI',
  });
  assert.equal(emptyDesc.success, false, 'Whitespace-only description must be rejected');
}

// 4. Malformed CSV / bulk import validation & empty batch guard
{
  const emptyImport = bulkImportSchema.safeParse({ rows: [] });
  assert.equal(emptyImport.success, false, 'Empty CSV/Excel import rows must fail validation');

  const badRowImport = bulkImportSchema.safeParse({
    rows: [{ description: 'Test', amount: 'not-a-number', type: 'expense', date: '2026-09-10' }],
  });
  assert.equal(badRowImport.success, false, 'Non-numeric CSV amount must fail validation');
}

// 5. Savings goal & contribution validation
{
  const invalidGoal = goalCreateSchema.safeParse({
    title: 'Emergency Fund',
    targetAmount: -1000,
    deadline: '2027-01-01',
  });
  assert.equal(invalidGoal.success, false, 'Negative target amount must be rejected');

  const invalidContribution = goalContributionSchema.safeParse({
    amount: 0,
    note: 'Invalid deposit',
  });
  assert.equal(invalidContribution.success, false, 'Zero savings contribution must be rejected');
}

// 6. Unauthorized request handling (requireAuth returns 401 when token missing or malformed)
async function testUnauthorizedAuthMiddleware() {
  const createMockRes = () => {
    let statusCode = 200;
    let body: unknown = null;
    const res = {
      status(code: number) {
        statusCode = code;
        return res;
      },
      json(payload: unknown) {
        body = payload;
        return res;
      },
    } as unknown as Response;
    return {
      res,
      getResult: () => ({ statusCode, body }),
    };
  };

  let nextCalled = false;
  const next: NextFunction = () => {
    nextCalled = true;
  };

  // Missing Authorization header
  const mock1 = createMockRes();
  await requireAuth({ headers: {} } as AuthRequest, mock1.res, next);
  assert.equal(nextCalled, false);
  assert.equal(mock1.getResult().statusCode, 401);

  // Empty Bearer token
  const mock2 = createMockRes();
  await requireAuth({ headers: { authorization: 'Bearer   ' } } as AuthRequest, mock2.res, next);
  assert.equal(nextCalled, false);
  assert.equal(mock2.getResult().statusCode, 401);
}

// 7. Classifier retraining incorporates custom user training sample
{
  const customSamples = [
    ...BASE_TRAINING_CORPUS,
    { description: 'Blue Tokai Roasters Espresso', category: 'Food & Dining', txType: 'expense' as const },
    { description: 'Blue Tokai Cold Brew Coffee', category: 'Food & Dining', txType: 'expense' as const },
  ];
  const retrained = new ExpenseNaiveBayesClassifier(customSamples);
  const pred = retrained.predict('Blue Tokai Espresso', 'expense');
  assert.equal(pred.predictedCategory, 'Food & Dining');

  const evalRes = evaluateClassifier(customSamples);
  assert.ok(evalRes.accuracy >= 0.85, `Expected CV accuracy >= 0.85, got ${evalRes.accuracy}`);
}

testUnauthorizedAuthMiddleware()
  .then(() => {
    console.log('All edge-case & security middleware tests passed.');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
