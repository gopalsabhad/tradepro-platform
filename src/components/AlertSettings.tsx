import { Bell, BellOff, Mail, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  clearAlertHistory,
  getAlertedCount,
  isEmailConfigured,
  requestNotificationPermission,
} from '../lib/alertService';
import { hasApiKeysConfigured } from '../lib/newsService';
import { useShallow } from 'zustand/react/shallow';
import { useTradingStore } from '../store/useTradingStore';

export function AlertSettings() {
  const { alertSettings, setAlertSettings } = useTradingStore(
    useShallow((s) => ({
      alertSettings: s.alertSettings,
      setAlertSettings: s.setAlertSettings,
    }))
  );

  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );
  const [alertCount, setAlertCount] = useState(getAlertedCount());

  const hasNewsApi = hasApiKeysConfigured();
  const hasEmail = isEmailConfigured();

  const enablePush = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      setAlertSettings({ ...alertSettings, pushEnabled: true });
    }
  };

  return (
    <div className="border-t border-surface-border p-2 space-y-2">
      <div className="flex items-center gap-1.5 px-1">
        <Bell className="w-3 h-3 text-accent-primary" />
        <span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Alerts</span>
        {!hasNewsApi && (
          <span className="ml-auto text-[9px] text-yellow-500/80">Add API key for live news</span>
        )}
        {hasNewsApi && (
          <span className="ml-auto text-[9px] text-accent-buy">Live news active</span>
        )}
      </div>

      {/* Push notifications */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-surface/80 border border-surface-border/50">
        <div className="flex items-center gap-2">
          {alertSettings.pushEnabled ? (
            <Bell className="w-3.5 h-3.5 text-accent-primary" />
          ) : (
            <BellOff className="w-3.5 h-3.5 text-gray-500" />
          )}
          <div>
            <div className="text-[11px] font-medium">Push Alerts</div>
            <div className="text-[9px] text-gray-600">
              {permission === 'denied' ? 'Blocked in browser settings' :
               permission === 'granted' ? 'Strong buy/sell signals' : 'Click to enable'}
            </div>
          </div>
        </div>
        <Toggle
          checked={alertSettings.pushEnabled && permission === 'granted'}
          onChange={async (on) => {
            if (on) await enablePush();
            else setAlertSettings({ ...alertSettings, pushEnabled: false });
          }}
          disabled={permission === 'denied'}
        />
      </div>

      {/* Email alerts */}
      <div className="px-2 py-1.5 rounded bg-surface/80 border border-surface-border/50 space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-gray-400" />
            <div>
              <div className="text-[11px] font-medium">Email Alerts</div>
              <div className="text-[9px] text-gray-600">
                {hasEmail ? 'Via EmailJS' : 'Configure EmailJS in .env'}
              </div>
            </div>
          </div>
          <Toggle
            checked={alertSettings.emailEnabled}
            onChange={(on) => setAlertSettings({ ...alertSettings, emailEnabled: on })}
            disabled={!hasEmail}
          />
        </div>
        {alertSettings.emailEnabled && (
          <input
            type="email"
            value={alertSettings.emailAddress}
            onChange={(e) => setAlertSettings({ ...alertSettings, emailAddress: e.target.value })}
            placeholder="your@email.com"
            className="input-field text-[11px] py-1"
          />
        )}
      </div>

      {/* Strong signals only */}
      <div className="flex items-center justify-between px-2 py-1">
        <span className="text-[10px] text-gray-500">Strong signals only</span>
        <Toggle
          checked={alertSettings.strongSignalsOnly}
          onChange={(on) => setAlertSettings({ ...alertSettings, strongSignalsOnly: on })}
        />
      </div>

      {alertCount > 0 && (
        <button
          onClick={() => {
            clearAlertHistory();
            setAlertCount(0);
          }}
          className="flex items-center gap-1 text-[10px] text-gray-500 hover:text-gray-300 px-2 transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Clear alert history ({alertCount})
        </button>
      )}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={() => !disabled && onChange(!checked)}
      className={`relative w-8 h-4 rounded-full transition-colors ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${checked ? 'bg-accent-primary' : 'bg-surface-border'}`}
    >
      <span
        className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}
