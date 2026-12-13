# FinSight AI — Intelligent Financial Companion

**"Understand Your Money. Predict Your Future. Make Smarter Decisions."**

## Architecture Overview

FinSight AI is a full-stack personal finance intelligence platform built with:

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Light & Dark themes), Recharts, Lucide Icons, SheetJS (`xlsx`) for CSV/Excel imports, and jsPDF for PDF exports.
- **Backend**: Node.js + Express (`server.ts`) REST API with Zod request validation, sliding-window rate limiting, and Firebase Admin ID-token verification (`requireAuth`).
- **Database**: Cloud SQL for PostgreSQL managed via Drizzle ORM (`src/db/schema.ts`, `src/db/drizzle.config.ts`).
- **Authentication**: Firebase Authentication (Google OAuth Sign-In, Email/Password login & registration, Password Reset).
- **AI & Machine Learning (`src/ml/engine.ts`, `src/lib/gemini.ts`)**:
  - **Expense Categorization**: TF-IDF + Multinomial Naive Bayes with unigram, word-bigram, and subword n-gram features, Laplace smoothing, calibrated confidence scores, active learning from user corrections, and 5-fold cross-validation.
  - **Spending Pattern Analysis**: K-Means Clustering across 5-dimensional monthly behavioral allocation vectors (`foodShare`, `shoppingShare`, `transportShare`, `essentialShare`, `savingsRate`).
  - **Unusual Transaction Detection**: 64-tree Isolation Forest computing exact Liu-Ting-Zhou anomaly scores against category-specific baselines, clearly separating statistical outliers from confirmed fraud.
  - **Expense Forecasting**: Ordinary Least Squares trend regression blended with Exponential Smoothing and 85% prediction intervals.
  - **AI Financial Assistant & Monthly Summaries**: Server-side `@google/genai` (`gemini-4-hydrogen`) grounded strictly in the authenticated user's PostgreSQL financial records.

## Database ER Summary

Normalized PostgreSQL schema (`src/db/schema.ts`):
- `profiles` (1) ──▶ (N) `transactions`, `categories`, `budgets`, `savings_goals`, `financial_insights`, `spending_predictions`, `ai_chat_sessions`, `notifications`, `ml_training_samples`
- `ai_chat_sessions` (1) ──▶ (N) `ai_chat_messages`

## Key API Endpoints

All `/api/*` routes (except `/api/health`) require `Authorization: Bearer <Firebase_ID_Token>`.

- `GET /api/profile`, `PATCH /api/profile` — User profile and workspace settings
- `GET /api/dashboard?period=...` — Live KPI metrics, health indicators, charts, and forecast
- `GET/POST/PUT/DELETE /api/transactions`, `POST /api/transactions/import` — Transaction CRUD and CSV/Excel batch import
- `POST /api/ml/categorize`, `GET /api/ml/analysis`, `POST/DELETE /api/ml/training-samples` — ML inference, evaluation, and training set management
- `GET/POST/DELETE /api/budgets`, `GET/POST/PATCH/DELETE /api/goals` — Budgets & savings goals
- `GET /api/reports/monthly?month=YYYY-MM&includeAi=true` — Monthly statement and AI narrative
- `GET /api/assistant/sessions`, `POST /api/assistant/chat` — Conversational AI assistant
- `GET /api/notifications`, `POST /api/notifications/read` — Alerts management

## Verification & Testing

Run the TypeScript compiler, ML test suite, and build:

```bash
npm run lint
npx tsx tests/ml.test.ts
npm run build
```
