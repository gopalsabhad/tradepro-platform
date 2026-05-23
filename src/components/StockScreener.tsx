import { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Filter,
  Minus,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatPrice } from '../lib/constants';
import {
  countBySide,
  filterRecommendations,
  type RecommendationSideFilter,
} from '../lib/analysisEngine';
import {
  useAdvisorActions,
  useRecommendations,
  useTradingStore,
} from '../store/useTradingStore';
import type { SignalAction, StockRecommendation } from '../types/trading';

const ACTION_CONFIG: Record<
  SignalAction,
  { label: string; color: string; bg: string; icon: typeof TrendingUp }
> = {
  strong_buy: {
    label: 'Strong Buy',
    color: 'text-accent-buy',
    bg: 'bg-accent-buy/20 border-accent-buy/40',
    icon: TrendingUp,
  },
  buy: {
    label: 'Buy',
    color: 'text-accent-buy',
    bg: 'bg-accent-buy/15 border-accent-buy/30',
    icon: TrendingUp,
  },
  hold: {
    label: 'Hold',
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/15 border-yellow-500/30',
    icon: Minus,
  },
  sell: {
    label: 'Sell',
    color: 'text-accent-sell',
    bg: 'bg-accent-sell/15 border-accent-sell/30',
    icon: TrendingDown,
  },
  strong_sell: {
    label: 'Strong Sell',
    color: 'text-accent-sell',
    bg: 'bg-accent-sell/20 border-accent-sell/40',
    icon: TrendingDown,
  },
};

const SIDE_TABS: { id: RecommendationSideFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'buy', label: 'Buy' },
  { id: 'hold', label: 'Hold' },
  { id: 'sell', label: 'Sell' },
];

const CONFIDENCE_PRESETS = [0, 50, 60, 70, 80];

export function StockScreener() {
  const open = useTradingStore((s) => s.screenerOpen);
  const setScreenerOpen = useTradingStore((s) => s.setScreenerOpen);
  const { all } = useRecommendations();
  const { setSelectedSymbol, applyRecommendation } = useAdvisorActions();

  const [sideFilter, setSideFilter] = useState<RecommendationSideFilter>('all');
  const [minConfidence, setMinConfidence] = useState(50);
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => countBySide(all), [all]);

  const filtered = useMemo(
    () =>
      filterRecommendations(all, {
        side: sideFilter,
        minConfidence,
        searchQuery,
      }),
    [all, sideFilter, minConfidence, searchQuery]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setScreenerOpen(true);
      }
      if (e.key === 'Escape' && open) setScreenerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setScreenerOpen]);

  useEffect(() => {
    if (open) {
      setSideFilter('all');
      setMinConfidence(50);
      setSearchQuery('');
    }
  }, [open]);

  const selectRecommendation = (rec: StockRecommendation) => {
    setSelectedSymbol(rec.symbol);
    setScreenerOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] bg-black/60 backdrop-blur-sm"
      onClick={() => setScreenerOpen(false)}
    >
      <div
        className="w-full max-w-4xl mx-4 bg-surface-raised border border-surface-border rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-surface-border flex items-center gap-3 shrink-0">
          <Brain className="w-5 h-5 text-accent-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold">Signal Finder</h2>
            <p className="text-[11px] text-gray-500">
              Find stocks to buy, hold, or sell by confidence level
            </p>
          </div>
          <button
            onClick={() => setScreenerOpen(false)}
            className="p-1.5 rounded hover:bg-surface-overlay text-gray-400"
            aria-label="Close screener"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-surface-border/50 space-y-3 shrink-0">
          <div className="flex flex-wrap gap-2">
            <SummaryChip label="Buy" count={counts.buy} color="text-accent-buy bg-accent-buy/10" />
            <SummaryChip label="Hold" count={counts.hold} color="text-yellow-400 bg-yellow-500/10" />
            <SummaryChip label="Sell" count={counts.sell} color="text-accent-sell bg-accent-sell/10" />
            <span className="ml-auto text-[11px] text-gray-500 self-center">
              {filtered.length} of {all.length} signals
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-gray-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by symbol or name..."
              className="flex-1 bg-surface border border-surface-border rounded-md px-3 py-1.5 text-sm text-white placeholder-gray-500 outline-none focus:border-accent-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-gray-500 shrink-0" />
            {SIDE_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSideFilter(tab.id)}
                className={`px-2.5 py-1 text-[10px] rounded-full font-medium transition-colors ${
                  sideFilter === tab.id
                    ? 'bg-accent-primary/20 text-accent-primary'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-surface-overlay'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[10px] uppercase tracking-wider text-gray-500 shrink-0">
              Min confidence
            </span>
            <input
              type="range"
              min={0}
              max={95}
              step={5}
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
              className="flex-1 min-w-[120px] accent-accent-primary"
            />
            <span className="text-xs font-mono text-accent-primary w-10 text-right">
              {minConfidence === 0 ? 'Any' : `${minConfidence}%`}
            </span>
            <div className="flex gap-1">
              {CONFIDENCE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => setMinConfidence(preset)}
                  className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
                    minConfidence === preset
                      ? 'border-accent-primary text-accent-primary bg-accent-primary/10'
                      : 'border-surface-border text-gray-500 hover:border-gray-600'
                  }`}
                >
                  {preset === 0 ? 'Any' : `${preset}%+`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto min-h-0">
          {filtered.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-gray-500">
              No signals match your filters. Try lowering the confidence threshold or changing the action filter.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface-raised z-10">
                <tr className="text-gray-500 uppercase tracking-wider text-[10px]">
                  <th className="text-left px-4 py-2 font-medium">Symbol</th>
                  <th className="text-left px-2 py-2 font-medium">Signal</th>
                  <th className="text-left px-2 py-2 font-medium">Confidence</th>
                  <th className="text-right px-2 py-2 font-medium">Price</th>
                  <th className="text-left px-2 py-2 font-medium hidden sm:table-cell">Sector</th>
                  <th className="text-left px-2 py-2 font-medium hidden md:table-cell">Risk</th>
                  <th className="text-right px-4 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => (
                  <ScreenerRow
                    key={rec.symbol}
                    rec={rec}
                    onSelect={() => selectRecommendation(rec)}
                    onApply={() => {
                      applyRecommendation(rec);
                      setScreenerOpen(false);
                    }}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 py-2 border-t border-surface-border flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-gray-600 shrink-0">
          <span>
            <kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border">Ctrl+Shift+F</kbd>{' '}
            open finder
          </span>
          <span>
            <kbd className="px-1 py-0.5 rounded bg-surface border border-surface-border">Esc</kbd> close
          </span>
          <span className="text-gray-500">Signals combine technical analysis + sentiment</span>
        </div>
      </div>
    </div>
  );
}

function SummaryChip({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <span className={`px-2 py-1 rounded-md text-[11px] font-medium ${color}`}>
      {count} {label}
    </span>
  );
}

function ScreenerRow({
  rec,
  onSelect,
  onApply,
}: {
  rec: StockRecommendation;
  onSelect: () => void;
  onApply: () => void;
}) {
  const config = ACTION_CONFIG[rec.action];
  const Icon = config.icon;

  return (
    <tr className="border-t border-surface-border/50 hover:bg-surface-overlay/30">
      <td className="px-4 py-2.5">
        <button onClick={onSelect} className="text-left group">
          <div className="font-semibold group-hover:text-accent-primary transition-colors">{rec.symbol}</div>
          <div className="text-[10px] text-gray-500 truncate max-w-[140px]">{rec.name}</div>
        </button>
      </td>
      <td className="px-2 py-2.5">
        <span
          className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-semibold ${config.bg} ${config.color}`}
        >
          <Icon className="w-3 h-3" />
          {config.label}
        </span>
      </td>
      <td className="px-2 py-2.5 min-w-[120px]">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-surface rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                rec.side === 'buy'
                  ? 'bg-accent-buy'
                  : rec.side === 'sell'
                  ? 'bg-accent-sell'
                  : 'bg-yellow-500'
              }`}
              style={{ width: `${rec.confidence}%` }}
            />
          </div>
          <span className="font-mono text-[11px] text-gray-400 w-8">{rec.confidence}%</span>
        </div>
      </td>
      <td className="px-2 py-2.5 text-right font-mono">{formatPrice(rec.currentPrice, rec.symbol)}</td>
      <td className="px-2 py-2.5 text-gray-400 hidden sm:table-cell">{rec.sector}</td>
      <td className="px-2 py-2.5 hidden md:table-cell">
        <span
          className={
            rec.riskLevel === 'high'
              ? 'text-accent-sell'
              : rec.riskLevel === 'medium'
              ? 'text-yellow-400'
              : 'text-accent-buy'
          }
        >
          {rec.riskLevel.toUpperCase()}
        </span>
      </td>
      <td className="px-4 py-2.5 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={onSelect}
            className="px-2 py-1 text-[10px] rounded border border-surface-border hover:border-accent-primary hover:text-accent-primary transition-colors"
          >
            View
          </button>
          {rec.side !== 'hold' && (
            <button
              onClick={onApply}
              className={`px-2 py-1 text-[10px] rounded font-semibold transition-colors ${
                rec.side === 'buy' ? 'btn-buy' : 'btn-sell'
              }`}
            >
              {rec.side.toUpperCase()}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
