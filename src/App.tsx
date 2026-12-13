import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BrainCircuit,
  Database,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  PiggyBank,
  Receipt,
  Settings,
  Sun,
  Target,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import { LandingPage } from './components/LandingPage';
import { AuthViews } from './components/AuthViews';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { AiInsightsView, AnalyticsView, ForecastingView } from './components/AnalyticsInsightsView';
import { AssistantView } from './components/AssistantView';
import {
  BudgetsView,
  NotificationsView,
  ProfileSettingsView,
  ReportsView,
  SavingsGoalsView,
} from './components/PlanningReportsView';
import type { AppView, CategoryItem, UserProfile } from './types/finance';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: Receipt },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'insights', label: 'AI Insights', icon: BrainCircuit },
  { id: 'forecasting', label: 'Forecasting', icon: TrendingUp },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'budgets', label: 'Budgets', icon: PiggyBank },
  { id: 'goals', label: 'Savings Goals', icon: Target },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<AppView>('landing');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [demoMode, setDemoMode] = useState(false);
  const [exitingDemo, setExitingDemo] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('finsight_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('finsight_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && (view === 'login' || view === 'register' || view === 'forgot')) {
        setView('dashboard');
      }
      if (!user) {
        setProfile(null);
        setCategories([]);
        setDemoMode(false);
      }
    });
    return () => unsub();
  }, [view]);

  const loadAccountData = async () => {
    if (!firebaseUser) return;
    try {
      const [profRes, notifRes] = await Promise.all([
        authFetch('/api/profile'),
        authFetch('/api/notifications'),
      ]);
      if (profRes.ok) {
        const pJson = await profRes.json();
        setProfile(pJson.profile);
        setCategories(pJson.categories || []);
        setDemoMode(Boolean(pJson.preferences?.demoModeEnabled));
      }
      if (notifRes.ok) {
        const nJson = await notifRes.json();
        const unread = (nJson.notifications || []).filter((n: { isRead: boolean }) => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch {
      // handled per-view
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      loadAccountData();
    }
  }, [firebaseUser, refreshTrigger]);

  const handleExitDemo = async () => {
    setExitingDemo(true);
    try {
      const res = await authFetch('/api/demo/clear', { method: 'POST' });
      if (res.ok) {
        setDemoMode(false);
        setRefreshTrigger((n) => n + 1);
      }
    } finally {
      setExitingDemo(false);
    }
  };

  const handleNavigate = (next: AppView) => {
    const protectedViews: AppView[] = [
      'dashboard',
      'transactions',
      'analytics',
      'insights',
      'forecasting',
      'assistant',
      'budgets',
      'goals',
      'reports',
      'notifications',
      'profile',
      'settings',
    ];
    if (protectedViews.includes(next) && !firebaseUser) {
      setView('login');
    } else {
      setView(next);
    }
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    await logOut();
    setView('landing');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex items-center justify-center text-sm text-slate-500">
        Initializing FinSight AI...
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onNavigate={handleNavigate}
        isAuthenticated={Boolean(firebaseUser)}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  if (view === 'login' || view === 'register' || view === 'forgot') {
    return <AuthViews mode={view} onNavigate={handleNavigate} />;
  }

  if (!firebaseUser) {
    return <AuthViews mode="login" onNavigate={handleNavigate} />;
  }

  const currency = profile?.currency ?? 'INR';
  const currentNav = NAV_ITEMS.find((n) => n.id === view);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-[#1E293B] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#101828] text-slate-200 border-r border-slate-800">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
          <button
            type="button"
            onClick={() => setView('landing')}
            className="font-display text-lg font-bold text-white tracking-tight cursor-pointer"
          >
            FinSight AI
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={profile?.avatarUrl || '/src/assets/images/avatar_finsight_profile_1797166032335.jpg'}
              alt={profile?.fullName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {profile?.fullName || firebaseUser.displayName || 'FinSight Member'}
              </p>
              <p className="text-xs text-slate-400 truncate">{firebaseUser.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#101828] text-slate-200 flex flex-col h-full p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display text-lg font-bold text-white">FinSight AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      view === item.id ? 'bg-[#2563EB] text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-xs text-slate-300 border-t border-slate-800 pt-3"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400">FinSight AI</span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-display font-semibold text-[#101828] dark:text-white">
                {currentNav?.label || 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('notifications')}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#2563EB] text-white text-[10px] font-mono flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {demoMode && (
          <div className="px-4 sm:px-8 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
              <Database className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Demo Environment Active</strong> · Viewing isolated 6-month sample records. Real personal records are kept strictly separate.
              </span>
            </div>
            <button
              type="button"
              disabled={exitingDemo}
              onClick={handleExitDemo}
              className="px-3 py-1 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-60 self-start sm:self-auto cursor-pointer"
            >
              {exitingDemo ? 'Clearing...' : 'Exit Demo & Clear Sample Data'}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {view === 'dashboard' && (
            <DashboardView
              currency={currency}
              onNavigate={handleNavigate}
              refreshTrigger={refreshTrigger}
              onDataChanged={() => setRefreshTrigger((n) => n + 1)}
            />
          )}
          {view === 'transactions' && (
            <TransactionsView
              currency={currency}
              categories={categories}
              onDataChanged={() => setRefreshTrigger((n) => n + 1)}
            />
          )}
          {view === 'analytics' && <AnalyticsView currency={currency} />}
          {view === 'insights' && <AiInsightsView currency={currency} categories={categories} />}
          {view === 'forecasting' && <ForecastingView currency={currency} />}
          {view === 'assistant' && <AssistantView />}
          {view === 'budgets' && (
            <BudgetsView
              currency={currency}
              categories={categories}
              onDataChanged={() => setRefreshTrigger((n) => n + 1)}
            />
          )}
          {view === 'goals' && (
            <SavingsGoalsView
              currency={currency}
              onDataChanged={() => setRefreshTrigger((n) => n + 1)}
            />
          )}
          {view === 'reports' && <ReportsView currency={currency} />}
          {view === 'notifications' && (
            <NotificationsView onDataChanged={() => setRefreshTrigger((n) => n + 1)} />
          )}
          {(view === 'profile' || view === 'settings') && profile && (
            <ProfileSettingsView
              mode={view}
              profile={profile}
              darkMode={darkMode}
              onToggleTheme={() => setDarkMode((d) => !d)}
              onProfileUpdated={(updated) => setProfile(updated)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
