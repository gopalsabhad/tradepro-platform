import type { Symbol } from '../types/trading';

export const SYMBOLS: Symbol[] = [
  { ticker: 'AAPL', name: 'Apple Inc.', sector: 'Technology', basePrice: 189.5, volatility: 0.012 },
  { ticker: 'MSFT', name: 'Microsoft Corp.', sector: 'Technology', basePrice: 415.2, volatility: 0.011 },
  { ticker: 'GOOGL', name: 'Alphabet Inc.', sector: 'Technology', basePrice: 175.8, volatility: 0.013 },
  { ticker: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer', basePrice: 198.4, volatility: 0.014 },
  { ticker: 'NVDA', name: 'NVIDIA Corp.', sector: 'Technology', basePrice: 875.3, volatility: 0.022 },
  { ticker: 'TSLA', name: 'Tesla Inc.', sector: 'Automotive', basePrice: 248.6, volatility: 0.025 },
  { ticker: 'META', name: 'Meta Platforms', sector: 'Technology', basePrice: 512.7, volatility: 0.016 },
  { ticker: 'JPM', name: 'JPMorgan Chase', sector: 'Finance', basePrice: 198.9, volatility: 0.01 },
  { ticker: 'V', name: 'Visa Inc.', sector: 'Finance', basePrice: 278.4, volatility: 0.009 },
  { ticker: 'BTC-USD', name: 'Bitcoin', sector: 'Crypto', basePrice: 67250, volatility: 0.018 },
  { ticker: 'ETH-USD', name: 'Ethereum', sector: 'Crypto', basePrice: 3450, volatility: 0.02 },
  { ticker: 'SPY', name: 'S&P 500 ETF', sector: 'ETF', basePrice: 528.3, volatility: 0.008 },
];

export const INITIAL_BALANCE = 100_000;
export const DEFAULT_LEVERAGE = 1;
export const MAX_LEVERAGE = 10;
export const COMMISSION_RATE = 0.0005; // 0.05%

export const TIMEFRAMES = ['1m', '5m', '15m', '1H', '4H', '1D'] as const;

export function formatPrice(price: number, symbol?: string): string {
  if (symbol?.includes('USD') && price > 1000) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (price >= 100) return price.toFixed(2);
  if (price >= 1) return price.toFixed(3);
  return price.toFixed(4);
}

export function formatVolume(vol: number): string {
  if (vol >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`;
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(2)}K`;
  return vol.toFixed(0);
}

export function formatPnL(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPercent(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
