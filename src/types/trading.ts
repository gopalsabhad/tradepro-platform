export type OrderSide = 'buy' | 'sell';
export type OrderType = 'market' | 'limit' | 'stop' | 'stop_limit';
export type TimeInForce = 'GTC' | 'IOC' | 'FOK' | 'DAY';
export type OrderStatus = 'pending' | 'open' | 'filled' | 'partially_filled' | 'cancelled' | 'rejected';
export type PositionSide = 'long' | 'short';
export type Timeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D';

export interface Symbol {
  ticker: string;
  name: string;
  sector: string;
  basePrice: number;
  volatility: number;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface RecentTrade {
  id: string;
  price: number;
  size: number;
  side: OrderSide;
  time: number;
}

export interface MarketQuote {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  change: number;
  changePercent: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  open24h: number;
  lastUpdate: number;
}

export interface Order {
  id: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  filledQuantity: number;
  limitPrice?: number;
  stopPrice?: number;
  timeInForce: TimeInForce;
  status: OrderStatus;
  createdAt: number;
  updatedAt: number;
  avgFillPrice?: number;
}

export interface Position {
  id: string;
  symbol: string;
  side: PositionSide;
  quantity: number;
  avgEntryPrice: number;
  currentPrice: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  marginUsed: number;
  openedAt: number;
}

export interface Trade {
  id: string;
  orderId: string;
  symbol: string;
  side: OrderSide;
  quantity: number;
  price: number;
  fee: number;
  timestamp: number;
}

export interface AccountSummary {
  balance: number;
  equity: number;
  buyingPower: number;
  marginUsed: number;
  unrealizedPnL: number;
  realizedPnL: number;
  dayPnL: number;
  dayPnLPercent: number;
}

export interface OrderFormParams {
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  limitPrice?: number;
  stopPrice?: number;
  timeInForce: TimeInForce;
  leverage?: number;
}

export type SignalAction = 'strong_buy' | 'buy' | 'hold' | 'sell' | 'strong_sell';

export interface TechnicalSignals {
  rsi: number;
  rsiSignal: 'oversold' | 'neutral' | 'overbought';
  macd: { macd: number; signal: number; histogram: number; trend: 'bullish' | 'bearish' };
  smaCross: 'golden' | 'death' | 'none';
  trend: 'uptrend' | 'downtrend' | 'sideways';
  volumeRatio: number;
  momentum: number;
  support: number;
  resistance: number;
  score: number;
}

export interface SentimentHeadline {
  title: string;
  source: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  timeAgo: string;
}

export interface SentimentAnalysis {
  overallScore: number;
  newsScore: number;
  socialScore: number;
  analystScore: number;
  label: 'very_bearish' | 'bearish' | 'neutral' | 'bullish' | 'very_bullish';
  headlines: SentimentHeadline[];
  source?: 'live' | 'simulated';
}

export interface AlertSettings {
  pushEnabled: boolean;
  emailEnabled: boolean;
  emailAddress: string;
  strongSignalsOnly: boolean;
}

export interface StockRecommendation {
  symbol: string;
  name: string;
  sector: string;
  action: SignalAction;
  side: 'buy' | 'sell' | 'hold';
  confidence: number;
  currentPrice: number;
  entryPrice: number;
  targetPrice: number;
  stopLoss: number;
  technical: TechnicalSignals;
  sentiment: SentimentAnalysis;
  reasons: string[];
  riskLevel: 'low' | 'medium' | 'high';
  timestamp: number;
}
