import { X } from 'lucide-react';
import { useBottomPanelState } from '../store/useTradingStore';
import { formatPnL, formatPercent, formatPrice } from '../lib/constants';

export function BottomPanel() {
  const { activeTab, setActiveTab, trading, cancelOrderById, closePositionById } = useBottomPanelState();

  const openOrders = trading.orders.filter((o) => o.status === 'open' || o.status === 'pending');

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="flex border-b border-surface-border">
        {(
          [
            { id: 'positions' as const, label: 'Positions', count: trading.positions.length },
            { id: 'orders' as const, label: 'Open Orders', count: openOrders.length },
            { id: 'history' as const, label: 'Trade History', count: trading.trades.length },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-xs font-medium transition-colors ${
              activeTab === tab.id ? 'tab-active' : 'tab-inactive'
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-surface-overlay text-[10px]">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto">
        {activeTab === 'positions' && (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-raised">
              <tr className="text-gray-500 uppercase tracking-wider text-[10px]">
                <th className="text-left px-4 py-2 font-medium">Symbol</th>
                <th className="text-left px-2 py-2 font-medium">Side</th>
                <th className="text-right px-2 py-2 font-medium">Qty</th>
                <th className="text-right px-2 py-2 font-medium">Avg Entry</th>
                <th className="text-right px-2 py-2 font-medium">Mark</th>
                <th className="text-right px-2 py-2 font-medium">Unrealized P&L</th>
                <th className="text-right px-2 py-2 font-medium">Margin</th>
                <th className="text-right px-4 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {trading.positions.length === 0 ? (
                <EmptyRow message="No open positions" colSpan={8} />
              ) : (
                trading.positions.map((pos) => (
                  <tr key={pos.id} className="border-t border-surface-border/50 hover:bg-surface-overlay/30">
                    <td className="px-4 py-2 font-semibold">{pos.symbol}</td>
                    <td className="px-2 py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          pos.side === 'long'
                            ? 'bg-accent-buy/20 text-accent-buy'
                            : 'bg-accent-sell/20 text-accent-sell'
                        }`}
                      >
                        {pos.side}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right font-mono">{pos.quantity}</td>
                    <td className="px-2 py-2 text-right font-mono">{formatPrice(pos.avgEntryPrice, pos.symbol)}</td>
                    <td className="px-2 py-2 text-right font-mono">{formatPrice(pos.currentPrice, pos.symbol)}</td>
                    <td
                      className={`px-2 py-2 text-right font-mono ${
                        pos.unrealizedPnL >= 0 ? 'text-accent-buy' : 'text-accent-sell'
                      }`}
                    >
                      {formatPnL(pos.unrealizedPnL)}
                      <span className="text-[10px] ml-1 opacity-70">{formatPercent(pos.unrealizedPnLPercent)}</span>
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-gray-400">
                      ${pos.marginUsed.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => closePositionById(pos.id)}
                        className="px-2 py-1 text-[10px] rounded border border-surface-border hover:border-accent-sell hover:text-accent-sell transition-colors"
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'orders' && (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-raised">
              <tr className="text-gray-500 uppercase tracking-wider text-[10px]">
                <th className="text-left px-4 py-2 font-medium">Symbol</th>
                <th className="text-left px-2 py-2 font-medium">Side</th>
                <th className="text-left px-2 py-2 font-medium">Type</th>
                <th className="text-right px-2 py-2 font-medium">Qty</th>
                <th className="text-right px-2 py-2 font-medium">Limit</th>
                <th className="text-right px-2 py-2 font-medium">Stop</th>
                <th className="text-left px-2 py-2 font-medium">TIF</th>
                <th className="text-left px-2 py-2 font-medium">Status</th>
                <th className="text-right px-4 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {openOrders.length === 0 ? (
                <EmptyRow message="No open orders" colSpan={9} />
              ) : (
                openOrders.map((order) => (
                  <tr key={order.id} className="border-t border-surface-border/50 hover:bg-surface-overlay/30">
                    <td className="px-4 py-2 font-semibold">{order.symbol}</td>
                    <td className={`px-2 py-2 uppercase font-semibold ${order.side === 'buy' ? 'text-accent-buy' : 'text-accent-sell'}`}>
                      {order.side}
                    </td>
                    <td className="px-2 py-2 capitalize">{order.type.replace('_', ' ')}</td>
                    <td className="px-2 py-2 text-right font-mono">{order.quantity}</td>
                    <td className="px-2 py-2 text-right font-mono">
                      {order.limitPrice ? formatPrice(order.limitPrice, order.symbol) : '—'}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">
                      {order.stopPrice ? formatPrice(order.stopPrice, order.symbol) : '—'}
                    </td>
                    <td className="px-2 py-2">{order.timeInForce}</td>
                    <td className="px-2 py-2">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => cancelOrderById(order.id)}
                        className="p-1 rounded hover:bg-surface-overlay text-gray-400 hover:text-accent-sell transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'history' && (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-raised">
              <tr className="text-gray-500 uppercase tracking-wider text-[10px]">
                <th className="text-left px-4 py-2 font-medium">Time</th>
                <th className="text-left px-2 py-2 font-medium">Symbol</th>
                <th className="text-left px-2 py-2 font-medium">Side</th>
                <th className="text-right px-2 py-2 font-medium">Qty</th>
                <th className="text-right px-2 py-2 font-medium">Price</th>
                <th className="text-right px-2 py-2 font-medium">Fee</th>
                <th className="text-right px-4 py-2 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {[...trading.trades].reverse().length === 0 ? (
                <EmptyRow message="No trades yet" colSpan={7} />
              ) : (
                [...trading.trades].reverse().map((trade) => (
                  <tr key={trade.id} className="border-t border-surface-border/50 hover:bg-surface-overlay/30">
                    <td className="px-4 py-2 text-gray-400">
                      {new Date(trade.timestamp).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </td>
                    <td className="px-2 py-2 font-semibold">{trade.symbol}</td>
                    <td className={`px-2 py-2 uppercase font-semibold ${trade.side === 'buy' ? 'text-accent-buy' : 'text-accent-sell'}`}>
                      {trade.side}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">{trade.quantity}</td>
                    <td className="px-2 py-2 text-right font-mono">{formatPrice(trade.price, trade.symbol)}</td>
                    <td className="px-2 py-2 text-right font-mono text-gray-400">${trade.fee.toFixed(2)}</td>
                    <td className="px-4 py-2 text-right font-mono">
                      ${(trade.quantity * trade.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function EmptyRow({ message, colSpan }: { message: string; colSpan: number }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center text-gray-500 text-sm">
        {message}
      </td>
    </tr>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    open: 'bg-blue-500/20 text-blue-400',
    pending: 'bg-yellow-500/20 text-yellow-400',
    filled: 'bg-accent-buy/20 text-accent-buy',
    cancelled: 'bg-gray-500/20 text-gray-400',
    rejected: 'bg-accent-sell/20 text-accent-sell',
  };
  return (
    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${colors[status] ?? colors.open}`}>
      {status}
    </span>
  );
}
