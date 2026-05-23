import { useSyncExternalStore, useMemo } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type {
  AlertSettings,
  OrderFormParams,
  OrderSide,
  OrderType,
  StockRecommendation,
  Timeframe,
  TimeInForce,
} from '../types/trading';
import { INITIAL_BALANCE, SYMBOLS } from '../lib/constants';
import { loadAlertSettings, saveAlertSettings } from '../lib/alertService';
import { hasLiveMarketApiKey, loadSymbolLiveData } from '../lib/liveMarketService';
import { marketSimulator } from '../lib/marketSimulator';
import { initDefaultRegistry, searchResultToRegistered } from '../lib/symbolRegistry';
import type { SearchResultItem } from '../lib/symbolRegistry';
import { analyzeAllSymbols, analyzeSymbol, getTopPicks } from '../lib/analysisEngine';
import {
  cancelOrder,
  closePosition,
  computeAccountSummary,
  createInitialTradingState,
  placeOrder,
  processOpenOrders,
  refreshPositions,
} from '../lib/tradingEngine';

interface TradingStore {
  selectedSymbol: string;
  timeframe: Timeframe;
  orderSide: OrderSide;
  orderType: OrderType;
  quantity: number;
  limitPrice: string;
  stopPrice: string;
  timeInForce: TimeInForce;
  leverage: number;
  watchlist: string[];
  activeTab: 'positions' | 'orders' | 'history';
  toast: { message: string; type: 'success' | 'error' } | null;
  newsVersion: number;
  alertSettings: AlertSettings;
  marketLive: boolean;
  searchOpen: boolean;
  screenerOpen: boolean;

  trading: ReturnType<typeof createInitialTradingState>;

  setSelectedSymbol: (symbol: string) => void;
  setTimeframe: (tf: Timeframe) => void;
  setOrderSide: (side: OrderSide) => void;
  setOrderType: (type: OrderType) => void;
  setQuantity: (qty: number) => void;
  setLimitPrice: (price: string) => void;
  setStopPrice: (price: string) => void;
  setTimeInForce: (tif: TimeInForce) => void;
  setLeverage: (lev: number) => void;
  toggleWatchlist: (symbol: string) => void;
  setActiveTab: (tab: 'positions' | 'orders' | 'history') => void;
  submitOrder: () => void;
  cancelOrderById: (id: string) => void;
  closePositionById: (id: string) => void;
  showToast: (message: string, type: 'success' | 'error') => void;
  clearToast: () => void;
  syncTradingOnTick: () => void;
  applyRecommendation: (rec: StockRecommendation) => void;
  bumpNewsVersion: () => void;
  setAlertSettings: (settings: AlertSettings) => void;
  setMarketLive: (live: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setScreenerOpen: (open: boolean) => void;
  selectSearchResult: (item: SearchResultItem) => void;
}

export const useTradingStore = create<TradingStore>((set, get) => ({
  selectedSymbol: 'AAPL',
  timeframe: '5m',
  orderSide: 'buy',
  orderType: 'market',
  quantity: 10,
  limitPrice: '',
  stopPrice: '',
  timeInForce: 'GTC',
  leverage: 1,
  watchlist: ['AAPL', 'NVDA', 'TSLA', 'BTC-USD', 'SPY'],
  activeTab: 'positions',
  toast: null,
  newsVersion: 0,
  alertSettings: loadAlertSettings(),
  marketLive: false,
  searchOpen: false,
  screenerOpen: false,
  trading: createInitialTradingState(INITIAL_BALANCE),

  setSelectedSymbol: (symbol) => {
    marketSimulator.ensureSymbol(symbol);
    const quote = marketSimulator.getQuote(symbol);
    set({
      selectedSymbol: symbol,
      limitPrice: quote ? quote.price.toFixed(2) : '',
      stopPrice: quote ? quote.price.toFixed(2) : '',
    });
    if (hasLiveMarketApiKey()) {
      loadSymbolLiveData(symbol, get().timeframe);
    }
  },

  setTimeframe: (timeframe) => set({ timeframe }),
  setOrderSide: (orderSide) => set({ orderSide }),
  setOrderType: (orderType) => set({ orderType }),
  setQuantity: (quantity) => set({ quantity: Math.max(0, quantity) }),
  setLimitPrice: (limitPrice) => set({ limitPrice }),
  setStopPrice: (stopPrice) => set({ stopPrice }),
  setTimeInForce: (timeInForce) => set({ timeInForce }),
  setLeverage: (leverage) => set({ leverage: Math.min(10, Math.max(1, leverage)) }),

  toggleWatchlist: (symbol) => {
    const { watchlist } = get();
    if (watchlist.includes(symbol)) {
      set({ watchlist: watchlist.filter((s) => s !== symbol) });
    } else {
      set({ watchlist: [...watchlist, symbol] });
    }
  },

  setActiveTab: (activeTab) => set({ activeTab }),

  submitOrder: () => {
    const state = get();
    const params: OrderFormParams = {
      symbol: state.selectedSymbol,
      side: state.orderSide,
      type: state.orderType,
      quantity: state.quantity,
      timeInForce: state.timeInForce,
      leverage: state.leverage,
    };

    if (state.orderType === 'limit' || state.orderType === 'stop_limit') {
      params.limitPrice = parseFloat(state.limitPrice);
      if (isNaN(params.limitPrice)) {
        get().showToast('Invalid limit price', 'error');
        return;
      }
    }
    if (state.orderType === 'stop' || state.orderType === 'stop_limit') {
      params.stopPrice = parseFloat(state.stopPrice);
      if (isNaN(params.stopPrice)) {
        get().showToast('Invalid stop price', 'error');
        return;
      }
    }

    const result = placeOrder(state.trading, params);
    if (result.error) {
      get().showToast(result.error, 'error');
      return;
    }

    const refreshed = refreshPositions(result.state);
    set({ trading: refreshed });
    get().showToast(
      `${state.orderSide.toUpperCase()} ${state.quantity} ${state.selectedSymbol} — ${result.order.status}`,
      'success'
    );
  },

  cancelOrderById: (id) => {
    set({ trading: cancelOrder(get().trading, id) });
    get().showToast('Order cancelled', 'success');
  },

  closePositionById: (id) => {
    const result = closePosition(get().trading, id);
    if (result.error) {
      get().showToast(result.error, 'error');
      return;
    }
    set({ trading: refreshPositions(result.state) });
    get().showToast('Position closed', 'success');
  },

  showToast: (message, type) => {
    set({ toast: { message, type } });
    setTimeout(() => get().clearToast(), 3000);
  },

  clearToast: () => set({ toast: null }),

  syncTradingOnTick: () => {
    const { trading } = get();
    const hasOpenOrders = trading.orders.some((o) => o.status === 'open');
    const hasPositions = trading.positions.length > 0;
    if (!hasOpenOrders && !hasPositions) return;

    const processed = processOpenOrders(trading);
    const refreshed = refreshPositions(processed);
    if (refreshed !== trading) {
      set({ trading: refreshed });
    }
  },

  applyRecommendation: (rec) => {
    if (rec.side === 'hold') return;
    set({
      selectedSymbol: rec.symbol,
      orderSide: rec.side,
      orderType: 'limit',
      limitPrice: rec.entryPrice.toFixed(2),
      stopPrice: rec.stopLoss.toFixed(2),
    });
    get().showToast(`Applied ${rec.side.toUpperCase()} signal for ${rec.symbol} @ ${rec.entryPrice.toFixed(2)}`, 'success');
  },

  bumpNewsVersion: () => set((s) => ({ newsVersion: s.newsVersion + 1 })),

  setAlertSettings: (alertSettings) => {
    saveAlertSettings(alertSettings);
    set({ alertSettings });
  },

  setMarketLive: (marketLive) => set({ marketLive }),

  setSearchOpen: (searchOpen) => set({ searchOpen }),

  setScreenerOpen: (screenerOpen) => set({ screenerOpen }),

  selectSearchResult: (item) => {
    searchResultToRegistered(item);
    marketSimulator.ensureSymbol(item.key, 100, item.name);

    const { watchlist, timeframe } = get();
    const nextWatchlist = watchlist.includes(item.key)
      ? watchlist
      : [item.key, ...watchlist].slice(0, 25);

    const quote = marketSimulator.getQuote(item.key);
    set({
      selectedSymbol: item.key,
      watchlist: nextWatchlist,
      searchOpen: false,
      limitPrice: quote ? quote.price.toFixed(2) : '',
      stopPrice: quote ? quote.price.toFixed(2) : '',
    });

    if (hasLiveMarketApiKey()) {
      loadSymbolLiveData(item.key, timeframe);
    }

    get().showToast(`Loaded ${item.displaySymbol} — ${item.name}`, 'success');
  },
}));

function useMarketVersion(): number {
  return useSyncExternalStore(
    (cb) => marketSimulator.subscribe(cb),
    () => marketSimulator.getVersion(),
    () => 0
  );
}

export function useAccountSummary() {
  const trading = useTradingStore((s) => s.trading);
  const version = useMarketVersion();
  return useMemo(() => computeAccountSummary(trading), [trading, version]);
}

export function useSelectedQuote() {
  const symbol = useTradingStore((s) => s.selectedSymbol);
  const version = useMarketVersion();
  return useMemo(() => marketSimulator.getQuote(symbol), [symbol, version]);
}

export function useWatchlistQuotes() {
  const watchlist = useTradingStore((s) => s.watchlist);
  const version = useMarketVersion();
  return useMemo(
    () =>
      watchlist.map((ticker) => ({
        ticker,
        quote: marketSimulator.getQuote(ticker),
      })),
    [watchlist, version]
  );
}

export function useMarketData() {
  const symbol = useTradingStore((s) => s.selectedSymbol);
  const timeframe = useTradingStore((s) => s.timeframe);
  const version = useMarketVersion();
  return useMemo(
    () => ({
      version,
      candles: marketSimulator.getCandles(symbol, timeframe),
      orderBook: marketSimulator.getOrderBook(symbol),
      recentTrades: marketSimulator.getRecentTrades(symbol),
    }),
    [symbol, timeframe, version]
  );
}

export function useOrderPanelState() {
  return useTradingStore(
    useShallow((s) => ({
      selectedSymbol: s.selectedSymbol,
      orderSide: s.orderSide,
      orderType: s.orderType,
      quantity: s.quantity,
      limitPrice: s.limitPrice,
      stopPrice: s.stopPrice,
      timeInForce: s.timeInForce,
      leverage: s.leverage,
      setOrderSide: s.setOrderSide,
      setOrderType: s.setOrderType,
      setQuantity: s.setQuantity,
      setLimitPrice: s.setLimitPrice,
      setStopPrice: s.setStopPrice,
      setTimeInForce: s.setTimeInForce,
      setLeverage: s.setLeverage,
      submitOrder: s.submitOrder,
    }))
  );
}

export function useBottomPanelState() {
  return useTradingStore(
    useShallow((s) => ({
      activeTab: s.activeTab,
      setActiveTab: s.setActiveTab,
      trading: s.trading,
      cancelOrderById: s.cancelOrderById,
      closePositionById: s.closePositionById,
    }))
  );
}

export function useWatchlistState() {
  return useTradingStore(
    useShallow((s) => ({
      selectedSymbol: s.selectedSymbol,
      watchlist: s.watchlist,
      setSelectedSymbol: s.setSelectedSymbol,
      toggleWatchlist: s.toggleWatchlist,
    }))
  );
}

export function useChartControls() {
  return useTradingStore(
    useShallow((s) => ({
      selectedSymbol: s.selectedSymbol,
      timeframe: s.timeframe,
      setTimeframe: s.setTimeframe,
    }))
  );
}

export function useRecommendations() {
  const version = useMarketVersion();
  const newsVersion = useTradingStore((s) => s.newsVersion);
  const watchlist = useTradingStore((s) => s.watchlist);
  return useMemo(() => {
    const all = analyzeAllSymbols(watchlist);
    const { buys, sells } = getTopPicks(all, 3);
    return { all, topBuys: buys, topSells: sells };
  }, [version, newsVersion, watchlist]);
}

export function useSelectedRecommendation() {
  const symbol = useTradingStore((s) => s.selectedSymbol);
  const version = useMarketVersion();
  const newsVersion = useTradingStore((s) => s.newsVersion);
  return useMemo(() => analyzeSymbol(symbol), [symbol, version, newsVersion]);
}

export function useAdvisorActions() {
  return useTradingStore(
    useShallow((s) => ({
      selectedSymbol: s.selectedSymbol,
      setSelectedSymbol: s.setSelectedSymbol,
      applyRecommendation: s.applyRecommendation,
    }))
  );
}

let marketBootstrapped = false;

export function bootstrapMarket(): () => void {
  if (marketBootstrapped) {
    return () => {};
  }
  marketBootstrapped = true;

  initDefaultRegistry(SYMBOLS);
  marketSimulator.init(SYMBOLS, !hasLiveMarketApiKey());

  const quote = marketSimulator.getQuote('AAPL');
  if (quote) {
    useTradingStore.setState({
      limitPrice: quote.price.toFixed(2),
      stopPrice: quote.price.toFixed(2),
    });
  }

  return marketSimulator.subscribe(() => {
    useTradingStore.getState().syncTradingOnTick();
  });
}
