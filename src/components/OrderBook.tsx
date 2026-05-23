import { useMarketData, useSelectedQuote } from '../store/useTradingStore';
import { formatPrice } from '../lib/constants';

export function OrderBook() {
  const { orderBook } = useMarketData();
  const quote = useSelectedQuote();

  const maxTotal = Math.max(
    ...orderBook.bids.map((b) => b.total),
    ...orderBook.asks.map((a) => a.total),
    1
  );

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 border-b border-surface-border">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Order Book</h2>
      </div>

      <div className="px-3 py-1.5 grid grid-cols-3 text-[10px] text-gray-500 uppercase tracking-wider border-b border-surface-border/50">
        <span>Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Total</span>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 flex flex-col justify-end">
          {orderBook.asks.slice(0, 8).map((level, i) => (
            <BookRow
              key={`ask-${i}`}
              price={level.price}
              size={level.size}
              total={level.total}
              side="ask"
              depth={(level.total / maxTotal) * 100}
              symbol={quote?.symbol}
            />
          ))}
        </div>

        <div className="py-2 px-3 border-y border-surface-border bg-surface/50 text-center">
          <span className="font-mono text-sm font-semibold text-accent-primary">
            {quote ? formatPrice(quote.price, quote.symbol) : '—'}
          </span>
          <span className="text-[10px] text-gray-500 ml-2">Spread</span>
          <span className="text-[10px] font-mono text-gray-400 ml-1">
            {quote ? formatPrice(quote.ask - quote.bid, quote.symbol) : '—'}
          </span>
        </div>

        <div className="flex-1">
          {orderBook.bids.slice(0, 8).map((level, i) => (
            <BookRow
              key={`bid-${i}`}
              price={level.price}
              size={level.size}
              total={level.total}
              side="bid"
              depth={(level.total / maxTotal) * 100}
              symbol={quote?.symbol}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function BookRow({
  price,
  size,
  total,
  side,
  depth,
  symbol,
}: {
  price: number;
  size: number;
  total: number;
  side: 'bid' | 'ask';
  depth: number;
  symbol?: string;
}) {
  const color = side === 'bid' ? 'bg-accent-buy/10' : 'bg-accent-sell/10';
  const textColor = side === 'bid' ? 'text-accent-buy' : 'text-accent-sell';

  return (
    <div className="relative grid grid-cols-3 px-3 py-0.5 text-xs font-mono hover:bg-surface-overlay/30">
      <div
        className={`absolute inset-y-0 ${side === 'bid' ? 'right-0' : 'right-0'} ${color}`}
        style={{ width: `${depth}%` }}
      />
      <span className={`relative ${textColor}`}>{formatPrice(price, symbol)}</span>
      <span className="relative text-right text-gray-300">{size.toLocaleString()}</span>
      <span className="relative text-right text-gray-500">{total.toLocaleString()}</span>
    </div>
  );
}
