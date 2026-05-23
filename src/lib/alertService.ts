import type { AlertSettings, SignalAction, StockRecommendation } from '../types/trading';
import { formatPrice } from './constants';

const ALERT_STORAGE_KEY = 'tradepro-alerted-keys';
const SETTINGS_STORAGE_KEY = 'tradepro-alert-settings';

const STRONG_ACTIONS: SignalAction[] = ['strong_buy', 'strong_sell'];

function loadAlertedKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(ALERT_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveAlertedKeys(keys: Set<string>): void {
  const arr = [...keys].slice(-100);
  localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(arr));
}

export function loadAlertSettings(): AlertSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {
    pushEnabled: false,
    emailEnabled: false,
    emailAddress: import.meta.env.VITE_ALERT_EMAIL_TO ?? '',
    strongSignalsOnly: true,
  };
}

export function saveAlertSettings(settings: AlertSettings): void {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.requestPermission();
}

function alertKey(rec: StockRecommendation): string {
  return `${rec.symbol}:${rec.action}:${Math.floor(rec.timestamp / 300_000)}`;
}

function shouldAlert(rec: StockRecommendation, settings: AlertSettings): boolean {
  if (settings.strongSignalsOnly && !STRONG_ACTIONS.includes(rec.action)) return false;
  if (rec.side === 'hold') return false;
  return true;
}

export function sendPushNotification(rec: StockRecommendation): void {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const isBuy = rec.side === 'buy';
  const title = `${isBuy ? '🟢' : '🔴'} ${rec.action.replace('_', ' ').toUpperCase()}: ${rec.symbol}`;
  const body = `Entry ${formatPrice(rec.entryPrice, rec.symbol)} · Target ${formatPrice(rec.targetPrice, rec.symbol)} · ${rec.confidence}% confidence`;

  new Notification(title, {
    body,
    icon: '/favicon.svg',
    tag: alertKey(rec),
    requireInteraction: rec.action.startsWith('strong'),
  });
}

export async function sendEmailAlert(rec: StockRecommendation, toEmail: string): Promise<boolean> {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  if (!serviceId || !templateId || !publicKey || !toEmail) return false;

  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: toEmail,
          symbol: rec.symbol,
          action: rec.action.replace('_', ' ').toUpperCase(),
          side: rec.side.toUpperCase(),
          entry_price: formatPrice(rec.entryPrice, rec.symbol),
          target_price: formatPrice(rec.targetPrice, rec.symbol),
          stop_loss: formatPrice(rec.stopLoss, rec.symbol),
          confidence: `${rec.confidence}%`,
          sentiment: rec.sentiment.label,
          message: rec.reasons.slice(0, 3).join(' · '),
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn('[Alerts] Email send failed:', err);
    return false;
  }
}

export function isEmailConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_EMAILJS_SERVICE_ID &&
    import.meta.env.VITE_EMAILJS_TEMPLATE_ID &&
    import.meta.env.VITE_EMAILJS_PUBLIC_KEY
  );
}

let alertedKeys = loadAlertedKeys();

export function processSignalAlerts(
  recommendations: StockRecommendation[],
  settings: AlertSettings,
  onAlert?: (rec: StockRecommendation, channel: 'push' | 'email') => void
): StockRecommendation[] {
  const newAlerts: StockRecommendation[] = [];

  for (const rec of recommendations) {
    if (!shouldAlert(rec, settings)) continue;

    const key = alertKey(rec);
    if (alertedKeys.has(key)) continue;

    alertedKeys.add(key);
    newAlerts.push(rec);

    if (settings.pushEnabled) {
      sendPushNotification(rec);
      onAlert?.(rec, 'push');
    }

    if (settings.emailEnabled && settings.emailAddress) {
      sendEmailAlert(rec, settings.emailAddress).then((ok) => {
        if (ok) onAlert?.(rec, 'email');
      });
    }
  }

  if (newAlerts.length > 0) saveAlertedKeys(alertedKeys);

  return newAlerts;
}

export function clearAlertHistory(): void {
  alertedKeys = new Set();
  localStorage.removeItem(ALERT_STORAGE_KEY);
}

export function getAlertedCount(): number {
  return alertedKeys.size;
}
