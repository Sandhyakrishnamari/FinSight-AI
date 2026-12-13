import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    avatarUrl: text('avatar_url').notNull().default(''),
    currency: text('currency').notNull().default('INR'),
    monthlyIncomeTarget: numeric('monthly_income_target', { precision: 12, scale: 2 })
      .notNull()
      .default('0'),
    themePreference: text('theme_preference').notNull().default('light'),
    emailAlerts: boolean('email_alerts').notNull().default(true),
    anomalyAlerts: boolean('anomaly_alerts').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('profiles_uid_idx').on(table.uid)],
);

export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id').references(() => profiles.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull().default('expense'), // 'expense' | 'income'
    color: text('color').notNull().default('#2563EB'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('categories_profile_idx').on(table.profileId)],
);

export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    description: text('description').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    type: text('type').notNull().default('expense'), // 'expense' | 'income'
    category: text('category').notNull(),
    predictedCategory: text('predicted_category').notNull().default(''),
    confidenceScore: real('confidence_score').notNull().default(0),
    isManuallyCorrected: boolean('is_manually_corrected').notNull().default(false),
    isAnomaly: boolean('is_anomaly').notNull().default(false),
    anomalyScore: real('anomaly_score').notNull().default(0),
    anomalyReason: text('anomaly_reason').notNull().default(''),
    date: text('date').notNull(), // YYYY-MM-DD
    paymentMethod: text('payment_method').notNull().default('UPI'),
    notes: text('notes').notNull().default(''),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('transactions_profile_date_idx').on(table.profileId, table.date),
    index('transactions_profile_category_idx').on(table.profileId, table.category),
  ],
);

export const budgets = pgTable(
  'budgets',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    monthlyLimit: numeric('monthly_limit', { precision: 12, scale: 2 }).notNull(),
    month: text('month').notNull(), // YYYY-MM
    alertThreshold: integer('alert_threshold').notNull().default(80),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('budgets_profile_month_idx').on(table.profileId, table.month)],
);

export const savingsGoals = pgTable(
  'savings_goals',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    targetAmount: numeric('target_amount', { precision: 12, scale: 2 }).notNull(),
    currentAmount: numeric('current_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    deadline: text('deadline').notNull(), // YYYY-MM-DD
    category: text('category').notNull().default('General'),
    status: text('status').notNull().default('active'), // 'active' | 'completed'
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('savings_goals_profile_idx').on(table.profileId)],
);

export const savingsContributions = pgTable(
  'savings_contributions',
  {
    id: serial('id').primaryKey(),
    goalId: integer('goal_id')
      .references(() => savingsGoals.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    note: text('note').notNull().default(''),
    contributedAt: timestamp('contributed_at').defaultNow().notNull(),
  },
  (table) => [index('savings_contributions_goal_idx').on(table.goalId)],
);

export const userPreferences = pgTable(
  'user_preferences',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    defaultPeriod: text('default_period').notNull().default('this_month'),
    demoModeEnabled: boolean('demo_mode_enabled').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_preferences_profile_idx').on(table.profileId)],
);

export const financialInsights = pgTable(
  'financial_insights',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    insightType: text('insight_type').notNull(), // 'clustering' | 'anomaly' | 'forecast' | 'savings'
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    severity: text('severity').notNull().default('info'), // 'info' | 'warning' | 'positive'
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('financial_insights_profile_idx').on(table.profileId)],
);

export const spendingPredictions = pgTable(
  'spending_predictions',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    targetMonth: text('target_month').notNull(), // YYYY-MM
    predictedTotal: numeric('predicted_total', { precision: 12, scale: 2 }).notNull(),
    lowerBound: numeric('lower_bound', { precision: 12, scale: 2 }).notNull(),
    upperBound: numeric('upper_bound', { precision: 12, scale: 2 }).notNull(),
    predictedSavings: numeric('predicted_savings', { precision: 12, scale: 2 }).notNull(),
    confidence: real('confidence').notNull().default(0.75),
    categoryBreakdown: jsonb('category_breakdown')
      .$type<Array<{ category: string; predicted: number; changePct: number }>>()
      .default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('spending_predictions_profile_idx').on(table.profileId, table.targetMonth)],
);

export const aiChatSessions = pgTable(
  'ai_chat_sessions',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull().default('New Financial Conversation'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_chat_sessions_profile_idx').on(table.profileId)],
);

export const aiChatMessages = pgTable(
  'ai_chat_messages',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => aiChatSessions.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // 'user' | 'assistant'
    content: text('content').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ai_chat_messages_session_idx').on(table.sessionId)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('insight'), // 'anomaly' | 'budget' | 'goal' | 'insight'
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_profile_idx').on(table.profileId)],
);

export const mlTrainingSamples = pgTable(
  'ml_training_samples',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id').references(() => profiles.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    category: text('category').notNull(),
    txType: text('tx_type').notNull().default('expense'),
    source: text('source').notNull().default('user_correction'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ml_training_samples_profile_idx').on(table.profileId)],
);

export const profilesRelations = relations(profiles, ({ many }) => ({
  transactions: many(transactions),
  categories: many(categories),
  budgets: many(budgets),
  savingsGoals: many(savingsGoals),
  financialInsights: many(financialInsights),
  spendingPredictions: many(spendingPredictions),
  aiChatSessions: many(aiChatSessions),
  notifications: many(notifications),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  profile: one(profiles, {
    fields: [transactions.profileId],
    references: [profiles.id],
  }),
}));

export const aiChatSessionsRelations = relations(aiChatSessions, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [aiChatSessions.profileId],
    references: [profiles.id],
  }),
  messages: many(aiChatMessages),
}));

export const aiChatMessagesRelations = relations(aiChatMessages, ({ one }) => ({
  session: one(aiChatSessions, {
    fields: [aiChatMessages.sessionId],
    references: [aiChatSessions.id],
  }),
}));
