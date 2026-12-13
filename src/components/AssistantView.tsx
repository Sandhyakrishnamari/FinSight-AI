import React, { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Send, Sparkles } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { ChatMessage, ChatSession } from '../types/finance';

const QUICK_QUESTIONS = [
  'How much did I spend this month?',
  'Which category consumes most of my money?',
  'Why did my expenses increase compared to last month?',
  'How much can I save next month?',
  'What are my biggest spending habits?',
  'Give me a monthly financial summary.',
];

export const AssistantView: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const loadSessions = async (sessionId?: number) => {
    setLoading(true);
    try {
      const q = sessionId ? `?sessionId=${sessionId}` : '';
      const res = await authFetch(`/api/assistant/sessions${q}`);
      const json = await res.json();
      if (res.ok) {
        setSessions(json.sessions || []);
        setActiveSessionId(json.activeSessionId ?? null);
        setMessages(json.messages || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError('');
    setSending(true);

    const optimisticUser: ChatMessage = {
      id: Date.now(),
      sessionId: activeSessionId ?? 0,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInput('');

    try {
      const res = await authFetch('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSessionId ?? undefined,
          message: trimmed,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Assistant request failed');

      setActiveSessionId(json.sessionId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        json.userMessage,
        json.assistantMessage,
      ]);

      // Refresh session list
      const listRes = await authFetch(`/api/assistant/sessions?sessionId=${json.sessionId}`);
      const listJson = await listRes.json();
      if (listRes.ok) {
        setSessions(listJson.sessions || []);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(err instanceof Error ? err.message : 'Unable to get assistant reply.');
    } finally {
      setSending(false);
    }
  };

  const startNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setError('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-10rem)] min-h-[540px]">
      {/* Sessions Sidebar */}
      <div className="lg:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col">
        <button
          type="button"
          onClick={startNewChat}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg mb-4 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Conversation</span>
        </button>

        <p className="text-xs font-medium text-slate-400 mb-2 px-1">Recent Sessions</p>
        <div className="flex-1 overflow-y-auto space-y-1">
          {loading ? (
            <p className="text-xs text-slate-400 px-2">Loading...</p>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-slate-400 px-2">No conversations yet.</p>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => loadSessions(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition-colors cursor-pointer ${
                  activeSessionId === s.id
                    ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-[#101828] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {s.title}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat Viewport */}
      <div className="lg:col-span-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#101828] dark:text-white">
              FinSight Financial Assistant
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded strictly in your authenticated PostgreSQL transactions, budgets, and goals · Educational guidance only
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#101828] dark:text-white">
                  Ask anything about your real financial data
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every answer queries your verified database metrics—zero fabricated statistics.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#2563EB] dark:hover:border-blue-700 text-xs text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#101828] dark:text-slate-100'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-xl px-4 py-3 text-xs bg-slate-100 dark:bg-slate-800 text-slate-500">
                Analyzing your ledger and preparing response...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-6 mb-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your spending, savings forecast, or anomalies..."
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#101828] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
