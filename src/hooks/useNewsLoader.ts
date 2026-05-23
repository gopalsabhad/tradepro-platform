import { useEffect } from 'react';
import { SYMBOLS } from '../lib/constants';
import { hasApiKeysConfigured, onSentimentUpdate, prefetchSentiment, startNewsLoader } from '../lib/newsService';
import { useTradingStore } from '../store/useTradingStore';

export function useNewsLoader(): void {
  const bumpNewsVersion = useTradingStore((s) => s.bumpNewsVersion);

  useEffect(() => {
    if (!hasApiKeysConfigured()) return;

    const tickers = SYMBOLS.map((s) => s.ticker);
    prefetchSentiment('AAPL');
    prefetchSentiment('NVDA');

    const stopLoader = startNewsLoader(tickers);
    const stopListener = onSentimentUpdate(() => bumpNewsVersion());

    return () => {
      stopLoader();
      stopListener();
    };
  }, [bumpNewsVersion]);
}
