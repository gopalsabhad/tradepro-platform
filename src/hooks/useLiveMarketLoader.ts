import { useEffect, useRef } from 'react';
import {
  fetchLiveCandles,
  fetchLiveQuote,
  hasLiveMarketApiKey,
} from '../lib/liveMarketService';
import { marketSimulator } from '../lib/marketSimulator';
import { useTradingStore } from '../store/useTradingStore';

const QUOTE_INTERVAL_MS = 10_000;
const PRIORITY_QUOTE_MS = 5_000;
const STAGGER_MS = 800;

function getActiveTickers(selectedSymbol: string, watchlist: string[]): string[] {
  const tracked = marketSimulator.getTrackedSymbols();
  const merged = new Set([selectedSymbol, ...watchlist, ...tracked]);
  return [...merged];
}

export function useLiveMarketLoader(): boolean {
  const selectedSymbol = useTradingStore((s) => s.selectedSymbol);
  const timeframe = useTradingStore((s) => s.timeframe);
  const watchlist = useTradingStore((s) => s.watchlist);
  const setMarketLive = useTradingStore((s) => s.setMarketLive);
  const idxRef = useRef(0);
  const tickersRef = useRef<string[]>([]);
  const isLive = hasLiveMarketApiKey();

  useEffect(() => {
    tickersRef.current = getActiveTickers(selectedSymbol, watchlist);
  }, [selectedSymbol, watchlist]);

  useEffect(() => {
    if (!isLive) {
      setMarketLive(false);
      return;
    }

    marketSimulator.setLiveMode(true);
    setMarketLive(true);

    const fetchQuote = async (ticker: string) => {
      marketSimulator.ensureSymbol(ticker);
      const quote = await fetchLiveQuote(ticker);
      if (quote) marketSimulator.applyLiveQuote(ticker, quote);
    };

    const fetchCandles = async (ticker: string, tf: string) => {
      marketSimulator.ensureSymbol(ticker);
      const candles = await fetchLiveCandles(ticker, tf);
      if (candles) marketSimulator.setLiveCandles(ticker, tf, candles);
    };

    const bootstrap = async () => {
      const tickers = tickersRef.current;
      for (let i = 0; i < tickers.length; i++) {
        await fetchQuote(tickers[i]);
        if (i < 5) await fetchCandles(tickers[i], '5m');
        await new Promise((r) => setTimeout(r, STAGGER_MS));
      }
      await fetchCandles(selectedSymbol, timeframe);
    };

    bootstrap();

    const rotateInterval = setInterval(() => {
      const tickers = tickersRef.current;
      if (tickers.length === 0) return;
      const ticker = tickers[idxRef.current % tickers.length];
      idxRef.current++;
      fetchQuote(ticker);
    }, QUOTE_INTERVAL_MS);

    const priorityInterval = setInterval(() => {
      fetchQuote(selectedSymbol);
    }, PRIORITY_QUOTE_MS);

    return () => {
      clearInterval(rotateInterval);
      clearInterval(priorityInterval);
      marketSimulator.setLiveMode(false);
      setMarketLive(false);
    };
  }, [isLive, setMarketLive]);

  useEffect(() => {
    if (!isLive) return;
    marketSimulator.ensureSymbol(selectedSymbol);
    fetchLiveCandles(selectedSymbol, timeframe).then((candles) => {
      if (candles) marketSimulator.setLiveCandles(selectedSymbol, timeframe, candles);
    });
  }, [selectedSymbol, timeframe, isLive]);

  return isLive;
}
