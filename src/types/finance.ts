export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'SGD';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  currency: CurrencyCode;
  monthlyIncomeTarget: string;
  themePreference: 'light' | 'dark';
  emailAlerts: boolean;
  anomalyAlerts: boolean;
  createdAt: string;
}

export interface UserPreferences {
  id: number;
  profileId: number;
  defaultPeriod: string;
  demoModeEnabled: boolean;
  updatedAt: string;
}

export interface CategoryItem {
  id: number;
  profileId: number | null;
  name: string;
  type: 'expense' | 'income';
  color: string;
  isDefault: boolean;
}

export interface TransactionItem {
  id: number;
  profileId: number;
  description: string;
  amount: number;
  type: 'expense' | 'income';
  category: string;
  predictedCategory: string;
  confidenceScore: number;
  isManuallyCorrected: boolean;
  isAnomaly: boolean;
  anomalyScore: number;
  anomalyReason: string;
  date: string;
  paymentMethod: string;
  notes: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface ForecastOutput {
  targetMonth: string;
  insufficientData: boolean;
  historicalMonthsCount: number;
  predictedTotal: number;
  lowerBound: number;
  upperBound: number;
  predictedIncome: number;
  predictedSavings: number;
  confidence: number;
  historicalSeries: Array<{ month: string; actual: number; income: number; trend: number }>;
  categoryBreakdown: Array<{
    category: string;
    lastMonth: number;
    predicted: number;
    changePct: number;
  }>;
}

export interface SpendingClusterResult {
  personaName: string;
  personaDescription: string;
  clusterIndex: number;
  silhouetteEstimate: number;
  featureVector: {
    foodShare: number;
    shoppingShare: number;
    transportShare: number;
    essentialShare: number;
    savingsRate: number;
  };
  monthlyClusters: Array<{
    month: string;
    clusterLabel: string;
    totalSpend: number;
    savingsRate: number;
    dominantCategory: string;
  }>;
  clusterDistribution: Array<{
    cluster: string;
    monthsCount: number;
    avgSpend: number;
  }>;
}

export interface ClassifierEvaluation {
  accuracy: number;
  macroF1: number;
  totalSamples: number;
  folds: number;
  perCategory: Array<{
    category: string;
    precision: number;
    recall: number;
    f1: number;
    support: number;
  }>;
}

export interface BudgetItem {
  id: number;
  profileId: number;
  category: string;
  monthlyLimit: number;
  spent: number;
  month: string;
  alertThreshold: number;
}

export interface SavingsGoalItem {
  id: number;
  profileId: number;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  category: string;
  status: 'active' | 'completed';
  isDemo?: boolean;
}

export interface SavingsContributionItem {
  id: number;
  goalId: number;
  profileId: number;
  amount: number;
  note: string;
  contributedAt: string;
}

export interface AnnualReportData {
  year: string;
  currency: CurrencyCode;
  totalIncome: number;
  totalExpenses: number;
  totalSavings: number;
  savingsRatePct: number;
  highestCategory: { category: string; amount: number; sharePct: number } | null;
  peakSpendingMonth: { month: string; income: number; expenses: number; savings: number } | null;
  monthlySeries: Array<{ month: string; income: number; expenses: number; savings: number }>;
  categoryBreakdown: Array<{ category: string; amount: number; sharePct: number }>;
  unusualTransactions: Array<{
    id: number;
    description: string;
    amount: number;
    category: string;
    date: string;
    anomalyScore: number;
  }>;
  transactions: TransactionItem[];
  aiSummary: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'anomaly' | 'budget' | 'goal' | 'insight';
  isRead: boolean;
  createdAt: string;
}

export interface ChatSession {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  sessionId: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export type AppView =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot'
  | 'dashboard'
  | 'transactions'
  | 'analytics'
  | 'insights'
  | 'forecasting'
  | 'assistant'
  | 'budgets'
  | 'goals'
  | 'reports'
  | 'notifications'
  | 'profile'
  | 'settings';
