import { useSelectedQuote, useOrderPanelState } from '../store/useTradingStore';
import { COMMISSION_RATE, MAX_LEVERAGE, formatPrice } from '../lib/constants';
import { getDisplaySymbol } from '../lib/symbolRegistry';
import type { OrderType, TimeInForce } from '../types/trading';

const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: 'market', label: 'Market' },
  { value: 'limit', label: 'Limit' },
  { value: 'stop', label: 'Stop' },
  { value: 'stop_limit', label: 'Stop Limit' },
];

const TIF_OPTIONS: { value: TimeInForce; label: string }[] = [
  { value: 'GTC', label: 'GTC' },
  { value: 'DAY', label: 'DAY' },
  { value: 'IOC', label: 'IOC' },
  { value: 'FOK', label: 'FOK' },
];

const QUICK_SIZES = [1, 5, 10, 25, 50, 100];

export function OrderPanel() {
  const quote = useSelectedQuote();
  const {
    selectedSymbol,
    orderSide,
    orderType,
    quantity,
    limitPrice,
    stopPrice,
    timeInForce,
    leverage,
    setOrderSide,
    setOrderType,
    setQuantity,
    setLimitPrice,
    setStopPrice,
    setTimeInForce,
    setLeverage,
    submitOrder,
  } = useOrderPanelState();

  const price = orderType === 'limit' && limitPrice ? parseFloat(limitPrice) : quote?.price ?? 0;
  const notional = price * quantity;
  const fee = notional * COMMISSION_RATE;
  const total = orderSide === 'buy' ? notional + fee : notional - fee;

  const showLimit = orderType === 'limit' || orderType === 'stop_limit';
  const showStop = orderType === 'stop' || orderType === 'stop_limit';

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 border-b border-surface-border">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Place Order</h2>
      </div>

      <div className="p-3 flex flex-col gap-3 flex-1 overflow-y-auto">
        {/* Buy / Sell toggle */}
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-surface rounded-lg">
          <button
            onClick={() => setOrderSide('buy')}
            className={`py-2 rounded-md text-sm font-semibold transition-all ${
              orderSide === 'buy' ? 'btn-buy shadow-lg shadow-teal-900/30' : 'text-gray-400 hover:text-white'
            }`}
          >
            Buy / Long
          </button>
          <button
            onClick={() => setOrderSide('sell')}
            className={`py-2 rounded-md text-sm font-semibold transition-all ${
              orderSide === 'sell' ? 'btn-sell shadow-lg shadow-red-900/30' : 'text-gray-400 hover:text-white'
            }`}
          >
            Sell / Short
          </button>
        </div>

        {/* Order type */}
        <div>
          <label className="text-[10px] uppercase tracking-wider text-gray-500 mb-1 block">Order Type</label>
          <div className="grid grid-cols-2 gap-1">
            {ORDER_TYPES.map((ot) => (
              <button
                key={ot.value}
                onClick={() => setOrderType(ot.value)}
                className={`py-1.5 text-xs rounded border transition-colors ${
                  orderType === ot.value
                    ? 'border-accent-primary bg-accent-primary/10 text-accent-primary'
                    : 'border-surface-border text-gray-400 hover:border-gray-600'
                }`}
              >
                {ot.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quantity */}
        <div>
          <label className="text-[10px] uppercase tracking-wider text-gray-500 mb-1 block">Quantity</label>
          <input
            type="number"
            value={quantity || ''}
            onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
            className="input-field"
            min={0}
            step={1}
          />
          <div className="flex gap-1 mt-1.5 flex-wrap">
            {QUICK_SIZES.map((s) => (
              <button
                key={s}
                onClick={() => setQuantity(s)}
                className="px-2 py-0.5 text-[10px] rounded bg-surface-overlay border border-surface-border text-gray-400 hover:text-white hover:border-gray-600 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Limit price */}
        {showLimit && (
          <div>
            <label className="text-[10px] uppercase tracking-wider text-gray-500 mb-1 block">Limit Price</label>
            <input
              type="number"
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
              className="input-field"
              step="0.01"
              placeholder={quote ? formatPrice(quote.price, selectedSymbol) : '0.00'}
            />
          </div>
        )}

        {/* Stop price */}
        {showStop && (
          <div>
            <label className="text-[10px] uppercase tracking-wider text-gray-500 mb-1 block">Stop Price</label>
            <input
              type="number"
              value={stopPrice}
              onChange={(e) => setStopPrice(e.target.value)}
              className="input-field"
              step="0.01"
              placeholder={quote ? formatPrice(quote.price, selectedSymbol) : '0.00'}
            />
          </div>
        )}

        {/* Time in force */}
        <div>
          <label className="text-[10px] uppercase tracking-wider text-gray-500 mb-1 block">Time in Force</label>
          <div className="grid grid-cols-4 gap-1">
            {TIF_OPTIONS.map((tif) => (
              <button
                key={tif.value}
                onClick={() => setTimeInForce(tif.value)}
                className={`py-1 text-[10px] rounded border transition-colors ${
                  timeInForce === tif.value
                    ? 'border-accent-primary bg-accent-primary/10 text-accent-primary'
                    : 'border-surface-border text-gray-400 hover:border-gray-600'
                }`}
              >
                {tif.label}
              </button>
            ))}
          </div>
        </div>

        {/* Leverage */}
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-[10px] uppercase tracking-wider text-gray-500">Leverage</label>
            <span className="text-[10px] font-mono text-accent-primary">{leverage}x</span>
          </div>
          <input
            type="range"
            min={1}
            max={MAX_LEVERAGE}
            value={leverage}
            onChange={(e) => setLeverage(parseInt(e.target.value))}
            className="w-full accent-accent-primary"
          />
          <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
            <span>1x</span>
            <span>{MAX_LEVERAGE}x</span>
          </div>
        </div>

        {/* Order summary */}
        <div className="mt-auto pt-3 border-t border-surface-border space-y-1.5 text-xs">
          <SummaryRow label="Est. Price" value={formatPrice(price, selectedSymbol)} />
          <SummaryRow label="Notional" value={`$${notional.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} />
          <SummaryRow label="Commission" value={`$${fee.toFixed(2)}`} />
          <SummaryRow
            label={orderSide === 'buy' ? 'Est. Total' : 'Est. Proceeds'}
            value={`$${Math.abs(total).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
            highlight
          />
        </div>

        {/* Submit */}
        <button
          onClick={submitOrder}
          className={`w-full py-3 rounded-lg text-sm font-bold transition-all ${
            orderSide === 'buy'
              ? 'btn-buy shadow-lg shadow-teal-900/40 hover:shadow-teal-800/50'
              : 'btn-sell shadow-lg shadow-red-900/40 hover:shadow-red-800/50'
          }`}
        >
          {orderSide === 'buy' ? 'Buy' : 'Sell'} {quantity} {getDisplaySymbol(selectedSymbol)}
        </button>
      </div>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className={`font-mono ${highlight ? 'text-white font-semibold' : 'text-gray-300'}`}>{value}</span>
    </div>
  );
}
