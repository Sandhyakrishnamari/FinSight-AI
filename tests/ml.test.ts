import assert from 'node:assert/strict';
import {
  analyzeSpendingClusters,
  BASE_TRAINING_CORPUS,
  detectAnomaliesIsolationForest,
  evaluateClassifier,
  ExpenseNaiveBayesClassifier,
  forecastExpenses,
  type SimpleTx,
} from '../src/ml/engine.ts';

// 1. Test TF-IDF + Multinomial Naive Bayes Categorization
const classifier = new ExpenseNaiveBayesClassifier(BASE_TRAINING_CORPUS);
const predFood = classifier.predict('Swiggy food order', 'expense');
assert.equal(predFood.predictedCategory, 'Food & Dining');
assert.ok(predFood.confidence > 0.4, `Expected confidence > 0.4, got ${predFood.confidence}`);

const predRide = classifier.predict('Uber ride', 'expense');
assert.equal(predRide.predictedCategory, 'Transportation');

const predShop = classifier.predict('Amazon shopping', 'expense');
assert.equal(predShop.predictedCategory, 'Shopping');

// 2. Test 5-fold Cross-Validation Evaluation
const evalResult = evaluateClassifier(BASE_TRAINING_CORPUS);
assert.ok(evalResult.accuracy >= 0.7, `Expected 5-fold CV accuracy >= 0.7, got ${evalResult.accuracy}`);

// 3. Test Isolation Forest Anomaly Detection
const sampleTxs: SimpleTx[] = [
  { id: 1, description: 'Swiggy lunch', amount: 250, type: 'expense', category: 'Food & Dining', date: '2026-09-01' },
  { id: 2, description: 'Zomato dinner', amount: 340, type: 'expense', category: 'Food & Dining', date: '2026-09-04' },
  { id: 3, description: 'Cafe coffee', amount: 220, type: 'expense', category: 'Food & Dining', date: '2026-09-07' },
  { id: 4, description: 'Swiggy snacks', amount: 310, type: 'expense', category: 'Food & Dining', date: '2026-09-10' },
  { id: 5, description: 'Biryani bowl', amount: 420, type: 'expense', category: 'Food & Dining', date: '2026-09-14' },
  { id: 6, description: 'Lunch combo', amount: 290, type: 'expense', category: 'Food & Dining', date: '2026-09-18' },
  { id: 7, description: 'Luxury banquet dinner', amount: 5000, type: 'expense', category: 'Food & Dining', date: '2026-09-21' },
  { id: 8, description: 'Monthly salary', amount: 90000, type: 'income', category: 'Salary', date: '2026-09-01' },
  { id: 9, description: 'Swiggy dinner', amount: 360, type: 'expense', category: 'Food & Dining', date: '2026-10-02' },
  { id: 10, description: 'Monthly salary', amount: 90000, type: 'income', category: 'Salary', date: '2026-10-01' },
];

const anomalies = detectAnomaliesIsolationForest(sampleTxs);
const highOutlier = anomalies.find((a) => a.transactionId === 7);
const normalLunch = anomalies.find((a) => a.transactionId === 1);
assert.ok(highOutlier?.isAnomaly, 'Expected ₹5,000 food transaction to be flagged as unusual');
assert.equal(normalLunch?.isAnomaly, false, 'Normal ₹250 lunch should not be flagged');

// 4. Test K-Means Clustering
const clusters = analyzeSpendingClusters(sampleTxs);
assert.ok(clusters.personaName.length > 0);
assert.equal(clusters.monthlyClusters.length, 2);

// 5. Test Time-Series Expense Forecasting & Graceful Insufficient Data
const singleMonthForecast = forecastExpenses(sampleTxs.filter((t) => t.date.startsWith('2026-09')));
assert.equal(singleMonthForecast.insufficientData, true);

const multiMonthForecast = forecastExpenses(sampleTxs);
assert.equal(multiMonthForecast.insufficientData, false);
assert.ok(multiMonthForecast.predictedTotal > 0);
assert.ok(multiMonthForecast.upperBound >= multiMonthForecast.predictedTotal);

console.log('All ML pipeline tests passed:', {
  cvAccuracy: evalResult.accuracy,
  cvMacroF1: evalResult.macroF1,
  outlierScore: highOutlier?.anomalyScore,
  persona: clusters.personaName,
  forecastNextMonth: multiMonthForecast.targetMonth,
  predictedTotal: multiMonthForecast.predictedTotal,
});
