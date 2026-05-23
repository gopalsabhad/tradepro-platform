import { AlertSettings } from './AlertSettings';
import { Brain, TrendingDown, TrendingUp, Minus, ChevronRight, Zap, Newspaper, BarChart3, Radio, ListFilter } from 'lucide-react';
import { formatPercent, formatPrice } from '../lib/constants';
import { hasApiKeysConfigured } from '../lib/newsService';
import {
  useRecommendations,
  useSelectedRecommendation,
  useAdvisorActions,
  useTradingStore,
} from '../store/useTradingStore';
import type { SignalAction, StockRecommendation } from '../types/trading';

const ACTION_CONFIG: Record<SignalAction, { label: string; color: string; bg: string; icon: typeof TrendingUp }> = {
  strong_buy: { label: 'Strong Buy', color: 'text-accent-buy', bg: 'bg-accent-buy/20 border-accent-buy/40', icon: TrendingUp },
  buy: { label: 'Buy', color: 'text-accent-buy', bg: 'bg-accent-buy/15 border-accent-buy/30', icon: TrendingUp },
  hold: { label: 'Hold', color: 'text-yellow-400', bg: 'bg-yellow-500/15 border-yellow-500/30', icon: Minus },
  sell: { label: 'Sell', color: 'text-accent-sell', bg: 'bg-accent-sell/15 border-accent-sell/30', icon: TrendingDown },
  strong_sell: { label: 'Strong Sell', color: 'text-accent-sell', bg: 'bg-accent-sell/20 border-accent-sell/40', icon: TrendingDown },
};

const SENTIMENT_COLORS = {
  very_bullish: 'text-accent-buy',
  bullish: 'text-teal-400',
  neutral: 'text-gray-400',
  bearish: 'text-orange-400',
  very_bearish: 'text-accent-sell',
};

export function AIAdvisor() {
  const { topBuys, topSells } = useRecommendations();
  const selected = useSelectedRecommendation();
  const { selectedSymbol, setSelectedSymbol, applyRecommendation } = useAdvisorActions();
  const setScreenerOpen = useTradingStore((s) => s.setScreenerOpen);

  return (
    <div className="panel flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 border-b border-surface-border flex items-center gap-2">
        <Brain className="w-4 h-4 text-accent-primary" />
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">AI Trade Advisor</h2>
        <button
          onClick={() => setScreenerOpen(true)}
          className="ml-auto flex items-center gap-1 text-[10px] text-gray-400 hover:text-accent-primary transition-colors"
          title="Open Signal Finder"
        >
          <ListFilter className="w-3 h-3" />
          All Signals
        </button>
        <span className="flex items-center gap-1 text-[10px] text-accent-primary">
          {hasApiKeysConfigured() ? (
            <>
              <Radio className="w-3 h-3" />
              Live News
            </>
          ) : (
            <>
              <Zap className="w-3 h-3" />
              Simulated
            </>
          )}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Top picks */}
        <div className="p-2 space-y-2">
          {topBuys.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-accent-buy font-semibold mb-1 px-1">
                Top Buy Signals
              </div>
              {topBuys.map((rec) => (
                <PickCard
                  key={rec.symbol}
                  rec={rec}
                  isSelected={rec.symbol === selectedSymbol}
                  onSelect={() => setSelectedSymbol(rec.symbol)}
                />
              ))}
            </div>
          )}

          {topSells.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-accent-sell font-semibold mb-1 px-1">
                Top Sell Signals
              </div>
              {topSells.map((rec) => (
                <PickCard
                  key={rec.symbol}
                  rec={rec}
                  isSelected={rec.symbol === selectedSymbol}
                  onSelect={() => setSelectedSymbol(rec.symbol)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Detailed analysis for selected symbol */}
        {selected && (
          <div className="border-t border-surface-border p-3 space-y-3">
            <RecommendationDetail rec={selected} />

            {selected.side !== 'hold' && (
              <button
                onClick={() => applyRecommendation(selected)}
                className={`w-full py-2 rounded-lg text-xs font-bold transition-all ${
                  selected.side === 'buy'
                    ? 'btn-buy shadow-md shadow-teal-900/30'
                    : 'btn-sell shadow-md shadow-red-900/30'
                }`}
              >
                Apply {selected.side.toUpperCase()} @ {formatPrice(selected.entryPrice, selected.symbol)}
              </button>
            )}
          </div>
        )}
      </div>

      <AlertSettings />
    </div>
  );
}

function PickCard({
  rec,
  isSelected,
  onSelect,
}: {
  rec: StockRecommendation;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const config = ACTION_CONFIG[rec.action];
  const Icon = config.icon;

  return (
    <button
      onClick={onSelect}
      className={`w-full text-left p-2 rounded-md border transition-colors mb-1 ${
        isSelected
          ? 'border-accent-primary bg-accent-primary/10'
          : 'border-surface-border hover:border-gray-600 hover:bg-surface-overlay/50'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">{rec.symbol}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${config.bg} ${config.color} font-semibold flex items-center gap-0.5`}>
            <Icon className="w-3 h-3" />
            {config.label}
          </span>
        </div>
        <span className="text-[10px] font-mono text-gray-500">{rec.confidence}%</span>
      </div>
      <div className="flex items-center justify-between mt-1 text-[11px] text-gray-400">
        <span>Entry {formatPrice(rec.entryPrice, rec.symbol)}</span>
        <ChevronRight className="w-3 h-3" />
      </div>
    </button>
  );
}

function RecommendationDetail({ rec }: { rec: StockRecommendation }) {
  const config = ACTION_CONFIG[rec.action];

  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <div className="font-bold">{rec.symbol}</div>
          <div className="text-[10px] text-gray-500">{rec.name}</div>
        </div>
        <div className={`px-2 py-1 rounded border text-xs font-bold ${config.bg} ${config.color}`}>
          {config.label}
        </div>
      </div>

      {/* Price levels */}
      <div className="grid grid-cols-2 gap-2">
        <PriceLevel label="Current" value={rec.currentPrice} symbol={rec.symbol} />
        <PriceLevel label="Entry" value={rec.entryPrice} symbol={rec.symbol} highlight />
        <PriceLevel label="Target" value={rec.targetPrice} symbol={rec.symbol} positive />
        <PriceLevel label="Stop Loss" value={rec.stopLoss} symbol={rec.symbol} negative />
      </div>

      {/* Confidence & risk */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[10px]">
          <span className="text-gray-500">Confidence</span>
          <span className="font-mono text-accent-primary">{rec.confidence}%</span>
        </div>
        <div className="h-1.5 bg-surface rounded-full overflow-hidden">
          <div
            className="h-full bg-accent-primary rounded-full transition-all"
            style={{ width: `${rec.confidence}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-gray-500">Risk Level</span>
          <span className={
            rec.riskLevel === 'high' ? 'text-accent-sell' :
            rec.riskLevel === 'medium' ? 'text-yellow-400' : 'text-accent-buy'
          }>
            {rec.riskLevel.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Technical analysis */}
      <div>
        <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">
          <BarChart3 className="w-3 h-3" />
          Technical Analysis
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <Metric label="RSI (14)" value={String(rec.technical.rsi)} signal={rec.technical.rsiSignal} />
          <Metric label="MACD" value={rec.technical.macd.trend} signal={rec.technical.macd.trend} />
          <Metric label="Trend" value={rec.technical.trend} />
          <Metric label="SMA Cross" value={rec.technical.smaCross === 'none' ? 'None' : rec.technical.smaCross} />
          <Metric label="Momentum" value={formatPercent(rec.technical.momentum)} />
          <Metric label="Volume" value={`${(rec.technical.volumeRatio * 100).toFixed(0)}% avg`} />
        </div>
      </div>

      {/* Sentiment analysis */}
      <div>
        <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">
          <Newspaper className="w-3 h-3" />
          Sentiment Analysis
          {rec.sentiment.source === 'live' ? (
            <span className="ml-auto text-accent-buy normal-case tracking-normal">● Live API</span>
          ) : (
            <span className="ml-auto text-gray-600 normal-case tracking-normal">Simulated</span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1 mb-2">
          <SentimentScore label="News" score={rec.sentiment.newsScore} />
          <SentimentScore label="Social" score={rec.sentiment.socialScore} />
          <SentimentScore label="Analyst" score={rec.sentiment.analystScore} />
        </div>
        <div className={`text-xs font-semibold mb-1.5 ${SENTIMENT_COLORS[rec.sentiment.label]}`}>
          Overall: {rec.sentiment.overallScore}/100 ({rec.sentiment.label.replace('_', ' ')})
        </div>
        <div className="space-y-1">
          {rec.sentiment.headlines.map((h, i) => (
            <div key={i} className="text-[10px] p-1.5 rounded bg-surface/80 border border-surface-border/50">
              <div className="flex items-start gap-1">
                <span className={
                  h.sentiment === 'positive' ? 'text-accent-buy' :
                  h.sentiment === 'negative' ? 'text-accent-sell' : 'text-gray-500'
                }>
                  {h.sentiment === 'positive' ? '▲' : h.sentiment === 'negative' ? '▼' : '●'}
                </span>
                <span className="text-gray-300 leading-tight">{h.title}</span>
              </div>
              <div className="text-gray-600 mt-0.5 ml-3">{h.source} · {h.timeAgo}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Reasons */}
      <div>
        <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1.5">Key Insights</div>
        <ul className="space-y-1">
          {rec.reasons.map((reason, i) => (
            <li key={i} className="text-[11px] text-gray-400 flex gap-1.5 leading-tight">
              <span className="text-accent-primary shrink-0">•</span>
              {reason}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function PriceLevel({
  label,
  value,
  symbol,
  highlight,
  positive,
  negative,
}: {
  label: string;
  value: number;
  symbol: string;
  highlight?: boolean;
  positive?: boolean;
  negative?: boolean;
}) {
  const color = positive ? 'text-accent-buy' : negative ? 'text-accent-sell' : highlight ? 'text-accent-primary' : 'text-white';
  return (
    <div className="p-1.5 rounded bg-surface/80 border border-surface-border/50">
      <div className="text-[9px] uppercase text-gray-600">{label}</div>
      <div className={`font-mono text-xs font-semibold ${color}`}>{formatPrice(value, symbol)}</div>
    </div>
  );
}

function Metric({
  label,
  value,
  signal,
}: {
  label: string;
  value: string;
  signal?: string;
}) {
  const color =
    signal === 'oversold' || signal === 'bullish' || signal === 'uptrend' || signal === 'golden'
      ? 'text-accent-buy'
      : signal === 'overbought' || signal === 'bearish' || signal === 'downtrend' || signal === 'death'
      ? 'text-accent-sell'
      : 'text-gray-300';

  return (
    <div className="px-2 py-1 rounded bg-surface/80 border border-surface-border/50">
      <div className="text-[9px] text-gray-600">{label}</div>
      <div className={`text-[11px] font-mono capitalize ${color}`}>{value}</div>
    </div>
  );
}

function SentimentScore({ label, score }: { label: string; score: number }) {
  const color = score > 15 ? 'text-accent-buy' : score < -15 ? 'text-accent-sell' : 'text-gray-400';
  return (
    <div className="text-center p-1 rounded bg-surface/80 border border-surface-border/50">
      <div className="text-[9px] text-gray-600">{label}</div>
      <div className={`text-[11px] font-mono font-semibold ${color}`}>
        {score > 0 ? '+' : ''}{score}
      </div>
    </div>
  );
}
