import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { SYMBOLS, formatPercent, formatPrice } from '../lib/constants';
import { hasLiveMarketApiKey } from '../lib/liveMarketService';
import type { SearchFilter } from '../lib/symbolSearchService';
import {
  fetchSearchResultQuote,
  hasSymbolSearchApi,
  prefetchTsxSymbols,
  searchSymbols,
} from '../lib/symbolSearchService';
import type { AssetType, SearchResultItem } from '../lib/symbolRegistry';
import { marketSimulator } from '../lib/marketSimulator';
import { useTradingStore } from '../store/useTradingStore';

type FilterTab = SearchFilter;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'stock', label: 'US Stocks' },
  { id: 'tsx', label: 'TSX' },
  { id: 'etf', label: 'ETFs' },
  { id: 'crypto', label: 'Crypto' },
];

const EXCHANGE_BADGE: Record<string, string> = {
  TSX: 'text-red-400 bg-red-500/10',
  US: 'text-blue-400/0',
  CRYPTO: 'text-orange-400/0',
};

const ASSET_BADGE: Record<AssetType, string> = {
  stock: 'text-blue-400 bg-blue-500/10',
  etf: 'text-purple-400 bg-purple-500/10',
  crypto: 'text-orange-400 bg-orange-500/10',
  other: 'text-gray-400 bg-gray-500/10',
};

export function SymbolSearch() {
  const open = useTradingStore((s) => s.searchOpen);
  const setSearchOpen = useTradingStore((s) => s.setSearchOpen);
  const selectSearchResult = useTradingStore((s) => s.selectSearchResult);
  const setSelectedSymbol = useTradingStore((s) => s.setSelectedSymbol);
  const selectedSymbol = useTradingStore((s) => s.selectedSymbol);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [liveQuotes, setLiveQuotes] = useState<Record<string, { price: number; changePercent: number }>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const defaultResults = useMemo<SearchResultItem[]>(
    () =>
      SYMBOLS.map((s) => ({
        key: s.ticker,
        displaySymbol: s.ticker,
        finnhubSymbol: s.ticker,
        name: s.name,
        assetType: s.sector === 'Crypto' ? 'crypto' : s.sector === 'ETF' ? 'etf' : 'stock',
        typeLabel: s.sector,
      })),
    []
  );

  const displayed = query.trim().length >= 1 ? results : defaultResults;
  const filteredDisplay =
    filter === 'all'
      ? displayed
      : filter === 'tsx'
      ? displayed.filter((r) => r.exchange === 'TSX')
      : displayed.filter((r) => r.assetType === filter);

  useEffect(() => {
    if (open && hasSymbolSearchApi()) prefetchTsxSymbols();
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setResults([]);
      setHighlight(0);
      setFilter('all');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !hasSymbolSearchApi()) return;

    if (query.trim().length < 1) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const hits = await searchSymbols(query, filter === 'all' ? 'all' : filter);
      setResults(hits);
      setLoading(false);
      setHighlight(0);
    }, 350);

    return () => clearTimeout(debounceRef.current);
  }, [query, filter, open]);

  useEffect(() => {
    setHighlight(0);
  }, [query, filter]);

  const prefetchQuotes = useCallback(async (items: SearchResultItem[]) => {
    if (!hasLiveMarketApiKey()) return;
    const top = items.slice(0, 8);
    for (const item of top) {
      const q = await fetchSearchResultQuote(item);
      if (q) {
        setLiveQuotes((prev) => ({ ...prev, [item.key]: q }));
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }, []);

  useEffect(() => {
    if (filteredDisplay.length > 0) prefetchQuotes(filteredDisplay);
  }, [filteredDisplay, prefetchQuotes]);

  const selectItem = (item: SearchResultItem) => {
    if (hasSymbolSearchApi() && query.trim().length >= 1) {
      selectSearchResult(item);
    } else {
      setSelectedSymbol(item.key);
      setSearchOpen(false);
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, filteredDisplay.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' && filteredDisplay[highlight]) {
      e.preventDefault();
      selectItem(filteredDisplay[highlight]);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/60 backdrop-blur-sm"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-xl mx-4 bg-surface-raised border border-surface-border rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-surface-border">
          <Search className="w-4 h-4 text-gray-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search US & TSX stocks, ETFs, crypto..."
            className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-accent-primary animate-spin shrink-0" />}
          <button onClick={() => setSearchOpen(false)} className="p-1 rounded hover:bg-surface-overlay text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 px-3 py-2 border-b border-surface-border/50">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 text-[10px] rounded-full font-medium transition-colors ${
                filter === tab.id
                  ? 'bg-accent-primary/20 text-accent-primary'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-surface-overlay'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {hasSymbolSearchApi() && (
            <span className="ml-auto text-[10px] text-accent-buy self-center">Live search</span>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {!hasSymbolSearchApi() && query.trim().length >= 1 ? (
            <div className="px-4 py-6 text-center text-sm text-gray-500">
              Add <code className="text-accent-primary">VITE_FINNHUB_API_KEY</code> to .env to search all markets
            </div>
          ) : filteredDisplay.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-gray-500">
              {loading
                ? 'Searching...'
                : filter === 'tsx'
                ? 'Type to search TSX stocks & ETFs (e.g. RY, SHOP, XIU)'
                : query.trim()
                ? 'No symbols found'
                : 'Type to search US & TSX stocks, ETFs, or crypto'}
            </div>
          ) : (
            filteredDisplay.map((item, i) => {
              const cached = marketSimulator.getQuote(item.key);
              const live = liveQuotes[item.key];
              const price = live?.price ?? cached?.price;
              const changePercent = live?.changePercent ?? cached?.changePercent ?? 0;
              const isActive = item.key === selectedSymbol;
              const isHighlighted = i === highlight;
              const isPositive = changePercent >= 0;

              return (
                <button
                  key={`${item.key}-${i}`}
                  onClick={() => selectItem(item)}
                  onMouseEnter={() => setHighlight(i)}
                  className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors ${
                    isHighlighted ? 'bg-surface-overlay' : 'hover:bg-surface-overlay/50'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">{item.displaySymbol}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase ${ASSET_BADGE[item.assetType]}`}>
                        {item.assetType}
                      </span>
                      {item.exchange === 'TSX' && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase ${EXCHANGE_BADGE.TSX}`}>
                          TSX
                        </span>
                      )}
                      {isActive && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-primary/20 text-accent-primary">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 truncate">{item.name}</div>
                  </div>
                  <div className="text-right shrink-0 min-w-[72px]">
                    <div className="font-mono text-sm">
                      {price != null ? formatPrice(price, item.displaySymbol) : '—'}
                    </div>
                    {price != null && (
                      <div className={`text-xs font-mono ${isPositive ? 'text-accent-buy' : 'text-accent-sell'}`}>
                        {formatPercent(changePercent)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-surface-border flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-gray-600">
          <span><kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border">↑↓</kbd> navigate</span>
          <span><kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border">Enter</kbd> select</span>
          <span><kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border">Esc</kbd> close</span>
          {hasSymbolSearchApi() && (
            <span className="text-gray-500">Finnhub · US & TSX live prices (CAD on TSX)</span>
          )}
        </div>
      </div>
    </div>
  );
}
