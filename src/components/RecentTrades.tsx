import { useMarketData } from '../store/useTradingStore';
import { formatPrice } from '../lib/constants';

export function RecentTrades() {
  const { recentTrades } = useMarketData();

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 border-b border-surface-border">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Recent Trades</h2>
      </div>

      <div className="px-3 py-1.5 grid grid-cols-3 text-[10px] text-gray-500 uppercase tracking-wider border-b border-surface-border/50">
        <span>Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Time</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {recentTrades.map((trade) => (
          <div
            key={trade.id}
            className="grid grid-cols-3 px-3 py-1 text-xs font-mono hover:bg-surface-overlay/30"
          >
            <span className={trade.side === 'buy' ? 'text-accent-buy' : 'text-accent-sell'}>
              {formatPrice(trade.price)}
            </span>
            <span className="text-right text-gray-300">{trade.size}</span>
            <span className="text-right text-gray-500">
              {new Date(trade.time).toLocaleTimeString('en-US', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
