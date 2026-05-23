import type {
  Candle,
  SentimentAnalysis,
  SentimentHeadline,
  SignalAction,
  StockRecommendation,
  TechnicalSignals,
} from '../types/trading';
import { SYMBOLS } from './constants';
import { getCachedSentiment } from './newsService';
import { marketSimulator } from './marketSimulator';
import { getAssetType, getSymbolName } from './symbolRegistry';
import type { Symbol } from '../types/trading';

function sma(values: number[], period: number): number {
  if (values.length < period) return values[values.length - 1] ?? 0;
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function ema(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let result = values[0];
  for (let i = 1; i < values.length; i++) {
    result = values[i] * k + result * (1 - k);
  }
  return result;
}

function computeRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function computeMACD(closes: number[]) {
  if (closes.length < 26) {
    return { macd: 0, signal: 0, histogram: 0, trend: 'bearish' as const };
  }
  const ema12 = ema(closes, 12);
  const ema26 = ema(closes, 26);
  const macdLine = ema12 - ema26;

  const macdHistory: number[] = [];
  for (let i = 26; i <= closes.length; i++) {
    const slice = closes.slice(0, i);
    macdHistory.push(ema(slice, 12) - ema(slice, 26));
  }
  const signalLine = ema(macdHistory, 9);
  const histogram = macdLine - signalLine;

  return {
    macd: macdLine,
    signal: signalLine,
    histogram,
    trend: histogram >= 0 ? ('bullish' as const) : ('bearish' as const),
  };
}

function hashTicker(ticker: string): number {
  let h = 0;
  for (let i = 0; i < ticker.length; i++) h = (h * 31 + ticker.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const NEWS_TEMPLATES: Record<string, string[]> = {
  positive: [
    '{ticker} beats earnings expectations, raises full-year guidance',
    'Analysts upgrade {name} citing strong product pipeline',
    '{ticker} announces major partnership driving investor optimism',
    'Institutional investors increase stake in {name}',
    '{ticker} revenue growth accelerates for third consecutive quarter',
  ],
  negative: [
    '{ticker} faces regulatory scrutiny over market practices',
    'Analysts downgrade {name} on margin pressure concerns',
    '{ticker} misses revenue estimates, stock under pressure',
    'Supply chain headwinds weigh on {name} outlook',
    '{ticker} CEO departure sparks leadership uncertainty',
  ],
  neutral: [
    '{ticker} trading flat ahead of Fed decision',
    '{name} scheduled to report earnings next week',
    'Sector rotation impacts {ticker} near-term performance',
    '{ticker} maintains dividend, no change to outlook',
    'Options activity elevated in {name} ahead of catalyst',
  ],
};

const NEWS_SOURCES = ['Reuters', 'Bloomberg', 'CNBC', 'MarketWatch', 'WSJ', 'Barron\'s'];

function buildSentiment(
  ticker: string,
  name: string,
  quote: { changePercent: number; volume24h: number },
  technicalScore: number
): SentimentAnalysis {
  const live = getCachedSentiment(ticker);
  if (live) {
    return { ...live, source: 'live' };
  }

  const seed = hashTicker(ticker);
  const hourBucket = Math.floor(Date.now() / 3_600_000);

  const newsBase = ((seed + hourBucket) % 100) / 100;
  const newsScore = Math.round(
    (newsBase - 0.5) * 60 + quote.changePercent * 2 + technicalScore * 0.15
  );
  const socialScore = Math.round(
    quote.changePercent * 3 + (quote.volume24h > 500000 ? 15 : -5) + ((seed % 40) - 20)
  );
  const analystScore = Math.round(
    technicalScore * 0.5 + quote.changePercent * 1.5 + ((seed % 30) - 15)
  );

  const overallScore = Math.max(-100, Math.min(100, Math.round(
    newsScore * 0.35 + socialScore * 0.3 + analystScore * 0.35
  )));

  const label =
    overallScore >= 40 ? 'very_bullish' :
    overallScore >= 15 ? 'bullish' :
    overallScore <= -40 ? 'very_bearish' :
    overallScore <= -15 ? 'bearish' : 'neutral';

  const headlines: SentimentHeadline[] = [];
  const types: Array<'positive' | 'negative' | 'neutral'> = ['positive', 'negative', 'neutral'];
  for (let i = 0; i < 3; i++) {
    const typeIdx = overallScore > 20 ? 0 : overallScore < -20 ? 1 : (i + seed) % 3;
    const type = types[typeIdx === 0 ? 0 : typeIdx === 1 ? 1 : 2];
    const templates = NEWS_TEMPLATES[type];
    const template = templates[(seed + i * 7) % templates.length];
    headlines.push({
      title: template.replace('{ticker}', ticker).replace('{name}', name),
      source: NEWS_SOURCES[(seed + i) % NEWS_SOURCES.length],
      sentiment: type === 'positive' ? 'positive' : type === 'negative' ? 'negative' : 'neutral',
      timeAgo: i === 0 ? '12m ago' : i === 1 ? '1h ago' : '3h ago',
    });
  }

  return { overallScore, newsScore, socialScore, analystScore, label, headlines, source: 'simulated' };
}

function analyzeTechnicals(candles: Candle[], quote: { price: number; high24h: number; low24h: number; volume24h: number }): TechnicalSignals {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const rsi = computeRSI(closes);
  const rsiSignal = rsi <= 30 ? 'oversold' : rsi >= 70 ? 'overbought' : 'neutral';

  const macd = computeMACD(closes);
  const sma10 = sma(closes, 10);
  const sma20 = sma(closes, 20);

  let smaCross: TechnicalSignals['smaCross'] = 'none';
  if (closes.length >= 20) {
    const prevSma10 = sma(closes.slice(0, -1), 10);
    const prevSma20 = sma(closes.slice(0, -1), 20);
    if (prevSma10 <= prevSma20 && sma10 > sma20) smaCross = 'golden';
    else if (prevSma10 >= prevSma20 && sma10 < sma20) smaCross = 'death';
  }

  let trend: TechnicalSignals['trend'] = 'sideways';
  if (quote.price > sma20 * 1.005 && sma10 > sma20) trend = 'uptrend';
  else if (quote.price < sma20 * 0.995 && sma10 < sma20) trend = 'downtrend';

  const avgVolume = volumes.length > 0 ? volumes.reduce((a, b) => a + b, 0) / volumes.length : 1;
  const recentVolume = volumes.slice(-5).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(5, volumes.length));
  const volumeRatio = recentVolume / avgVolume;

  const momentum = closes.length >= 10
    ? ((closes[closes.length - 1] - closes[closes.length - 10]) / closes[closes.length - 10]) * 100
    : 0;

  const recent = candles.slice(-20);
  const support = recent.length > 0 ? Math.min(...recent.map((c) => c.low)) : quote.low24h;
  const resistance = recent.length > 0 ? Math.max(...recent.map((c) => c.high)) : quote.high24h;

  let score = 0;
  if (rsi <= 30) score += 25;
  else if (rsi >= 70) score -= 25;
  else score += (50 - rsi) * 0.3;

  if (macd.trend === 'bullish') score += 20;
  else score -= 20;

  if (smaCross === 'golden') score += 25;
  else if (smaCross === 'death') score -= 25;

  if (trend === 'uptrend') score += 15;
  else if (trend === 'downtrend') score -= 15;

  score += Math.max(-15, Math.min(15, momentum * 3));
  score += volumeRatio > 1.2 ? 10 : volumeRatio < 0.8 ? -5 : 0;

  if (quote.price <= support * 1.01) score += 10;
  if (quote.price >= resistance * 0.99) score -= 10;

  return {
    rsi: Math.round(rsi * 10) / 10,
    rsiSignal,
    macd,
    smaCross,
    trend,
    volumeRatio: Math.round(volumeRatio * 100) / 100,
    momentum: Math.round(momentum * 100) / 100,
    support,
    resistance,
    score: Math.round(score),
  };
}

function deriveAction(combinedScore: number): { action: SignalAction; side: 'buy' | 'sell' | 'hold'; confidence: number } {
  const confidence = Math.min(95, Math.max(45, Math.abs(combinedScore) + 40));

  if (combinedScore >= 45) return { action: 'strong_buy', side: 'buy', confidence };
  if (combinedScore >= 18) return { action: 'buy', side: 'buy', confidence };
  if (combinedScore <= -45) return { action: 'strong_sell', side: 'sell', confidence };
  if (combinedScore <= -18) return { action: 'sell', side: 'sell', confidence };
  return { action: 'hold', side: 'hold', confidence: Math.max(40, 60 - Math.abs(combinedScore)) };
}

function buildReasons(technical: TechnicalSignals, sentiment: SentimentAnalysis, quote: { changePercent: number }): string[] {
  const reasons: string[] = [];

  if (technical.rsiSignal === 'oversold') reasons.push(`RSI at ${technical.rsi} — oversold, potential bounce`);
  else if (technical.rsiSignal === 'overbought') reasons.push(`RSI at ${technical.rsi} — overbought, caution advised`);
  else reasons.push(`RSI at ${technical.rsi} — neutral momentum zone`);

  reasons.push(
    technical.macd.trend === 'bullish'
      ? 'MACD histogram positive — bullish momentum building'
      : 'MACD histogram negative — bearish momentum dominant'
  );

  if (technical.smaCross === 'golden') reasons.push('Golden cross detected (SMA10 > SMA20)');
  else if (technical.smaCross === 'death') reasons.push('Death cross detected (SMA10 < SMA20)');

  reasons.push(
    technical.trend === 'uptrend' ? 'Price in confirmed uptrend above moving averages' :
    technical.trend === 'downtrend' ? 'Price in downtrend below moving averages' :
    'Price consolidating in sideways range'
  );

  if (technical.volumeRatio > 1.3) reasons.push(`Volume ${(technical.volumeRatio * 100 - 100).toFixed(0)}% above average — strong participation`);
  else if (technical.volumeRatio < 0.7) reasons.push('Below-average volume — weak conviction');

  const sentimentLabel =
    sentiment.label === 'very_bullish' ? 'Very bullish' :
    sentiment.label === 'bullish' ? 'Bullish' :
    sentiment.label === 'very_bearish' ? 'Very bearish' :
    sentiment.label === 'bearish' ? 'Bearish' : 'Neutral';

  reasons.push(`Sentiment score ${sentiment.overallScore}/100 (${sentimentLabel}) — news ${sentiment.newsScore > 0 ? '+' : ''}${sentiment.newsScore}, social ${sentiment.socialScore > 0 ? '+' : ''}${sentiment.socialScore}`);

  if (Math.abs(quote.changePercent) > 1) {
    reasons.push(`24h change ${quote.changePercent >= 0 ? '+' : ''}${quote.changePercent.toFixed(2)}%`);
  }

  return reasons.slice(0, 6);
}

function computePriceLevels(
  side: 'buy' | 'sell' | 'hold',
  price: number,
  support: number,
  resistance: number,
  volatility: number
): { entryPrice: number; targetPrice: number; stopLoss: number } {
  const range = resistance - support || price * volatility * 10;
  const buffer = range * 0.02;

  if (side === 'buy') {
    const entryPrice = Math.min(price, support + buffer);
    const targetPrice = resistance + range * 0.15;
    const stopLoss = support - buffer;
    return { entryPrice, targetPrice, stopLoss: Math.max(stopLoss, price * 0.97) };
  }
  if (side === 'sell') {
    const entryPrice = Math.max(price, resistance - buffer);
    const targetPrice = support - range * 0.15;
    const stopLoss = resistance + buffer;
    return { entryPrice, targetPrice, stopLoss: Math.min(stopLoss, price * 1.03) };
  }
  return {
    entryPrice: price,
    targetPrice: price * 1.02,
    stopLoss: price * 0.98,
  };
}

export function analyzeSymbol(ticker: string): StockRecommendation | null {
  const meta = SYMBOLS.find((s) => s.ticker === ticker) ?? {
    ticker,
    name: getSymbolName(ticker),
    sector: getAssetType(ticker) === 'crypto' ? 'Crypto' : getAssetType(ticker) === 'etf' ? 'ETF' : 'Technology',
    basePrice: marketSimulator.getPrice(ticker) || 100,
    volatility: getAssetType(ticker) === 'crypto' ? 0.02 : 0.012,
  } satisfies Symbol;
  const quote = marketSimulator.getQuote(ticker);
  if (!quote) return null;

  const candles = marketSimulator.getCandles(ticker, '15m');
  const technical = analyzeTechnicals(candles, quote);
  const sentiment = buildSentiment(ticker, meta.name, quote, technical.score);

  const combinedScore = Math.round(technical.score * 0.6 + sentiment.overallScore * 0.4);
  const { action, side, confidence } = deriveAction(combinedScore);
  const { entryPrice, targetPrice, stopLoss } = computePriceLevels(
    side,
    quote.price,
    technical.support,
    technical.resistance,
    meta.volatility
  );

  const volatilityPct = meta.volatility * 100;
  const riskLevel: StockRecommendation['riskLevel'] =
    volatilityPct > 2 ? 'high' : volatilityPct > 1.2 ? 'medium' : 'low';

  return {
    symbol: ticker,
    name: meta.name,
    sector: meta.sector,
    action,
    side,
    confidence,
    currentPrice: quote.price,
    entryPrice,
    targetPrice,
    stopLoss,
    technical,
    sentiment,
    reasons: buildReasons(technical, sentiment, quote),
    riskLevel,
    timestamp: Date.now(),
  };
}

export function analyzeAllSymbols(extraTickers: string[] = []): StockRecommendation[] {
  const tickers = new Set([...SYMBOLS.map((s) => s.ticker), ...extraTickers]);
  return [...tickers]
    .map((t) => analyzeSymbol(t))
    .filter((r): r is StockRecommendation => r !== null)
    .sort((a, b) => {
      const priority = (r: StockRecommendation) => {
        if (r.side === 'hold') return -100 + r.confidence;
        return r.confidence * (r.action.startsWith('strong') ? 1.2 : 1);
      };
      return priority(b) - priority(a);
    });
}

export function getTopPicks(recommendations: StockRecommendation[], count = 3): {
  buys: StockRecommendation[];
  sells: StockRecommendation[];
} {
  const buys = recommendations.filter((r) => r.side === 'buy').slice(0, count);
  const sells = recommendations.filter((r) => r.side === 'sell').slice(0, count);
  return { buys, sells };
}

export type RecommendationSideFilter = 'all' | 'buy' | 'hold' | 'sell';

export interface ScreenerFilters {
  side: RecommendationSideFilter;
  minConfidence: number;
  searchQuery?: string;
}

export function countBySide(recommendations: StockRecommendation[]): Record<'buy' | 'hold' | 'sell', number> {
  return recommendations.reduce(
    (acc, r) => {
      acc[r.side] += 1;
      return acc;
    },
    { buy: 0, hold: 0, sell: 0 }
  );
}

export function filterRecommendations(
  recommendations: StockRecommendation[],
  filters: ScreenerFilters
): StockRecommendation[] {
  const query = filters.searchQuery?.trim().toLowerCase() ?? '';

  return recommendations
    .filter((r) => {
      if (filters.side !== 'all' && r.side !== filters.side) return false;
      if (filters.minConfidence > 0 && r.confidence < filters.minConfidence) return false;
      if (query && !r.symbol.toLowerCase().includes(query) && !r.name.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      const sideRank = { buy: 3, sell: 2, hold: 1 };
      return sideRank[b.side] - sideRank[a.side];
    });
}
