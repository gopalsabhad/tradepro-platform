import type {
  Candle,
  MarketQuote,
  OrderBookLevel,
  RecentTrade,
  Symbol,
} from '../types/trading';
import { generateId } from './constants';

interface SymbolState {
  price: number;
  open24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  change24h: number;
  changePercent24h: number;
  candles: Map<string, Candle[]>;
  orderBook: { bids: OrderBookLevel[]; asks: OrderBookLevel[] };
  recentTrades: RecentTrade[];
}

function randomWalk(price: number, volatility: number): number {
  const change = price * volatility * (Math.random() - 0.5) * 2;
  return Math.max(price * 0.5, price + change);
}

function generateCandles(basePrice: number, volatility: number, count: number, intervalSec: number): Candle[] {
  const candles: Candle[] = [];
  let price = basePrice;
  const now = Math.floor(Date.now() / 1000);
  const aligned = now - (now % intervalSec);

  for (let i = count; i >= 0; i--) {
    const time = aligned - i * intervalSec;
    const open = price;
    const move = price * volatility * (Math.random() - 0.48);
    const close = Math.max(basePrice * 0.7, open + move);
    const high = Math.max(open, close) * (1 + Math.random() * volatility * 0.5);
    const low = Math.min(open, close) * (1 - Math.random() * volatility * 0.5);
    const volume = Math.floor(Math.random() * 50000 + 10000);
    candles.push({ time, open, high, low, close, volume });
    price = close;
  }
  return candles;
}

function generateOrderBook(midPrice: number): { bids: OrderBookLevel[]; asks: OrderBookLevel[] } {
  const tick = midPrice > 1000 ? 1 : midPrice > 100 ? 0.01 : 0.001;
  const bids: OrderBookLevel[] = [];
  const asks: OrderBookLevel[] = [];
  let bidTotal = 0;
  let askTotal = 0;

  for (let i = 0; i < 12; i++) {
    const bidPrice = midPrice - tick * (i + 1);
    const askPrice = midPrice + tick * (i + 1);
    const bidSize = Math.floor(Math.random() * 500 + 50);
    const askSize = Math.floor(Math.random() * 500 + 50);
    bidTotal += bidSize;
    askTotal += askSize;
    bids.push({ price: bidPrice, size: bidSize, total: bidTotal });
    asks.push({ price: askPrice, size: askSize, total: askTotal });
  }
  return { bids, asks: asks.reverse() };
}

const INTERVAL_MAP: Record<string, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
};

class MarketSimulator {
  private states = new Map<string, SymbolState>();
  private symbolMeta = new Map<string, Symbol>();
  private listeners = new Set<() => void>();
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private version = 0;
  private initialized = false;
  private liveMode = false;

  isLiveMode(): boolean {
    return this.liveMode;
  }

  setLiveMode(enabled: boolean): void {
    this.liveMode = enabled;
    if (enabled) {
      this.stop();
    } else if (this.initialized) {
      this.start();
    }
  }

  applyLiveQuote(ticker: string, data: {
    price: number;
    open: number;
    high: number;
    low: number;
    prevClose: number;
    change?: number;
    changePercent?: number;
  }): void {
    this.ensureSymbol(ticker, data.price);
    const state = this.states.get(ticker);
    if (!state) return;

    const prevPrice = state.price;
    state.price = data.price;
    state.open24h = data.open;
    state.high24h = data.high;
    state.low24h = data.low;
    state.change24h = data.change ?? data.price - data.prevClose;
    state.changePercent24h = data.changePercent ?? (data.prevClose > 0 ? ((data.price - data.prevClose) / data.prevClose) * 100 : 0);

    const candles1m = state.candles.get('1m');
    if (candles1m && candles1m.length > 0) {
      const last = candles1m[candles1m.length - 1];
      last.close = data.price;
      last.high = Math.max(last.high, data.price);
      last.low = Math.min(last.low, data.price);
    }

    for (const key of [...state.candles.keys()]) {
      if (key !== '1m') state.candles.delete(key);
    }

    state.orderBook = generateOrderBook(data.price);

    if (Math.abs(data.price - prevPrice) > 0.001) {
      state.recentTrades.unshift({
        id: generateId(),
        price: data.price,
        size: Math.floor(Math.random() * 100 + 10),
        side: data.price >= prevPrice ? 'buy' : 'sell',
        time: Date.now(),
      });
      if (state.recentTrades.length > 30) state.recentTrades.pop();
    }

    this.version += 1;
    this.notify();
  }

  setLiveCandles(ticker: string, timeframe: string, candles: Candle[]): void {
    this.ensureSymbol(ticker, candles[candles.length - 1]?.close ?? 100);
    const state = this.states.get(ticker);
    if (!state || candles.length === 0) return;

    state.candles.set(timeframe, candles);
    const last = candles[candles.length - 1];
    state.price = last.close;
    state.high24h = Math.max(state.high24h, ...candles.slice(-20).map((c) => c.high));
    state.low24h = Math.min(state.low24h, ...candles.slice(-20).map((c) => c.low));

    this.version += 1;
    this.notify();
  }

  init(symbols: Symbol[], autoStart = true) {
    if (this.initialized) return;
    this.initialized = true;

    for (const sym of symbols) {
      this.symbolMeta.set(sym.ticker, sym);
      const candles1m = generateCandles(sym.basePrice, sym.volatility, 200, 60);
      const lastCandle = candles1m[candles1m.length - 1];
      const price = lastCandle.close;
      this.states.set(sym.ticker, {
        price,
        open24h: candles1m[0].open,
        high24h: Math.max(...candles1m.map((c) => c.high)),
        low24h: Math.min(...candles1m.map((c) => c.low)),
        volume24h: candles1m.reduce((s, c) => s + c.volume, 0),
        change24h: 0,
        changePercent24h: 0,
        candles: new Map([['1m', candles1m]]),
        orderBook: generateOrderBook(price),
        recentTrades: this.generateInitialTrades(price),
      });
    }
    if (autoStart && !this.liveMode) this.start();
  }

  ensureSymbol(ticker: string, seedPrice = 100, name?: string): void {
    if (this.states.has(ticker)) return;

    this.symbolMeta.set(ticker, {
      ticker,
      name: name ?? ticker,
      sector: 'Unknown',
      basePrice: seedPrice,
      volatility: 0.015,
    });

    this.states.set(ticker, {
      price: seedPrice,
      open24h: seedPrice,
      high24h: seedPrice,
      low24h: seedPrice,
      volume24h: 0,
      change24h: 0,
      changePercent24h: 0,
      candles: new Map(),
      orderBook: generateOrderBook(seedPrice),
      recentTrades: this.generateInitialTrades(seedPrice),
    });
  }

  getTrackedSymbols(): string[] {
    return [...this.states.keys()];
  }

  private generateInitialTrades(price: number): RecentTrade[] {
    const trades: RecentTrade[] = [];
    const now = Date.now();
    for (let i = 0; i < 20; i++) {
      trades.push({
        id: generateId(),
        price: price * (1 + (Math.random() - 0.5) * 0.002),
        size: Math.floor(Math.random() * 200 + 10),
        side: Math.random() > 0.5 ? 'buy' : 'sell',
        time: now - i * 3000,
      });
    }
    return trades;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  start() {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private tick() {
    if (this.liveMode) return;

    for (const [ticker, state] of this.states) {
      const vol = this.symbolMeta.get(ticker)?.volatility ?? 0.012;

      state.price = randomWalk(state.price, vol * 0.15);
      state.high24h = Math.max(state.high24h, state.price);
      state.low24h = Math.min(state.low24h, state.price);
      state.volume24h += Math.floor(Math.random() * 1000);

      const candles = state.candles.get('1m');
      if (candles && candles.length > 0) {
        const last = candles[candles.length - 1];
        const now = Math.floor(Date.now() / 1000);
        const candleTime = now - (now % 60);
        if (last.time === candleTime) {
          last.close = state.price;
          last.high = Math.max(last.high, state.price);
          last.low = Math.min(last.low, state.price);
          last.volume += Math.floor(Math.random() * 500);
        } else {
          candles.push({
            time: candleTime,
            open: state.price,
            high: state.price,
            low: state.price,
            close: state.price,
            volume: Math.floor(Math.random() * 5000),
          });
          if (candles.length > 300) candles.shift();
        }
      }

      state.orderBook = generateOrderBook(state.price);
      state.recentTrades.unshift({
        id: generateId(),
        price: state.price,
        size: Math.floor(Math.random() * 100 + 5),
        side: Math.random() > 0.5 ? 'buy' : 'sell',
        time: Date.now(),
      });
      if (state.recentTrades.length > 30) state.recentTrades.pop();
    }
    this.version += 1;
    this.notify();
  }

  getVersion(): number {
    return this.version;
  }

  getQuote(ticker: string): MarketQuote | null {
    const state = this.states.get(ticker);
    if (!state) return null;
    const spread = state.price * 0.0002;

    return {
      symbol: ticker,
      price: state.price,
      bid: state.price - spread / 2,
      ask: state.price + spread / 2,
      change: this.liveMode ? state.change24h : state.price - state.open24h,
      changePercent: this.liveMode ? state.changePercent24h : ((state.price - state.open24h) / state.open24h) * 100,
      high24h: state.high24h,
      low24h: state.low24h,
      volume24h: state.volume24h,
      open24h: state.open24h,
      lastUpdate: Date.now(),
    };
  }

  getCandles(ticker: string, timeframe: string): Candle[] {
    const state = this.states.get(ticker);
    if (!state) return [];

    if (state.candles.has(timeframe)) {
      return state.candles.get(timeframe)!;
    }

    const base1m = state.candles.get('1m') ?? [];
    const interval = INTERVAL_MAP[timeframe] ?? 60;
    const aggregated = this.aggregateCandles(base1m, interval);
    state.candles.set(timeframe, aggregated);
    return aggregated;
  }

  private aggregateCandles(candles: Candle[], intervalSec: number): Candle[] {
    if (candles.length === 0) return [];
    const groups = new Map<number, Candle[]>();
    for (const c of candles) {
      const bucket = c.time - (c.time % intervalSec);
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

  getOrderBook(ticker: string) {
    return this.states.get(ticker)?.orderBook ?? { bids: [], asks: [] };
  }

  getRecentTrades(ticker: string) {
    return this.states.get(ticker)?.recentTrades ?? [];
  }

  getPrice(ticker: string): number {
    return this.states.get(ticker)?.price ?? 0;
  }
}

export const marketSimulator = new MarketSimulator();
