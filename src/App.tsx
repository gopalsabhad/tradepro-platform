import { Header } from './components/Header';
import { Watchlist } from './components/Watchlist';
import { PriceChart } from './components/PriceChart';
import { OrderBook } from './components/OrderBook';
import { RecentTrades } from './components/RecentTrades';
import { OrderPanel } from './components/OrderPanel';
import { AIAdvisor } from './components/AIAdvisor';
import { BottomPanel } from './components/BottomPanel';
import { Toast } from './components/Toast';
import { SymbolSearch } from './components/SymbolSearch';
import { StockScreener } from './components/StockScreener';
import { useNewsLoader } from './hooks/useNewsLoader';
import { useAlertMonitor } from './hooks/useAlertMonitor';
import { useLiveMarketLoader } from './hooks/useLiveMarketLoader';

export default function App() {
  useLiveMarketLoader();
  useNewsLoader();
  useAlertMonitor();
  return (
    <div className="h-full flex flex-col bg-surface">
      <Header />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_1fr_260px_300px] grid-rows-[1fr_200px] gap-2 p-2 min-h-0 overflow-hidden">
        <div className="hidden lg:block row-span-2 min-h-0">
          <Watchlist />
        </div>

        <div className="min-h-[300px] lg:min-h-0">
          <PriceChart />
        </div>

        <div className="hidden lg:grid grid-rows-2 gap-2 min-h-0">
          <OrderBook />
          <RecentTrades />
        </div>

        <div className="row-span-2 min-h-0 hidden lg:grid grid-rows-[minmax(0,1fr)_minmax(0,1.15fr)] gap-2">
          <OrderPanel />
          <AIAdvisor />
        </div>

        <div className="lg:col-span-2 min-h-0">
          <BottomPanel />
        </div>
      </div>

      <div className="lg:hidden p-2 border-t border-surface-border max-h-[50vh] overflow-auto space-y-2">
        <OrderPanel />
        <AIAdvisor />
      </div>

      <Toast />
      <SymbolSearch />
      <StockScreener />
    </div>
  );
}
