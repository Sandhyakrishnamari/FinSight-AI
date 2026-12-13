import React from 'react';
import { ArrowRight, ShieldCheck, TrendingUp, AlertTriangle, BrainCircuit, MessageSquareText, Moon, Sun } from 'lucide-react';
import type { AppView } from '../types/finance';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
  isAuthenticated: boolean;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  isAuthenticated,
  darkMode,
  onToggleTheme,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] dark:bg-[#0B1120] dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC]/90 dark:bg-[#0B1120]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg font-bold tracking-tight text-[#101828] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            FinSight AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-[#101828] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#intelligence"
              className="hover:text-[#101828] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Intelligence
            </a>
            <a
              href="#forecasting"
              className="hover:text-[#101828] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Forecasting
            </a>
            <a
              href="#security"
              className="hover:text-[#101828] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-6">
              <div className="flex items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>Personal Finance Intelligence</span>
                <span aria-hidden="true">·</span>
                <span>PostgreSQL + ML + Gemini</span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label="Toggle color theme"
                  className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-[#2563EB] cursor-pointer"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-[#101828] dark:text-white leading-[1.1]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Understand Your Money. Predict Your Future. Make Smarter Decisions.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                FinSight AI transforms raw transaction ledgers into verified spending personas,
                Isolation Forest anomaly alerts, time-series forecasts, and grounded conversational
                guidance backed by your private PostgreSQL vault.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="px-5 py-3 text-sm font-semibold text-[#101828] dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="font-mono text-2xl font-semibold text-[#101828] dark:text-white tabular-nums">
                  4 Models
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Naive Bayes, K-Means, Isolation Forest, OLS+EMA
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#101828] dark:text-white tabular-nums">
                  10+ Tables
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Normalized PostgreSQL schema with strict user isolation
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#16A34A] tabular-nums">
                  CSV & XLSX
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Spreadsheet import, PDF monthly reports, and AI chat
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#101828]">
              <img
                src="/src/assets/images/hero_finsight_workspace_1797166031945.jpg"
                alt="FinSight AI executive financial workspace"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/85 via-[#101828]/25 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <p className="text-xs font-medium text-blue-300">
                  Real-Time Financial Telemetry
                </p>
                <p className="font-display text-lg font-semibold mt-1">
                  Every metric is computed directly from your live database records—never fabricated.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mb-12">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101828] dark:text-white">
            01. Core Financial Intelligence Modules
          </h2>
          <p className="text-slate-600 dark:text-slate-300 mt-3">
            Built as an integrated analytical pipeline—from automatic ledger classification to forward-looking cash-flow guidance.
          </p>
        </div>

        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-7 p-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-[#2563EB] mb-4">
              <BrainCircuit className="w-5 h-5" />
              <span className="text-sm font-semibold">TF-IDF + Naive Bayes Auto-Categorization</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#101828] dark:text-white">
              Intelligent Transaction Classification & Active Learning
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Every description—whether a Swiggy order, Uber commute, or Amazon purchase—is tokenized into word unigrams, bigrams, and subword n-grams to predict the category with calibrated confidence scores. Manual corrections automatically persist to your PostgreSQL training set and retrain your classifier.
            </p>
          </div>

          <div
            id="intelligence"
            className="md:col-span-5 p-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400 mb-4">
              <AlertTriangle className="w-5 h-5" />
              <span className="text-sm font-semibold">Isolation Forest Anomaly Detection</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#101828] dark:text-white">
              Catch Unusual Outliers Early
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              An ensemble of 64 Isolation Trees scores each expense against your historical category distribution, flagging sudden spikes clearly as statistical anomalies for review—distinct from confirmed fraud.
            </p>
          </div>

          <div
            id="forecasting"
            className="md:col-span-5 p-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center gap-3 text-[#16A34A] mb-4">
              <TrendingUp className="w-5 h-5" />
              <span className="text-sm font-semibold">Time-Series Forecasting & K-Means</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#101828] dark:text-white">
              Next-Month Projections & Spending Personas
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Combines OLS trend regression and exponential smoothing with 85% confidence intervals alongside K-Means clustering across your monthly allocation vectors.
            </p>
          </div>

          <div className="md:col-span-7 p-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-[#2563EB] mb-4">
              <MessageSquareText className="w-5 h-5" />
              <span className="text-sm font-semibold">Grounded AI Financial Assistant</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-[#101828] dark:text-white">
              Ask Natural Questions About Your Real Numbers
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Query your spending drivers, month-over-month shifts, savings trajectory, and budget progress. Every response is grounded strictly in your authenticated PostgreSQL records with persistent chat history.
            </p>
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
        <div className="p-8 rounded-xl bg-[#101828] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-blue-300 text-sm font-semibold">
              <ShieldCheck className="w-5 h-5" />
              <span>Private by Architecture</span>
            </div>
            <h2 className="font-display text-2xl font-bold">
              User-Isolated PostgreSQL Storage & Verified Session Tokens
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every API endpoint cryptographically verifies your Firebase ID token on the server and scopes every PostgreSQL query strictly to your profile ID. No banking credentials are ever requested or stored.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? 'dashboard' : 'register')}
            className="px-6 py-3 bg-[#2563EB] hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? 'Launch Dashboard' : 'Start Using FinSight AI'}
          </button>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>FinSight AI · Intelligent Financial Companion</span>
          <span>Educational insights only · Not regulated financial or investment advice</span>
        </div>
      </footer>
    </div>
  );
};
