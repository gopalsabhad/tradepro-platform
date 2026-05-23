import type { SentimentAnalysis, SentimentHeadline } from '../types/trading';

const CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_INTERVAL_MS = 12_000;

const sentimentCache = new Map<string, { data: SentimentAnalysis; expires: number }>();
let queueRunning = false;
let onUpdateCallback: (() => void) | null = null;

const POSITIVE_WORDS = [
  'surge', 'soar', 'beat', 'upgrade', 'bullish', 'growth', 'profit', 'record', 'gain',
  'rally', 'outperform', 'strong', 'boost', 'breakthrough', 'partnership', 'buy',
];
const NEGATIVE_WORDS = [
  'fall', 'drop', 'miss', 'downgrade', 'bearish', 'loss', 'decline', 'cut', 'weak',
  'lawsuit', 'investigation', 'recall', 'layoff', 'debt', 'sell', 'crash', 'warning',
];

function toAvTicker(ticker: string): string {
  const fh = getFinnhubSymbol(ticker);
  if (fh.startsWith('BINANCE:')) return `CRYPTO:${fh.split(':')[1].replace('USDT', '')}`;
  if (fh.includes(':')) return fh;
  return fh.split('-')[0];
}

import { getFinnhubSymbol } from './symbolRegistry';

function scoreFromText(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const w of POSITIVE_WORDS) if (lower.includes(w)) score += 12;
  for (const w of NEGATIVE_WORDS) if (lower.includes(w)) score -= 12;
  return Math.max(-100, Math.min(100, score));
}

function sentimentLabel(score: number): SentimentAnalysis['label'] {
  if (score >= 40) return 'very_bullish';
  if (score >= 15) return 'bullish';
  if (score <= -40) return 'very_bearish';
  if (score <= -15) return 'bearish';
  return 'neutral';
}

function formatTimeAgo(date: Date): string {
  const mins = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function parseAvTime(published: string): Date {
  // Format: 20240522T143000
  const y = published.slice(0, 4);
  const mo = published.slice(4, 6);
  const d = published.slice(6, 8);
  const h = published.slice(9, 11);
  const mi = published.slice(11, 13);
  return new Date(`${y}-${mo}-${d}T${h}:${mi}:00Z`);
}

interface AvFeedItem {
  title: string;
  source: string;
  time_published: string;
  overall_sentiment_score?: number;
  overall_sentiment_label?: string;
  ticker_sentiment?: Array<{
    ticker: string;
    ticker_sentiment_score?: string;
    relevance_score?: string;
  }>;
}

async function fetchAlphaVantageSentiment(ticker: string): Promise<SentimentAnalysis | null> {
  const apiKey = import.meta.env.VITE_ALPHA_VANTAGE_API_KEY;
  if (!apiKey) return null;

  const avTicker = toAvTicker(ticker);
  const url = `/api/alphavantage/query?function=NEWS_SENTIMENT&tickers=${encodeURIComponent(avTicker)}&limit=10&apikey=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const json = await res.json();
  if (json.Note || json.Information) {
    console.warn('[News] Alpha Vantage rate limit:', json.Note || json.Information);
    return null;
  }

  const feed: AvFeedItem[] = json.feed ?? [];
  if (feed.length === 0) return null;

  const headlines: SentimentHeadline[] = [];
  let totalScore = 0;
  let count = 0;

  for (const item of feed.slice(0, 5)) {
    const tickerSent = item.ticker_sentiment?.find(
      (t) => t.ticker === avTicker || t.ticker.includes(toAvTicker(ticker))
    );
    const rawScore = tickerSent?.ticker_sentiment_score
      ? parseFloat(tickerSent.ticker_sentiment_score)
      : item.overall_sentiment_score ?? 0;

    const newsScore = Math.round(rawScore * 100);
    totalScore += newsScore;
    count++;

    const sentiment: SentimentHeadline['sentiment'] =
      newsScore > 15 ? 'positive' : newsScore < -15 ? 'negative' : 'neutral';

    headlines.push({
      title: item.title,
      source: item.source,
      sentiment,
      timeAgo: formatTimeAgo(parseAvTime(item.time_published)),
    });
  }

  const newsScore = count > 0 ? Math.round(totalScore / count) : 0;
  const socialScore = Math.round(newsScore * 0.6);
  const analystScore = Math.round(newsScore * 0.8);
  const overallScore = Math.max(-100, Math.min(100, Math.round(
    newsScore * 0.5 + socialScore * 0.25 + analystScore * 0.25
  )));

  return {
    overallScore,
    newsScore,
    socialScore,
    analystScore,
    label: sentimentLabel(overallScore),
    headlines,
    source: 'live',
  };
}

interface FinnhubNewsItem {
  headline: string;
  source: string;
  datetime: number;
  summary: string;
}

async function fetchFinnhubNews(ticker: string): Promise<SentimentAnalysis | null> {
  const apiKey = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!apiKey) return null;

  const symbol = getFinnhubSymbol(ticker).replace(/^BINANCE:|^COINBASE:/, '').replace('USDT', '');
  const to = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
  const url = `/api/finnhub/api/v1/company-news?symbol=${symbol}&from=${from}&to=${to}&token=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const items: FinnhubNewsItem[] = await res.json();
  if (!items.length) return null;

  const headlines: SentimentHeadline[] = [];
  let totalScore = 0;

  for (const item of items.slice(0, 5)) {
    const text = `${item.headline} ${item.summary}`;
    const score = scoreFromText(text);
    totalScore += score;
    headlines.push({
      title: item.headline,
      source: item.source,
      sentiment: score > 15 ? 'positive' : score < -15 ? 'negative' : 'neutral',
      timeAgo: formatTimeAgo(new Date(item.datetime * 1000)),
    });
  }

  const newsScore = Math.round(totalScore / headlines.length);
  const socialScore = Math.round(newsScore * 0.7);
  const analystScore = Math.round(newsScore * 0.5);
  const overallScore = Math.max(-100, Math.min(100, Math.round(
    newsScore * 0.5 + socialScore * 0.3 + analystScore * 0.2
  )));

  return {
    overallScore,
    newsScore,
    socialScore,
    analystScore,
    label: sentimentLabel(overallScore),
    headlines,
    source: 'live',
  };
}

export async function fetchLiveSentiment(ticker: string): Promise<SentimentAnalysis | null> {
  const cached = sentimentCache.get(ticker);
  if (cached && cached.expires > Date.now()) return cached.data;

  try {
    let result = await fetchAlphaVantageSentiment(ticker);
    if (!result) result = await fetchFinnhubNews(ticker);

    if (result) {
      sentimentCache.set(ticker, { data: result, expires: Date.now() + CACHE_TTL_MS });
      onUpdateCallback?.();
    }
    return result;
  } catch (err) {
    console.warn(`[News] Failed to fetch sentiment for ${ticker}:`, err);
    return null;
  }
}

export function getCachedSentiment(ticker: string): SentimentAnalysis | null {
  const cached = sentimentCache.get(ticker);
  if (cached && cached.expires > Date.now()) return cached.data;
  return null;
}

export function hasApiKeysConfigured(): boolean {
  return Boolean(import.meta.env.VITE_ALPHA_VANTAGE_API_KEY || import.meta.env.VITE_FINNHUB_API_KEY);
}

export function onSentimentUpdate(cb: () => void): () => void {
  onUpdateCallback = cb;
  return () => {
    if (onUpdateCallback === cb) onUpdateCallback = null;
  };
}

export function startNewsLoader(tickers: string[]): () => void {
  let idx = 0;
  let stopped = false;

  const runQueue = async () => {
    if (stopped || queueRunning) return;
    queueRunning = true;

    while (!stopped && tickers.length > 0) {
      const ticker = tickers[idx % tickers.length];
      idx++;
      if (!getCachedSentiment(ticker)) {
        await fetchLiveSentiment(ticker);
        await new Promise((r) => setTimeout(r, FETCH_INTERVAL_MS));
      }
    }
    queueRunning = false;
  };

  runQueue();
  const interval = setInterval(runQueue, FETCH_INTERVAL_MS * tickers.length);

  return () => {
    stopped = true;
    clearInterval(interval);
  };
}

export function prefetchSentiment(ticker: string): void {
  if (!getCachedSentiment(ticker)) {
    fetchLiveSentiment(ticker);
  }
}
