import type { Candle } from '../types/trading';
import { marketSimulator } from './marketSimulator';
import { getFinnhubSymbol, isCryptoKey } from './symbolRegistry';

export interface LiveQuoteData {
  price: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

const TIMEFRAME_TO_FINNHUB: Record<string, string> = {
  '1m': '1',
  '5m': '5',
  '15m': '15',
  '1H': '60',
  '4H': '60',
  '1D': 'D',
};

function finnhubSymbol(ticker: string): string {
  return getFinnhubSymbol(ticker);
}

function isCrypto(ticker: string): boolean {
  return isCryptoKey(ticker);
}

export function hasLiveMarketApiKey(): boolean {
  return Boolean(import.meta.env.VITE_FINNHUB_API_KEY || import.meta.env.VITE_ALPHA_VANTAGE_API_KEY);
}

export function prefersFinnhub(): boolean {
  return Boolean(import.meta.env.VITE_FINNHUB_API_KEY);
}

async function fetchFinnhubQuote(ticker: string): Promise<LiveQuoteData | null> {
  const token = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!token) return null;

  const symbol = finnhubSymbol(ticker);
  const url = `/api/finnhub/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${token}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const json = await res.json();
  if (!json.c || json.c === 0) return null;

  return {
    price: json.c,
    open: json.o ?? json.pc,
    high: json.h ?? json.c,
    low: json.l ?? json.c,
    prevClose: json.pc ?? json.c,
    change: json.d ?? json.c - (json.pc ?? json.c),
    changePercent: json.dp ?? 0,
    timestamp: (json.t ?? Math.floor(Date.now() / 1000)) * 1000,
  };
}

async function fetchAlphaVantageQuote(ticker: string): Promise<LiveQuoteData | null> {
  const apiKey = import.meta.env.VITE_ALPHA_VANTAGE_API_KEY;
  if (!apiKey) return null;

  const avSymbol = ticker.replace('-USD', '');
  const url = `/api/alphavantage/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(avSymbol)}&apikey=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const json = await res.json();
  if (json.Note || json.Information) {
    console.warn('[LiveMarket] Alpha Vantage rate limit');
    return null;
  }

  const q = json['Global Quote'];
  if (!q || !q['05. price']) return null;

  const price = parseFloat(q['05. price']);
  const change = parseFloat(q['09. change'] ?? '0');
  const changePercent = parseFloat((q['10. change percent'] ?? '0').replace('%', ''));

  return {
    price,
    open: parseFloat(q['02. open'] ?? q['05. price']),
    high: parseFloat(q['03. high'] ?? q['05. price']),
    low: parseFloat(q['04. low'] ?? q['05. price']),
    prevClose: parseFloat(q['08. previous close'] ?? q['05. price']),
    change,
    changePercent,
    timestamp: Date.now(),
  };
}

export async function fetchLiveQuote(ticker: string): Promise<LiveQuoteData | null> {
  try {
    if (prefersFinnhub()) {
      const quote = await fetchFinnhubQuote(ticker);
      if (quote) return quote;
    }
    return await fetchAlphaVantageQuote(ticker);
  } catch (err) {
    console.warn(`[LiveMarket] Quote fetch failed for ${ticker}:`, err);
    return null;
  }
}

function aggregateTo4H(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const interval = 14400;
  const groups = new Map<number, Candle[]>();
  for (const c of candles) {
    const bucket = c.time - (c.time % interval);
    if (!groups.has(bucket)) groups.set(bucket, []);
    groups.get(bucket)!.push(c);
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => a - b)
    .map(([time, group]) => ({
      time,
      open: group[0].open,
      high: Math.max(...group.map((c) => c.high)),
      low: Math.min(...group.map((c) => c.low)),
      close: group[group.length - 1].close,
      volume: group.reduce((s, c) => s + c.volume, 0),
    }));
}

async function fetchFinnhubCandles(ticker: string, timeframe: string): Promise<Candle[] | null> {
  const token = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!token) return null;

  const resolution = TIMEFRAME_TO_FINNHUB[timeframe] ?? '5';
  const to = Math.floor(Date.now() / 1000);
  const daysBack = timeframe === '1D' ? 365 : timeframe === '4H' ? 60 : timeframe === '1H' ? 30 : 7;
  const from = to - daysBack * 86400;

  const symbol = finnhubSymbol(ticker);
  const crypto = isCrypto(ticker) || symbol.includes(':');
  const endpoint = crypto ? 'crypto/candle' : 'stock/candle';
  const url = `/api/finnhub/api/v1/${endpoint}?symbol=${encodeURIComponent(symbol)}&resolution=${resolution}&from=${from}&to=${to}&token=${token}`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const json = await res.json();
  if (json.s !== 'ok' || !json.t?.length) return null;

  const candles: Candle[] = json.t.map((t: number, i: number) => ({
    time: t,
    open: json.o[i],
    high: json.h[i],
    low: json.l[i],
    close: json.c[i],
    volume: json.v[i] ?? 0,
  }));

  if (timeframe === '4H') return aggregateTo4H(candles);
  return candles;
}

const candleCache = new Map<string, { data: Candle[]; expires: number }>();
const CANDLE_CACHE_TTL = 5 * 60 * 1000;

export async function fetchLiveCandles(ticker: string, timeframe: string): Promise<Candle[] | null> {
  const cacheKey = `${ticker}:${timeframe}`;
  const cached = candleCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.data;

  try {
    const candles = await fetchFinnhubCandles(ticker, timeframe);
    if (candles && candles.length > 0) {
      candleCache.set(cacheKey, { data: candles, expires: Date.now() + CANDLE_CACHE_TTL });
      return candles;
    }
    return null;
  } catch (err) {
    console.warn(`[LiveMarket] Candle fetch failed for ${ticker}:`, err);
    return null;
  }
}

export function invalidateCandleCache(ticker?: string): void {
  if (!ticker) {
    candleCache.clear();
    return;
  }
  for (const key of candleCache.keys()) {
    if (key.startsWith(`${ticker}:`)) candleCache.delete(key);
  }
}

export async function loadSymbolLiveData(key: string, timeframe: string): Promise<boolean> {
  const quote = await fetchLiveQuote(key);
  if (quote) {
    marketSimulator.applyLiveQuote(key, quote);
  }
  const candles = await fetchLiveCandles(key, timeframe);
  if (candles) {
    marketSimulator.setLiveCandles(key, timeframe, candles);
  }
  return Boolean(quote || candles);
}
