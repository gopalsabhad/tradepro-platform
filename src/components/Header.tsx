import { Activity, Bell, Brain, Radio, Search, TrendingUp, Wallet } from 'lucide-react';
import { useAccountSummary, useTradingStore } from '../store/useTradingStore';
import { formatPnL, formatPercent } from '../lib/constants';
import { hasLiveMarketApiKey } from '../lib/liveMarketService';

export function Header() {
  const account = useAccountSummary();
  const marketLive = useTradingStore((s) => s.marketLive);
  const setSearchOpen = useTradingStore((s) => s.setSearchOpen);
  const setScreenerOpen = useTradingStore((s) => s.setScreenerOpen);
  const hasApiKey = hasLiveMarketApiKey();

  return (
    <header className="h-12 flex items-center justify-between px-4 border-b border-surface-border bg-surface-raised shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-accent-primary/20 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-accent-primary" />
          </div>
          <span className="font-bold text-lg tracking-tight">
            Trade<span className="text-accent-primary">Pro</span>
          </span>
        </div>
        <button
          onClick={() => setSearchOpen(true)}
          className="hidden md:flex items-center gap-1 ml-4 px-3 py-1.5 bg-surface rounded-md border border-surface-border hover:border-gray-600 transition-colors cursor-text"
        >
          <Search className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-xs text-gray-500">Search 10,000+ symbols...</span>
          <kbd className="ml-6 text-[10px] text-gray-600 bg-surface-overlay px-1.5 py-0.5 rounded">Ctrl+K</kbd>
        </button>
        <button
          onClick={() => setScreenerOpen(true)}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-surface rounded-md border border-surface-border hover:border-accent-primary/50 hover:text-accent-primary transition-colors"
          title="Find buy/hold/sell signals (Ctrl+Shift+F)"
        >
          <Brain className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">Signal Finder</span>
        </button>
      </div>

      <div className="flex items-center gap-6">
        <div className="hidden lg:flex items-center gap-6 text-sm">
          <Stat label="Balance" value={`$${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} />
          <Stat label="Equity" value={`$${account.equity.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} />
          <Stat
            label="Day P&L"
            value={formatPnL(account.dayPnL)}
            sub={formatPercent(account.dayPnLPercent)}
            positive={account.dayPnL >= 0}
          />
          <Stat
            label="Unrealized"
            value={formatPnL(account.unrealizedPnL)}
            positive={account.unrealizedPnL >= 0}
          />
        </div>

        <div className="flex items-center gap-2">
          {marketLive ? (
            <span className="flex items-center gap-1.5 text-xs text-accent-buy">
              <Radio className="w-3 h-3" />
              Live Market
            </span>
          ) : hasApiKey ? (
            <span className="flex items-center gap-1.5 text-xs text-yellow-500">
              <Activity className="w-3 h-3" />
              Loading…
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-gray-500">
              <Activity className="w-3 h-3" />
              Simulated
            </span>
          )}
          <button
            onClick={() => setSearchOpen(true)}
            className="md:hidden p-2 rounded-md hover:bg-surface-overlay transition-colors"
            aria-label="Search symbols"
          >
            <Search className="w-4 h-4 text-gray-400" />
          </button>
          <button className="p-2 rounded-md hover:bg-surface-overlay transition-colors">
            <Bell className="w-4 h-4 text-gray-400" />
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-surface-overlay border border-surface-border hover:border-gray-600 transition-colors">
            <Wallet className="w-4 h-4 text-accent-primary" />
            <span className="text-sm font-medium">Demo Account</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function Stat({
  label,
  value,
  sub,
  positive,
}: {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
}) {
  const color =
    positive === undefined ? 'text-white' : positive ? 'text-accent-buy' : 'text-accent-sell';

  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-gray-500">{label}</div>
      <div className={`font-mono font-medium ${color}`}>
        {value}
        {sub && <span className="text-xs ml-1 opacity-80">{sub}</span>}
      </div>
    </div>
  );
}
