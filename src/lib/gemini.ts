import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface FinancialContextSnapshot {
  currency: string;
  currentMonth: string;
  thisMonthIncome: number;
  thisMonthExpenses: number;
  prevMonthExpenses: number;
  totalBalance: number;
  savingsRatePct: number;
  topCategories: Array<{ category: string; amount: number; sharePct: number }>;
  recentTransactions: Array<{ date: string; description: string; category: string; amount: number; type: string }>;
  anomalies: Array<{ date: string; description: string; category: string; amount: number; score: number }>;
  budgets: Array<{ category: string; limit: number; spent: number }>;
  goals: Array<{ title: string; current: number; target: number; deadline: string }>;
  forecast: {
    targetMonth: string;
    predictedTotal: number;
    predictedSavings: number;
    confidence: number;
  } | null;
  spendingPersona: string;
}

export async function generateFinancialAssistantReply(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  context: FinancialContextSnapshot;
}): Promise<string> {
  const ai = getGeminiClient();

  const systemInstruction = `You are FinSight AI, an intelligent, trustworthy personal finance companion.
Answer the user's financial question using ONLY the verified database context provided below.
Rules:
1. Never invent, guess, or fabricate numbers, transactions, or categories that are not present in the context.
2. If the user has no transactions or insufficient data for a question, say so transparently and guide them on what to add or import.
3. Quote currency (${params.context.currency}) and exact numbers cleanly.
4. Provide practical, educational financial insights and saving strategies—never promise guaranteed investment returns or act as a licensed fiduciary/tax advisor.
5. Keep formatting crisp with short paragraphs and bullet points when comparing categories or months.

AUTHENTICATED USER FINANCIAL CONTEXT (JSON):
${JSON.stringify(params.context, null, 2)}`;

  const conversationLines = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'FinSight AI'}: ${m.content}`)
    .join('\n\n');

  const prompt = conversationLines
    ? `Previous conversation:\n${conversationLines}\n\nUser's new question: ${params.question}`
    : params.question;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return (
    response.text?.trim() ||
    'I could not generate a response right now. Please try rephrasing your financial question.'
  );
}

export async function generateMonthlyReportNarrative(params: {
  month: string;
  currency: string;
  income: number;
  expenses: number;
  savings: number;
  prevMonthExpenses: number;
  topCategories: Array<{ category: string; amount: number }>;
  anomaliesCount: number;
}): Promise<string> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Write a concise, executive 3-paragraph monthly financial review for ${params.month} based strictly on these real figures:
- Currency: ${params.currency}
- Total Income: ${params.income}
- Total Expenses: ${params.expenses}
- Net Savings: ${params.savings}
- Previous Month Expenses: ${params.prevMonthExpenses}
- Top Spending Categories: ${JSON.stringify(params.topCategories)}
- Unusual Transactions Flagged: ${params.anomaliesCount}

Include: (1) cash-flow & savings summary, (2) category concentration observations, and (3) 2 practical educational recommendations for next month.`,
    config: {
      systemInstruction:
        'You are a concise financial analyst writing an executive monthly report summary. Use plain prose with exact figures from the prompt and never fabricate numbers.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return response.text?.trim() || 'Monthly summary generated from your verified ledger records.';
}

export async function generateAnnualReportNarrative(params: {
  year: string;
  currency: string;
  income: number;
  expenses: number;
  savings: number;
  topCategories: Array<{ category: string; amount: number }>;
  peakMonth: string | null;
  anomaliesCount: number;
}): Promise<string> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Write a concise, executive 3-paragraph annual financial review for ${params.year} based strictly on these real figures:
- Currency: ${params.currency}
- Annual Income: ${params.income}
- Annual Expenses: ${params.expenses}
- Annual Net Savings: ${params.savings}
- Peak Spending Month: ${params.peakMonth ?? 'N/A'}
- Top Annual Categories: ${JSON.stringify(params.topCategories)}
- Unusual Transactions Flagged: ${params.anomaliesCount}

Include: (1) full-year cash-flow and savings rate assessment, (2) category concentration observations, and (3) 2 practical educational recommendations for the upcoming year.`,
    config: {
      systemInstruction:
        'You are a concise financial analyst writing an executive annual report summary. Use plain prose with exact figures from the prompt and never fabricate numbers.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  return response.text?.trim() || 'Annual summary generated from your verified ledger records.';
}
