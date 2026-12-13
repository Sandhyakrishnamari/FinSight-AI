# FinSight AI — System Architecture

## 1. High-Level Architecture

FinSight AI is a full-stack personal finance intelligence platform built on a unified TypeScript architecture:

- **Frontend (`src/`)**: React 19 + TypeScript + Vite SPA styled with Tailwind CSS v4 (supporting both Light and Dark themes), Recharts visualizations, Lucide icons, `read-excel-file` + RFC-4180 CSV parser for bank statement imports, and `jspdf` + `jspdf-autotable` for PDF financial statements.
- **Backend (`server.ts`)**: Express REST API running on Node.js (`tsx server.ts`) with Vite middleware in development and static asset serving in production. Protected by Firebase Admin ID-token verification (`requireAuth`), Zod input validation (`src/lib/validation.ts`), strict CORS allowlisting, and sliding-window rate limiting (`src/middleware/rateLimit.ts`).
- **Database (`src/db/`)**: Cloud SQL for PostgreSQL managed through Drizzle ORM (`drizzle-orm/pg-core` + `pg.Pool`). Every financial record is scoped strictly to the authenticated user's `profileId` and isolated between live records (`is_demo = false`) and sample demo records (`is_demo = true`).
- **Machine Learning (`src/ml/engine.ts`)**: Native TypeScript ML pipeline running server-side against verified PostgreSQL data.
- **Generative AI (`src/lib/gemini.ts`)**: Server-side `@google/genai` (`gemini-4-hydrogen`) grounded strictly in serialized database snapshots for the Conversational Financial Assistant and Monthly/Annual Executive Report Summaries.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
  profiles ||--o{ categories : owns
  profiles ||--o{ transactions : owns
  profiles ||--o{ budgets : sets
  profiles ||--o{ savings_goals : tracks
  profiles ||--|| user_preferences : configures
  profiles ||--o{ financial_insights : receives
  profiles ||--o{ spending_predictions : receives
  profiles ||--o{ ai_chat_sessions : starts
  profiles ||--o{ notifications : receives
  profiles ||--o{ ml_training_samples : provides
  savings_goals ||--o{ savings_contributions : logs
  ai_chat_sessions ||--o{ ai_chat_messages : contains
```

## 3. Machine Learning Pipeline (`src/ml/engine.ts`)

1. **Expense Categorization (TF-IDF + Multinomial Naive Bayes)**:
   - Tokenizes descriptions into unigrams, word bigrams, and 5-character prefix stems while removing generic payment noise (`upi`, `txn`, `ref`, `pay`).
   - Computes TF-IDF weights with Laplace smoothing (`alpha = 0.05`) and softmax probability calibration for confidence scores.
   - Evaluates model performance via **5-fold stratified cross-validation** (`evaluateClassifier`).
   - User category corrections are persisted in `ml_training_samples` and incorporated when the user runs explicit retraining (`POST /api/ml/retrain`).

2. **Spending Behavior Clustering (K-Means)**:
   - Aggregates monthly transactions into 5D normalized behavioral feature vectors: `[foodShare, shoppingShare, transportShare, essentialShare, savingsRate]`.
   - Runs iterative K-Means clustering across canonical financial personas (`High Savings Builder`, `Culinary & Dining Heavy`, `Frequent Retail Shopper`, `Commute & Mobility Driven`, `Balanced Essentials Focused`) with silhouette separation estimation.

3. **Unusual Transaction Detection (Isolation Forest)**:
   - Constructs a 64-tree Isolation Forest over `[log1p(amount), category_z_score, log1p(category_ratio)]` using deterministic subsampling.
   - Flags upward statistical outliers (`score >= 0.61` and `ratio >= 2.2x` category mean) for review—explicitly distinguishing statistical outliers from confirmed fraud.

4. **Expense Forecasting (OLS Linear Regression + Exponential Smoothing)**:
   - Requires at least 2 distinct months of history; returns `insufficientData: true` cleanly otherwise.
   - Blends Ordinary Least Squares regression (`y = a + b*x`) with Exponential Smoothing (`alpha = 0.45`), computes residual standard error for an 85% prediction interval (`lowerBound`, `upperBound`), and projects category-level changes.

## 4. Security & Data Isolation

- **Authentication**: Firebase ID tokens verified server-side on every protected `/api/*` endpoint (`src/middleware/auth.ts`).
- **Tenant Isolation**: Every PostgreSQL select, insert, update, and delete checks `profileId === authenticatedProfile.id`.
- **Demo Isolation**: Sample datasets write `isDemo = true` and enable `user_preferences.demoModeEnabled = true`. Exiting demo mode deletes only `isDemo = true` records and leaves real user records untouched.
- **Secrets Management**: `GEMINI_API_KEY` and `SQL_*` database credentials live exclusively in server environment variables and are never exposed to the browser bundle.
