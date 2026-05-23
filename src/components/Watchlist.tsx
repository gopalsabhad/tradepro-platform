import { Star } from 'lucide-react';
import { formatPercent, formatPrice } from '../lib/constants';
import { getDisplaySymbol, getSymbolName } from '../lib/symbolRegistry';
import { useWatchlistState, useWatchlistQuotes } from '../store/useTradingStore';

export function Watchlist() {
  const { selectedSymbol, setSelectedSymbol, toggleWatchlist, watchlist } = useWatchlistState();
  const quotes = useWatchlistQuotes();

  return (
    <aside className="panel flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2.5 border-b border-surface-border flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Watchlist</h2>
        <span className="text-[10px] text-gray-600">{watchlist.length} symbols</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {quotes.map(({ ticker, quote }) => {
          const isSelected = ticker === selectedSymbol;
          const isPositive = (quote?.changePercent ?? 0) >= 0;
          const display = getDisplaySymbol(ticker);

          return (
            <button
              key={ticker}
              onClick={() => setSelectedSymbol(ticker)}
              className={`w-full px-3 py-2.5 flex items-center gap-2 text-left transition-colors border-l-2 ${
                isSelected
                  ? 'bg-surface-overlay border-l-accent-primary'
                  : 'border-l-transparent hover:bg-surface-overlay/50'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm">{display}</span>
                  <Star
                    className={`w-3 h-3 shrink-0 cursor-pointer ${
                      watchlist.includes(ticker) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWatchlist(ticker);
                    }}
                  />
                </div>
                <div className="text-[10px] text-gray-500 truncate">{getSymbolName(ticker)}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-sm">
                  {quote ? formatPrice(quote.price, display) : '—'}
                </div>
                <div className={`text-xs font-mono ${isPositive ? 'text-accent-buy' : 'text-accent-sell'}`}>
                  {quote ? formatPercent(quote.changePercent) : '—'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-surface-border p-2">
        <div className="text-[10px] text-gray-600 uppercase tracking-wider mb-1.5 px-1">
          Use Ctrl+K to search all markets
        </div>
      </div>
    </aside>
  );
}
