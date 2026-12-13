// Real server-side Machine Learning implementations:
// 1. TF-IDF + Multinomial Naive Bayes (Expense Categorization + 5-fold CV)
// 2. K-Means Clustering (Spending Persona Analysis)
// 3. Isolation Forest (Unusual Transaction Anomaly Detection)
// 4. Exponential Smoothing + OLS Linear Regression (Expense Forecasting)

export interface TrainingSample {
  description: string;
  category: string;
  txType: 'expense' | 'income';
}

export const BASE_TRAINING_CORPUS: TrainingSample[] = [
  // Food & Dining
  { description: 'Swiggy food delivery dinner order', category: 'Food & Dining', txType: 'expense' },
  { description: 'Zomato food delivery lunch biryani', category: 'Food & Dining', txType: 'expense' },
  { description: 'Starbucks coffee cafe latte', category: 'Food & Dining', txType: 'expense' },
  { description: 'Third Wave Coffee cafe breakfast', category: 'Food & Dining', txType: 'expense' },
  { description: 'Blinkit grocery vegetables milk delivery', category: 'Food & Dining', txType: 'expense' },
  { description: 'Zepto grocery snacks fruits delivery', category: 'Food & Dining', txType: 'expense' },
  { description: 'BigBasket weekly grocery supermarket', category: 'Food & Dining', txType: 'expense' },
  { description: 'Dominos pizza restaurant food order', category: 'Food & Dining', txType: 'expense' },
  { description: 'McDonalds burger restaurant meal', category: 'Food & Dining', txType: 'expense' },
  { description: 'Local bakery coffee bread breakfast', category: 'Food & Dining', txType: 'expense' },
  { description: 'Whole Foods grocery supermarket produce', category: 'Food & Dining', txType: 'expense' },
  { description: 'Cafe lunch salad sandwich coffee', category: 'Food & Dining', txType: 'expense' },
  { description: 'Fresh fruit dairy grocery market', category: 'Food & Dining', txType: 'expense' },
  { description: 'Restaurant family dinner food bill', category: 'Food & Dining', txType: 'expense' },

  // Transportation
  { description: 'Uber cab ride airport commute', category: 'Transportation', txType: 'expense' },
  { description: 'Ola cab auto ride commute', category: 'Transportation', txType: 'expense' },
  { description: 'Rapido bike taxi ride commute', category: 'Transportation', txType: 'expense' },
  { description: 'Metro rail transit card recharge', category: 'Transportation', txType: 'expense' },
  { description: 'Indian Oil petrol fuel station refill', category: 'Transportation', txType: 'expense' },
  { description: 'Shell diesel petrol fuel station', category: 'Transportation', txType: 'expense' },
  { description: 'FASTag highway toll transit', category: 'Transportation', txType: 'expense' },
  { description: 'Car parking garage transit pass', category: 'Transportation', txType: 'expense' },
  { description: 'Lyft downtown cab ride', category: 'Transportation', txType: 'expense' },
  { description: 'Car vehicle fuel servicing', category: 'Transportation', txType: 'expense' },
  { description: 'City bus metro transit ticket', category: 'Transportation', txType: 'expense' },
  { description: 'EV charging station vehicle fuel', category: 'Transportation', txType: 'expense' },

  // Shopping
  { description: 'Amazon online shopping electronics store', category: 'Shopping', txType: 'expense' },
  { description: 'Flipkart online shopping appliance purchase', category: 'Shopping', txType: 'expense' },
  { description: 'Myntra online shopping apparel sneakers', category: 'Shopping', txType: 'expense' },
  { description: 'Zara apparel clothing retail store', category: 'Shopping', txType: 'expense' },
  { description: 'Uniqlo apparel cotton shirts store', category: 'Shopping', txType: 'expense' },
  { description: 'Apple Store electronics accessories', category: 'Shopping', txType: 'expense' },
  { description: 'IKEA home furniture retail store', category: 'Shopping', txType: 'expense' },
  { description: 'Decathlon sports apparel shoes store', category: 'Shopping', txType: 'expense' },
  { description: 'Nykaa skincare retail shopping', category: 'Shopping', txType: 'expense' },
  { description: 'Target household retail shopping', category: 'Shopping', txType: 'expense' },
  { description: 'Croma electronics headphones store', category: 'Shopping', txType: 'expense' },
  { description: 'Amazon books apparel shopping', category: 'Shopping', txType: 'expense' },

  // Utilities & Bills
  { description: 'BESCOM monthly electricity utility bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Airtel fiber broadband internet bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Jio mobile phone recharge bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Municipal water utility supply bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Indane cooking gas utility bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Tata Power electricity utility bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'AWS cloud internet hosting bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Google One cloud storage utility', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'ACT Fibernet broadband internet bill', category: 'Utilities & Bills', txType: 'expense' },
  { description: 'Postpaid mobile phone carrier bill', category: 'Utilities & Bills', txType: 'expense' },

  // Housing & Rent
  { description: 'Monthly apartment rent housing transfer', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Apartment society maintenance housing dues', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Home housing mortgage EMI payment', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Home plumber repair housing maintenance', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Home deep cleaning housing service', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Apartment rent security deposit housing', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Landlord lease monthly apartment rent', category: 'Housing & Rent', txType: 'expense' },
  { description: 'Home electrician housing maintenance', category: 'Housing & Rent', txType: 'expense' },

  // Entertainment
  { description: 'Netflix streaming movie subscription', category: 'Entertainment', txType: 'expense' },
  { description: 'Spotify music streaming subscription', category: 'Entertainment', txType: 'expense' },
  { description: 'BookMyShow IMAX cinema movie tickets', category: 'Entertainment', txType: 'expense' },
  { description: 'PVR Cinemas movie tickets popcorn', category: 'Entertainment', txType: 'expense' },
  { description: 'PlayStation gaming store entertainment', category: 'Entertainment', txType: 'expense' },
  { description: 'Steam PC gaming bundle entertainment', category: 'Entertainment', txType: 'expense' },
  { description: 'Live music concert event tickets', category: 'Entertainment', txType: 'expense' },
  { description: 'YouTube streaming music subscription', category: 'Entertainment', txType: 'expense' },
  { description: 'Hotstar streaming movie subscription', category: 'Entertainment', txType: 'expense' },
  { description: 'Weekend cinema gaming outing', category: 'Entertainment', txType: 'expense' },

  // Healthcare
  { description: 'Apollo Pharmacy medicine prescription', category: 'Healthcare', txType: 'expense' },
  { description: '1mg pharmacy blood test lab', category: 'Healthcare', txType: 'expense' },
  { description: 'Practo doctor clinic consultation', category: 'Healthcare', txType: 'expense' },
  { description: 'Cult.fit fitness wellness membership', category: 'Healthcare', txType: 'expense' },
  { description: 'Dental hospital clinic checkup', category: 'Healthcare', txType: 'expense' },
  { description: 'Health medical insurance premium', category: 'Healthcare', txType: 'expense' },
  { description: 'Optician medical eyeglasses clinic', category: 'Healthcare', txType: 'expense' },
  { description: 'Hospital pharmacy clinic medical bill', category: 'Healthcare', txType: 'expense' },

  // Travel
  { description: 'IndiGo airline flight travel ticket', category: 'Travel', txType: 'expense' },
  { description: 'Airbnb hotel villa vacation booking', category: 'Travel', txType: 'expense' },
  { description: 'MakeMyTrip flight hotel reservation', category: 'Travel', txType: 'expense' },
  { description: 'IRCTC train travel ticket booking', category: 'Travel', txType: 'expense' },
  { description: 'Marriott hotel resort vacation stay', category: 'Travel', txType: 'expense' },
  { description: 'Vistara airline flight travel ticket', category: 'Travel', txType: 'expense' },
  { description: 'Booking.com hotel vacation reservation', category: 'Travel', txType: 'expense' },
  { description: 'Airline flight hotel travel booking', category: 'Travel', txType: 'expense' },

  // Education
  { description: 'Coursera online course education', category: 'Education', txType: 'expense' },
  { description: 'Udemy certification course education', category: 'Education', txType: 'expense' },
  { description: 'University college tuition education fee', category: 'Education', txType: 'expense' },
  { description: 'OReilly textbook course learning', category: 'Education', txType: 'expense' },
  { description: 'Technical workshop seminar course', category: 'Education', txType: 'expense' },
  { description: 'Kindle textbook learning course', category: 'Education', txType: 'expense' },

  // Investments
  { description: 'Zerodha Nifty SIP mutual fund', category: 'Investments', txType: 'expense' },
  { description: 'Groww equity SIP mutual fund', category: 'Investments', txType: 'expense' },
  { description: 'PPF retirement fund investment', category: 'Investments', txType: 'expense' },
  { description: 'NPS pension retirement mutual fund', category: 'Investments', txType: 'expense' },
  { description: 'Fixed deposit investment bond', category: 'Investments', txType: 'expense' },
  { description: 'Sovereign gold bond investment', category: 'Investments', txType: 'expense' },

  // Income Categories
  { description: 'Monthly employer salary payroll credit', category: 'Salary', txType: 'income' },
  { description: 'Payroll salary direct deposit paycheck', category: 'Salary', txType: 'income' },
  { description: 'Annual salary performance bonus payout', category: 'Salary', txType: 'income' },
  { description: 'Tech company monthly payroll salary', category: 'Salary', txType: 'income' },
  { description: 'Client consulting freelance invoice', category: 'Freelance', txType: 'income' },
  { description: 'Upwork freelance consulting milestone', category: 'Freelance', txType: 'income' },
  { description: 'Design retainer freelance invoice', category: 'Freelance', txType: 'income' },
  { description: 'Advisory contract freelance payout', category: 'Freelance', txType: 'income' },
  { description: 'Quarterly equity dividend interest', category: 'Dividends', txType: 'income' },
  { description: 'Bank savings interest dividend', category: 'Dividends', txType: 'income' },
  { description: 'Cashback reward refund credit', category: 'Other Income', txType: 'income' },
  { description: 'Tax refund government reward credit', category: 'Other Income', txType: 'income' },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'a', 'an', 'pay', 'payment',
  'order', 'purchase', 'bill', 'via', 'upi', 'card', 'txn', 'ref',
]);

function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  const tokens: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]}_${words[i + 1]}`);
  }
  for (const w of words) {
    if (w.length >= 5) {
      tokens.push(`stem:${w.slice(0, 5)}`);
    }
  }
  return tokens.length > 0 ? tokens : cleaned.split(/\s+/).filter(Boolean);
}

export interface PredictionResult {
  predictedCategory: string;
  confidence: number;
  alternatives: Array<{ category: string; probability: number }>;
}

export class ExpenseNaiveBayesClassifier {
  private vocab = new Set<string>();
  private idf = new Map<string, number>();
  private classPriors = new Map<string, number>();
  private classTokenWeights = new Map<string, Map<string, number>>();
  private classTotalWeights = new Map<string, number>();
  private classTypes = new Map<string, 'expense' | 'income'>();
  private classes: string[] = [];
  private trainingCount = 0;

  constructor(samples: TrainingSample[]) {
    this.fit(samples);
  }

  fit(samples: TrainingSample[]) {
    this.vocab.clear();
    this.idf.clear();
    this.classPriors.clear();
    this.classTokenWeights.clear();
    this.classTotalWeights.clear();
    this.classTypes.clear();
    this.trainingCount = samples.length;

    const docTokens = samples.map((s) => ({
      category: s.category,
      txType: s.txType,
      tokens: tokenize(s.description),
    }));

    const df = new Map<string, number>();
    const classDocCounts = new Map<string, number>();

    for (const doc of docTokens) {
      classDocCounts.set(doc.category, (classDocCounts.get(doc.category) ?? 0) + 1);
      this.classTypes.set(doc.category, doc.txType);
      const unique = new Set(doc.tokens);
      for (const tok of unique) {
        this.vocab.add(tok);
        df.set(tok, (df.get(tok) ?? 0) + 1);
      }
    }

    this.classes = Array.from(classDocCounts.keys());
    const nDocs = Math.max(1, samples.length);
    for (const tok of this.vocab) {
      const freq = df.get(tok) ?? 0;
      this.idf.set(tok, Math.log((1 + nDocs) / (1 + freq)) + 1);
    }

    for (const cls of this.classes) {
      this.classPriors.set(cls, Math.log((classDocCounts.get(cls) ?? 1) / nDocs));
      this.classTokenWeights.set(cls, new Map());
      this.classTotalWeights.set(cls, 0);
    }

    for (const doc of docTokens) {
      const tf = new Map<string, number>();
      for (const tok of doc.tokens) {
        tf.set(tok, (tf.get(tok) ?? 0) + 1);
      }
      const clsMap = this.classTokenWeights.get(doc.category)!;
      let totalW = this.classTotalWeights.get(doc.category) ?? 0;
      for (const [tok, count] of tf.entries()) {
        const tfidf = (1 + Math.log(count)) * (this.idf.get(tok) ?? 1);
        clsMap.set(tok, (clsMap.get(tok) ?? 0) + tfidf);
        totalW += tfidf;
      }
      this.classTotalWeights.set(doc.category, totalW);
    }
  }

  predict(description: string, txType: 'expense' | 'income' = 'expense', allowedCategories?: string[]): PredictionResult {
    const tokens = tokenize(description);
    const typeFiltered = this.classes.filter((c) => this.classTypes.get(c) === txType);
    const basePool = typeFiltered.length > 0 ? typeFiltered : this.classes;
    const candidateClasses =
      allowedCategories && allowedCategories.length > 0
        ? basePool.filter((c) => allowedCategories.includes(c))
        : basePool;

    const activeClasses = candidateClasses.length > 0 ? candidateClasses : basePool;
    const vocabSize = Math.max(1, this.vocab.size);
    const alpha = 0.05;

    const logScores: Array<{ category: string; score: number }> = [];

    for (const cls of activeClasses) {
      let score = this.classPriors.get(cls) ?? Math.log(1 / activeClasses.length);
      const clsMap = this.classTokenWeights.get(cls) ?? new Map();
      const totalW = this.classTotalWeights.get(cls) ?? 0;
      const denom = totalW + alpha * vocabSize;

      for (const tok of tokens) {
        const w = clsMap.get(tok) ?? 0;
        const idfWeight = this.idf.get(tok) ?? 1;
        score += idfWeight * Math.log((w + alpha) / denom);
      }
      logScores.push({ category: cls, score });
    }

    const maxLog = Math.max(...logScores.map((s) => s.score));
    const exps = logScores.map((s) => ({
      category: s.category,
      val: Math.exp(s.score - maxLog),
    }));
    const sumExp = exps.reduce((acc, item) => acc + item.val, 0) || 1;
    const probs = exps
      .map((item) => ({
        category: item.category,
        probability: Number((item.val / sumExp).toFixed(4)),
      }))
      .sort((a, b) => b.probability - a.probability);

    return {
      predictedCategory: probs[0]?.category ?? (txType === 'income' ? 'Salary' : 'Shopping'),
      confidence: probs[0]?.probability ?? 0.5,
      alternatives: probs.slice(0, 3),
    };
  }

  getSampleCount(): number {
    return this.trainingCount;
  }
}

export interface ClassifierEvaluation {
  accuracy: number;
  macroF1: number;
  totalSamples: number;
  folds: number;
  perCategory: Array<{ category: string; precision: number; recall: number; f1: number; support: number }>;
}

export function evaluateClassifier(samples: TrainingSample[]): ClassifierEvaluation {
  const folds = 5;
  // Stratified assignment by category so every fold has representative samples
  const byCategory = new Map<string, TrainingSample[]>();
  for (const s of samples) {
    if (!byCategory.has(s.category)) byCategory.set(s.category, []);
    byCategory.get(s.category)!.push(s);
  }
  const foldBuckets: TrainingSample[][] = Array.from({ length: folds }, () => []);
  for (const list of byCategory.values()) {
    list.forEach((item, idx) => {
      foldBuckets[idx % folds].push(item);
    });
  }

  const predictions: Array<{ actual: string; predicted: string }> = [];

  for (let fold = 0; fold < folds; fold++) {
    const test = foldBuckets[fold];
    const train = foldBuckets.flatMap((bucket, idx) => (idx === fold ? [] : bucket));
    if (train.length === 0 || test.length === 0) continue;
    const clf = new ExpenseNaiveBayesClassifier(train);
    for (const item of test) {
      const pred = clf.predict(item.description, item.txType);
      predictions.push({ actual: item.category, predicted: pred.predictedCategory });
    }
  }

  const categories = Array.from(new Set(samples.map((s) => s.category)));
  let correct = 0;
  for (const p of predictions) {
    if (p.actual === p.predicted) correct += 1;
  }

  const perCategory = categories.map((cat) => {
    const tp = predictions.filter((p) => p.actual === cat && p.predicted === cat).length;
    const fp = predictions.filter((p) => p.actual !== cat && p.predicted === cat).length;
    const fn = predictions.filter((p) => p.actual === cat && p.predicted !== cat).length;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const support = predictions.filter((p) => p.actual === cat).length;
    return {
      category: cat,
      precision: Number(precision.toFixed(3)),
      recall: Number(recall.toFixed(3)),
      f1: Number(f1.toFixed(3)),
      support,
    };
  });

  const macroF1 =
    perCategory.length > 0
      ? perCategory.reduce((s, c) => s + c.f1, 0) / perCategory.length
      : 0;

  return {
    accuracy: predictions.length > 0 ? Number((correct / predictions.length).toFixed(4)) : 0,
    macroF1: Number(macroF1.toFixed(4)),
    totalSamples: samples.length,
    folds,
    perCategory,
  };
}

// ============================================================================
// Module 5: K-Means Spending Behavior Clustering
// ============================================================================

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

interface PersonaCentroid {
  label: string;
  description: string;
  // [foodShare, shoppingShare, transportShare, essentialShare, savingsRate]
  vec: [number, number, number, number, number];
}

const CANONICAL_CENTROIDS: PersonaCentroid[] = [
  {
    label: 'High Savings Builder',
    description: 'Maintains disciplined discretionary spending while consistently retaining >28% of monthly income.',
    vec: [0.16, 0.12, 0.09, 0.42, 0.35],
  },
  {
    label: 'Culinary & Dining Heavy',
    description: 'Food delivery, restaurants, and groceries account for a disproportionately large share of outflows.',
    vec: [0.38, 0.14, 0.10, 0.30, 0.15],
  },
  {
    label: 'Frequent Retail Shopper',
    description: 'High-frequency e-commerce, electronics, and lifestyle retail purchases drive monthly variance.',
    vec: [0.16, 0.38, 0.09, 0.28, 0.14],
  },
  {
    label: 'Commute & Mobility Driven',
    description: 'Daily transit, fuel, ride-hailing, and travel make up an elevated share of spending.',
    vec: [0.16, 0.14, 0.34, 0.28, 0.18],
  },
  {
    label: 'Balanced Essentials Focused',
    description: 'Steady, predictable allocation centered around housing, utilities, and measured lifestyle spend.',
    vec: [0.20, 0.15, 0.12, 0.45, 0.22],
  },
];

function euclideanDist(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export interface SimpleTx {
  id: number;
  description: string;
  amount: number;
  type: 'expense' | 'income';
  category: string;
  date: string;
}

export function analyzeSpendingClusters(txs: SimpleTx[]): SpendingClusterResult {
  const byMonth = new Map<string, SimpleTx[]>();
  for (const tx of txs) {
    const month = tx.date.slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month)!.push(tx);
  }

  const months = Array.from(byMonth.keys()).sort();
  if (months.length === 0) {
    return {
      personaName: 'Insufficient Data',
      personaDescription: 'Add transactions across categories to discover your spending behavior cluster.',
      clusterIndex: 4,
      silhouetteEstimate: 0,
      featureVector: { foodShare: 0, shoppingShare: 0, transportShare: 0, essentialShare: 0, savingsRate: 0 },
      monthlyClusters: [],
      clusterDistribution: [],
    };
  }

  // Compute monthly 5D normalized feature vectors
  const monthlyPoints = months.map((month) => {
    const items = byMonth.get(month)!;
    const income = items.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = items.filter((t) => t.type === 'expense');
    const totalSpend = expenses.reduce((s, t) => s + t.amount, 0);
    const denom = Math.max(1, totalSpend);

    const catSum = new Map<string, number>();
    for (const e of expenses) {
      catSum.set(e.category, (catSum.get(e.category) ?? 0) + e.amount);
    }

    const foodShare = (catSum.get('Food & Dining') ?? 0) / denom;
    const shoppingShare = ((catSum.get('Shopping') ?? 0) + (catSum.get('Entertainment') ?? 0)) / denom;
    const transportShare = ((catSum.get('Transportation') ?? 0) + (catSum.get('Travel') ?? 0)) / denom;
    const essentialShare =
      ((catSum.get('Housing & Rent') ?? 0) +
        (catSum.get('Utilities & Bills') ?? 0) +
        (catSum.get('Healthcare') ?? 0)) /
      denom;
    const savingsRate = income > 0 ? Math.max(-0.5, Math.min(0.8, (income - totalSpend) / income)) : 0;

    let dominantCategory = 'None';
    let maxCat = 0;
    for (const [cat, val] of catSum.entries()) {
      if (val > maxCat) {
        maxCat = val;
        dominantCategory = cat;
      }
    }

    return {
      month,
      totalSpend,
      savingsRate,
      dominantCategory,
      vec: [foodShare, shoppingShare, transportShare, essentialShare, savingsRate] as [
        number,
        number,
        number,
        number,
        number,
      ],
    };
  });

  // Run K-Means iterations starting from canonical centroids (seeded with domain priors)
  const centroids = CANONICAL_CENTROIDS.map((c) => [...c.vec]);
  const assignments = new Array<number>(monthlyPoints.length).fill(4);

  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < monthlyPoints.length; i++) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let k = 0; k < centroids.length; k++) {
        const d = euclideanDist(monthlyPoints[i].vec, centroids[k]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = k;
        }
      }
      assignments[i] = bestIdx;
    }

    // Damped centroid update (preserves semantic anchor + adapts to user's empirical distribution)
    for (let k = 0; k < centroids.length; k++) {
      const members = monthlyPoints.filter((_, idx) => assignments[idx] === k);
      if (members.length > 0) {
        for (let dim = 0; dim < 5; dim++) {
          const meanVal = members.reduce((s, m) => s + m.vec[dim], 0) / members.length;
          centroids[k][dim] = 0.65 * CANONICAL_CENTROIDS[k].vec[dim] + 0.35 * meanVal;
        }
      }
    }
  }

  // Overall user vector
  const avgVec = [0, 1, 2, 3, 4].map(
    (dim) => monthlyPoints.reduce((s, p) => s + p.vec[dim], 0) / monthlyPoints.length,
  );
  let primaryIdx = 0;
  let minD = Infinity;
  let secondD = Infinity;
  for (let k = 0; k < centroids.length; k++) {
    const d = euclideanDist(avgVec, centroids[k]);
    if (d < minD) {
      secondD = minD;
      minD = d;
      primaryIdx = k;
    } else if (d < secondD) {
      secondD = d;
    }
  }
  const silhouetteEstimate =
    secondD > 0 ? Number(Math.max(0.15, Math.min(0.95, (secondD - minD) / secondD)).toFixed(2)) : 0.5;

  const monthlyClusters = monthlyPoints.map((p, idx) => ({
    month: p.month,
    clusterLabel: CANONICAL_CENTROIDS[assignments[idx]].label,
    totalSpend: Number(p.totalSpend.toFixed(2)),
    savingsRate: Number((p.savingsRate * 100).toFixed(1)),
    dominantCategory: p.dominantCategory,
  }));

  const clusterMap = new Map<string, { count: number; totalSpend: number }>();
  for (const mc of monthlyClusters) {
    const cur = clusterMap.get(mc.clusterLabel) ?? { count: 0, totalSpend: 0 };
    cur.count += 1;
    cur.totalSpend += mc.totalSpend;
    clusterMap.set(mc.clusterLabel, cur);
  }

  return {
    personaName: CANONICAL_CENTROIDS[primaryIdx].label,
    personaDescription: CANONICAL_CENTROIDS[primaryIdx].description,
    clusterIndex: primaryIdx,
    silhouetteEstimate,
    featureVector: {
      foodShare: Number((avgVec[0] * 100).toFixed(1)),
      shoppingShare: Number((avgVec[1] * 100).toFixed(1)),
      transportShare: Number((avgVec[2] * 100).toFixed(1)),
      essentialShare: Number((avgVec[3] * 100).toFixed(1)),
      savingsRate: Number((avgVec[4] * 100).toFixed(1)),
    },
    monthlyClusters,
    clusterDistribution: Array.from(clusterMap.entries()).map(([cluster, v]) => ({
      cluster,
      monthsCount: v.count,
      avgSpend: Number((v.totalSpend / v.count).toFixed(2)),
    })),
  };
}

// ============================================================================
// Module 6: Isolation Forest Anomaly Detection
// ============================================================================

interface ITreeNode {
  splitFeature?: number;
  splitValue?: number;
  left?: ITreeNode;
  right?: ITreeNode;
  size: number;
}

function harmonic(n: number): number {
  return Math.log(n) + 0.5772156649;
}

function cFactor(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * harmonic(n - 1) - (2 * (n - 1)) / n;
}

// Deterministic PRNG so scoring is reproducible per dataset
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildITree(points: number[][], depth: number, maxDepth: number, rand: () => number): ITreeNode {
  if (depth >= maxDepth || points.length <= 1) {
    return { size: points.length };
  }
  const numFeatures = points[0].length;
  const splitFeature = Math.floor(rand() * numFeatures);
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const p of points) {
    if (p[splitFeature] < minVal) minVal = p[splitFeature];
    if (p[splitFeature] > maxVal) maxVal = p[splitFeature];
  }
  if (minVal === maxVal) {
    return { size: points.length };
  }
  const splitValue = minVal + rand() * (maxVal - minVal);
  const leftPts = points.filter((p) => p[splitFeature] < splitValue);
  const rightPts = points.filter((p) => p[splitFeature] >= splitValue);

  return {
    splitFeature,
    splitValue,
    size: points.length,
    left: buildITree(leftPts, depth + 1, maxDepth, rand),
    right: buildITree(rightPts, depth + 1, maxDepth, rand),
  };
}

function pathLength(point: number[], node: ITreeNode, depth: number): number {
  if (node.splitFeature === undefined || node.splitValue === undefined || !node.left || !node.right) {
    return depth + cFactor(node.size);
  }
  if (point[node.splitFeature] < node.splitValue) {
    return pathLength(point, node.left, depth + 1);
  }
  return pathLength(point, node.right, depth + 1);
}

export interface AnomalyDetectionItem {
  transactionId: number;
  isAnomaly: boolean;
  anomalyScore: number;
  reason: string;
  categoryMean: number;
  ratioToMean: number;
}

export function detectAnomaliesIsolationForest(txs: SimpleTx[]): AnomalyDetectionItem[] {
  const expenses = txs.filter((t) => t.type === 'expense');
  if (expenses.length < 5) {
    return txs.map((t) => ({
      transactionId: t.id,
      isAnomaly: false,
      anomalyScore: 0.25,
      reason: '',
      categoryMean: t.amount,
      ratioToMean: 1,
    }));
  }

  // Compute category statistics (mean, std)
  const catAmounts = new Map<string, number[]>();
  for (const e of expenses) {
    if (!catAmounts.has(e.category)) catAmounts.set(e.category, []);
    catAmounts.get(e.category)!.push(e.amount);
  }

  const catStats = new Map<string, { mean: number; std: number; count: number }>();
  for (const [cat, vals] of catAmounts.entries()) {
    const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
    const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, vals.length - 1);
    catStats.set(cat, { mean, std: Math.sqrt(variance), count: vals.length });
  }

  const globalMean = expenses.reduce((s, e) => s + e.amount, 0) / expenses.length;
  const globalStd = Math.sqrt(
    expenses.reduce((s, e) => s + (e.amount - globalMean) ** 2, 0) / Math.max(1, expenses.length - 1),
  );

  // Build 3D feature vectors for each expense:
  // [log1p(amount), category_z_score, amount_ratio_to_category_median]
  const features = expenses.map((e) => {
    const st = catStats.get(e.category) ?? { mean: globalMean, std: globalStd, count: 1 };
    const effectiveMean = st.count >= 3 ? st.mean : globalMean;
    const effectiveStd = st.count >= 3 && st.std > 0 ? st.std : Math.max(1, globalStd);
    const z = (e.amount - effectiveMean) / effectiveStd;
    const ratio = e.amount / Math.max(1, effectiveMean);
    return [Math.log1p(e.amount), z, Math.log1p(ratio)];
  });

  const nTrees = 64;
  const subSize = Math.min(256, features.length);
  const maxDepth = Math.ceil(Math.log2(Math.max(2, subSize)));
  const rand = mulberry32(42 + expenses.length);

  const forest: ITreeNode[] = [];
  for (let t = 0; t < nTrees; t++) {
    const subsample: number[][] = [];
    for (let i = 0; i < subSize; i++) {
      subsample.push(features[Math.floor(rand() * features.length)]);
    }
    forest.push(buildITree(subsample, 0, maxDepth, rand));
  }

  const cNorm = cFactor(subSize) || 1;
  const resultMap = new Map<number, AnomalyDetectionItem>();

  expenses.forEach((e, idx) => {
    const pt = features[idx];
    const avgPath =
      forest.reduce((sum, tree) => sum + pathLength(pt, tree, 0), 0) / forest.length;
    const score = Number(Math.pow(2, -avgPath / cNorm).toFixed(4));

    const st = catStats.get(e.category) ?? { mean: globalMean, std: globalStd, count: 1 };
    const baseline = st.count >= 3 ? st.mean : globalMean;
    const ratio = e.amount / Math.max(1, baseline);
    // Flag only genuine upward outliers (avoid flagging abnormally tiny coffees as high-spend anomalies)
    const isAnomaly = score >= 0.61 && ratio >= 2.2;

    const reason = isAnomaly
      ? `Isolation Forest score ${score.toFixed(2)}: ${ratio.toFixed(1)}x above your typical ${e.category} average (${Math.round(baseline).toLocaleString()}). Marked for review (statistical outlier, not confirmed fraud).`
      : '';

    resultMap.set(e.id, {
      transactionId: e.id,
      isAnomaly,
      anomalyScore: score,
      reason,
      categoryMean: Number(baseline.toFixed(2)),
      ratioToMean: Number(ratio.toFixed(2)),
    });
  });

  return txs.map(
    (t) =>
      resultMap.get(t.id) ?? {
        transactionId: t.id,
        isAnomaly: false,
        anomalyScore: 0.2,
        reason: '',
        categoryMean: t.amount,
        ratioToMean: 1,
      },
  );
}

// ============================================================================
// Module 7: Time-Series Expense Forecasting
// ============================================================================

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

function nextMonthString(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  const d = new Date(y, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function forecastExpenses(txs: SimpleTx[]): ForecastOutput {
  const byMonth = new Map<string, { expense: number; income: number; byCat: Map<string, number> }>();
  for (const t of txs) {
    const month = t.date.slice(0, 7);
    if (!byMonth.has(month)) {
      byMonth.set(month, { expense: 0, income: 0, byCat: new Map() });
    }
    const bucket = byMonth.get(month)!;
    if (t.type === 'income') {
      bucket.income += t.amount;
    } else {
      bucket.expense += t.amount;
      bucket.byCat.set(t.category, (bucket.byCat.get(t.category) ?? 0) + t.amount);
    }
  }

  const months = Array.from(byMonth.keys()).sort();
  if (months.length === 0) {
    const now = new Date();
    const nextM = `${now.getFullYear()}-${String(now.getMonth() + 2 > 12 ? 1 : now.getMonth() + 2).padStart(2, '0')}`;
    return {
      targetMonth: nextM,
      insufficientData: true,
      historicalMonthsCount: 0,
      predictedTotal: 0,
      lowerBound: 0,
      upperBound: 0,
      predictedIncome: 0,
      predictedSavings: 0,
      confidence: 0,
      historicalSeries: [],
      categoryBreakdown: [],
    };
  }

  const targetMonth = nextMonthString(months[months.length - 1]);
  const totals = months.map((m) => byMonth.get(m)!.expense);
  const incomes = months.map((m) => byMonth.get(m)!.income);

  if (months.length < 2) {
    const base = totals[0];
    const inc = incomes[0];
    return {
      targetMonth,
      insufficientData: true,
      historicalMonthsCount: months.length,
      predictedTotal: Number(base.toFixed(2)),
      lowerBound: Number((base * 0.8).toFixed(2)),
      upperBound: Number((base * 1.2).toFixed(2)),
      predictedIncome: Number(inc.toFixed(2)),
      predictedSavings: Number((inc - base).toFixed(2)),
      confidence: 0.45,
      historicalSeries: months.map((m, idx) => ({
        month: m,
        actual: Number(totals[idx].toFixed(2)),
        income: Number(incomes[idx].toFixed(2)),
        trend: Number(totals[idx].toFixed(2)),
      })),
      categoryBreakdown: Array.from(byMonth.get(months[0])!.byCat.entries()).map(([cat, val]) => ({
        category: cat,
        lastMonth: Number(val.toFixed(2)),
        predicted: Number(val.toFixed(2)),
        changePct: 0,
      })),
    };
  }

  // Ordinary Least Squares linear regression y = a + b*x
  const n = months.length;
  const meanX = (n - 1) / 2;
  const meanY = totals.reduce((s, y) => s + y, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (totals[i] - meanY);
    den += (i - meanX) ** 2;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const olsPred = Math.max(0, intercept + slope * n);

  // Exponential smoothing (alpha = 0.45)
  const alpha = 0.45;
  let ema = totals[0];
  for (let i = 1; i < n; i++) {
    ema = alpha * totals[i] + (1 - alpha) * ema;
  }

  const predictedTotal = Math.max(0, 0.55 * ema + 0.45 * olsPred);

  // Residual std error for prediction interval
  const residuals = totals.map((y, i) => y - (intercept + slope * i));
  const sse = residuals.reduce((s, r) => s + r * r, 0);
  const stdErr = Math.sqrt(sse / Math.max(1, n - 2));
  const margin = Math.max(predictedTotal * 0.08, 1.44 * stdErr);

  // Income forecast (median/EMA of recent non-zero incomes)
  const nonZeroIncomes = incomes.filter((v) => v > 0);
  const predictedIncome =
    nonZeroIncomes.length > 0
      ? nonZeroIncomes.reduce((s, v) => s + v, 0) / nonZeroIncomes.length
      : 0;
  const predictedSavings = predictedIncome - predictedTotal;

  // Category-level forecasting
  const allCats = new Set<string>();
  months.forEach((m) => {
    byMonth.get(m)!.byCat.forEach((_, cat) => allCats.add(cat));
  });

  const lastMonthBucket = byMonth.get(months[months.length - 1])!;
  const rawCats = Array.from(allCats).map((cat) => {
    const series = months.map((m) => byMonth.get(m)!.byCat.get(cat) ?? 0);
    let catEma = series[0];
    for (let i = 1; i < series.length; i++) {
      catEma = 0.5 * series[i] + 0.5 * catEma;
    }
    const lastMonthVal = lastMonthBucket.byCat.get(cat) ?? 0;
    return { cat, lastMonthVal, catPred: Math.max(0, catEma) };
  });

  const sumCatPred = rawCats.reduce((s, c) => s + c.catPred, 0) || 1;
  const categoryBreakdown = rawCats
    .map((c) => {
      const scaled = (c.catPred / sumCatPred) * predictedTotal;
      const changePct =
        c.lastMonthVal > 0 ? ((scaled - c.lastMonthVal) / c.lastMonthVal) * 100 : 0;
      return {
        category: c.cat,
        lastMonth: Number(c.lastMonthVal.toFixed(2)),
        predicted: Number(scaled.toFixed(2)),
        changePct: Number(changePct.toFixed(1)),
      };
    })
    .sort((a, b) => b.predicted - a.predicted);

  const confidence = Number(Math.min(0.92, 0.58 + n * 0.05).toFixed(2));

  return {
    targetMonth,
    insufficientData: false,
    historicalMonthsCount: n,
    predictedTotal: Number(predictedTotal.toFixed(2)),
    lowerBound: Number(Math.max(0, predictedTotal - margin).toFixed(2)),
    upperBound: Number((predictedTotal + margin).toFixed(2)),
    predictedIncome: Number(predictedIncome.toFixed(2)),
    predictedSavings: Number(predictedSavings.toFixed(2)),
    confidence,
    historicalSeries: months.map((m, idx) => ({
      month: m,
      actual: Number(totals[idx].toFixed(2)),
      income: Number(incomes[idx].toFixed(2)),
      trend: Number(Math.max(0, intercept + slope * idx).toFixed(2)),
    })),
    categoryBreakdown,
  };
}
