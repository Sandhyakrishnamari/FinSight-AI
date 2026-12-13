# FinSight AI — REST API Documentation

All endpoints under `/api/*` (except `GET /api/health`) require a valid Firebase ID token:

```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

Rate limits: `180 req/min` on `/api/*` and `25 req/min` on `/api/assistant/chat`.

---

## Health & Identity

### `GET /api/health`
Public health probe.
- **200**: `{ "status": "ok", "service": "FinSight AI" }`

### `GET /api/profile`
Fetches or provisions the authenticated user's profile, categories, and workspace preferences.
- **200**: `{ profile, categories, preferences }`
- **401**: Missing or invalid token.

### `PATCH /api/profile`
Updates profile fields (`fullName`, `currency`, `monthlyIncomeTarget`, `themePreference`, `emailAlerts`, `anomalyAlerts`, `defaultPeriod`).
- **400**: Validation failure.

### `POST /api/categories`
Creates a custom category (`name`, `type: 'expense' | 'income'`, `color: '#RRGGBB'`).
- **201**: `{ category }`

---

## Dashboard

### `GET /api/dashboard`
Query params: `period` (`this_week | this_month | last_month | last_3_months | last_6_months | custom`), `startDate`, `endDate`.
- **200**: Returns `demoMode`, `period`, `metrics`, `healthIndicators`, `monthlyChart`, `categoryDistribution`, `recentTransactions`, `forecast`, `budgetsCount`, `goalsCount`.

---

## Transactions & Statement Import

### `GET /api/transactions`
Query params: `search`, `category`, `type`, `paymentMethod`, `startDate`, `endDate`.
- **200**: `{ transactions }`

### `POST /api/transactions`
Body: `{ description, amount (> 0), type: 'expense' | 'income', category?, date (YYYY-MM-DD), paymentMethod, notes?, allowDuplicate? }`
- **201**: `{ transaction }` (scored by ML classifier and Isolation Forest)
- **400**: Invalid fields or non-positive amount.
- **409**: `{ error, code: 'DUPLICATE_TRANSACTION' }` when a matching `(date, amount, type, description)` exists and `allowDuplicate` is not `true`.

### `POST /api/transactions/import`
Body: `{ rows: Array<{ description, amount, type, category?, date, paymentMethod?, notes? }> }` (1 to 500 rows)
- Deduplicates against existing ledger rows and intra-batch duplicates.
- **201**: `{ importedCount, skippedDuplicates }`

### `PUT /api/transactions/:id`
Updates a transaction owned by the authenticated profile and records category corrections into `ml_training_samples`.
- **200**: `{ transaction }` | **404**: Not found.

### `DELETE /api/transactions/:id`
Deletes a transaction owned by the authenticated profile and recomputes anomalies.
- **200**: `{ deletedId }` | **404**: Not found.

---

## Machine Learning

### `POST /api/ml/categorize`
Body: `{ description, type: 'expense' | 'income' }`
- **200**: `{ prediction: { predictedCategory, confidence, alternatives } }`

### `GET /api/ml/analysis`
Runs K-Means clustering, Isolation Forest anomaly listing, OLS + EMA forecasting, and 5-fold cross-validation evaluation.
- **200**: `{ clusters, forecast, anomalies, evaluation, userTrainingSamples }`

### `POST /api/ml/training-samples`
Body: `{ description, category, txType }`
- **201**: `{ sample }`

### `POST /api/ml/retrain`
Explicitly retrains the TF-IDF + Multinomial Naive Bayes classifier using `BASE_TRAINING_CORPUS` plus the user's `ml_training_samples` and records updated 5-fold CV metrics.
- **200**: `{ evaluation, userSamplesCount, retrainedAt }`

### `DELETE /api/ml/training-samples/:id`
Deletes a user-owned training sample.

---

## Budgets & Savings Goals

### `GET /api/budgets?month=YYYY-MM`
### `POST /api/budgets`
Body: `{ category, monthlyLimit, month (YYYY-MM), alertThreshold (10-100) }`
### `DELETE /api/budgets/:id`

### `GET /api/goals`
### `POST /api/goals`
Body: `{ title, targetAmount, currentAmount, deadline (YYYY-MM-DD), category }`
### `PATCH /api/goals/:id`
### `DELETE /api/goals/:id`

### `GET /api/goals/:id/contributions`
Returns contribution history for the specified goal.
- **200**: `{ contributions }` | **404**: Goal not found.

### `POST /api/goals/:id/contributions`
Body: `{ amount (> 0), note? }`
Atomically logs a contribution in `savings_contributions` and updates `savings_goals.currentAmount` & completion status.
- **201**: `{ goal, contribution }`

---

## Reports, Assistant & Demo Isolation

### `GET /api/reports/monthly?month=YYYY-MM&includeAi=true|false`
Returns monthly totals, month-over-month delta, category breakdown, unusual transactions, and optional Gemini executive summary.

### `GET /api/reports/annual?year=YYYY&includeAi=true|false`
Returns full-year totals, savings rate, peak spending month, 12-month series, category breakdown, unusual transactions, and optional Gemini annual executive summary.

### `GET /api/assistant/sessions?sessionId=...`
### `POST /api/assistant/chat`
Body: `{ sessionId?, message }` — Grounded Gemini response using live PostgreSQL metrics.

### `GET /api/notifications`
### `POST /api/notifications/read`

### `POST /api/demo-seed`
Provisions an isolated 6-month demo dataset (`is_demo = true`) for new accounts without real records.

### `POST /api/demo/clear`
Exits Demo Mode and deletes only `is_demo = true` records, leaving real user data intact.
