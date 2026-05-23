import { useEffect, useRef } from 'react';
import { processSignalAlerts } from '../lib/alertService';
import { useRecommendations, useTradingStore } from '../store/useTradingStore';

export function useAlertMonitor(): void {
  const { all } = useRecommendations();
  const alertSettings = useTradingStore((s) => s.alertSettings);
  const showToast = useTradingStore((s) => s.showToast);
  const prevCountRef = useRef(0);

  useEffect(() => {
    if (!alertSettings.pushEnabled && !alertSettings.emailEnabled) return;

    const newAlerts = processSignalAlerts(all, alertSettings, (rec, channel) => {
      const label = rec.action.replace('_', ' ').toUpperCase();
      showToast(
        `${channel === 'push' ? '🔔' : '📧'} ${label} alert: ${rec.symbol} @ ${rec.entryPrice.toFixed(2)}`,
        'success'
      );
    });

    prevCountRef.current = newAlerts.length;
  }, [all, alertSettings, showToast]);
}
