# FinSight AI — Intelligent Financial Companion

**"Understand Your Money. Predict Your Future. Make Smarter Decisions."**

FinSight AI is a full-stack personal finance intelligence platform combining interactive cash-flow analytics, PostgreSQL persistence, Firebase authentication, native Machine Learning models, and grounded Gemini AI insights.

## Core Capabilities

- **Authentication & Privacy**: Firebase Authentication (Google OAuth, Email/Password, Password Reset) with server-side ID token verification and strict per-user `profileId` isolation in Cloud SQL PostgreSQL.
- **Demo vs Live Isolation**: Optional 6-month sample environment (`is_demo = true`) with a visible banner and one-click exit that never mixes with or deletes real user records.
- **Expense Ledger & Statement Import**: CRUD ledger with duplicate transaction detection (`409 DUPLICATE_TRANSACTION` guard + batch deduplication), CSV export, and `.csv`/`.xlsx` import (`read-excel-file`).
- **Machine Learning (`src/ml/engine.ts`)**:
  - **Expense Categorization**: TF-IDF + Multinomial Naive Bayes with 5-fold stratified cross-validation and explicit model retraining (`POST /api/ml/retrain`).
  - **Spending Clustering**: 5D K-Means behavioral personas (`High Savings Builder`, etc.).
  - **Unusual Transaction Detection**: 64-tree Isolation Forest distinguishing statistical outliers from confirmed fraud.
  - **Expense Forecasting**: Hybrid OLS regression + Exponential Smoothing with 85% prediction intervals.
- **Budgets, Savings Contributions & Reports**: Category budgets with alert thresholds, savings goals with contribution ledger and required monthly pace calculations, and Monthly + Annual PDF/CSV reports with grounded Gemini executive summaries.

## Documentation

- [System Architecture & ER Diagram](./docs/architecture.md)
- [REST API Reference](./docs/api-documentation.md)

## Local Development & Verification

```bash
npm run lint
npx tsx tests/ml.test.ts
npx tsx tests/edge-cases.test.ts
npm run build
```
