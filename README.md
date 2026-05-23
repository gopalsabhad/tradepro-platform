# TradePro — Professional Trading Platform

A fully functional demo trading web app with a modern platform layout inspired by TradingView, Webull, and professional broker terminals.

## Features

- **Live market simulation** — Real-time price updates, candlestick charts, order book depth, and recent trades
- **Order types** — Market, Limit, Stop, and Stop-Limit orders
- **AI Trade Advisor** — Buy/sell signals with technical + sentiment analysis
- **Live news sentiment** — Alpha Vantage & Finnhub API integration (optional)
- **Push & email alerts** — Notifications on strong buy/sell signals
- **Portfolio management** — Positions with unrealized P&L, margin tracking, one-click close
- **Watchlist** — 12+ instruments (stocks, crypto, ETFs)

## Quick Start

```bash
npm install
cp .env.example .env   # then add your API keys
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Live market prices (recommended)

Without an API key, prices are **simulated**. To show **real-time quotes** (e.g. AAPL ~$311):

1. Register free at [finnhub.io/register](https://finnhub.io/register)
2. Add to `.env`:
   ```
   VITE_FINNHUB_API_KEY=your_key_here
   ```
3. Restart: `npm run dev`

The header will show **"Live Market"** when connected. Prices refresh every 5–10 seconds.

**Finnhub free tier:** 60 API calls/minute — sufficient for this app.

**Alpha Vantage** can be used as a fallback for quotes if Finnhub fails:
```
VITE_ALPHA_VANTAGE_API_KEY=your_key_here
```

## API Keys (optional — for live news sentiment)

### Alpha Vantage (recommended)
1. Get a free key at [alphavantage.co/support/#api-key](https://www.alphavantage.co/support/#api-key)
2. Add to `.env`: `VITE_ALPHA_VANTAGE_API_KEY=your_key`

Provides real news headlines with AI sentiment scores per ticker.

### Finnhub (fallback)
1. Get a free key at [finnhub.io/register](https://finnhub.io/register)
2. Add to `.env`: `VITE_FINNHUB_API_KEY=your_key`

Used when Alpha Vantage is unavailable or rate-limited.

Without API keys, sentiment analysis uses simulated data (still functional for demo).

## Push & Email Alerts

### Browser push notifications
1. Open the **AI Trade Advisor** panel (bottom-right)
2. Toggle **Push Alerts** on
3. Allow notifications when prompted
4. You'll be alerted on **Strong Buy** / **Strong Sell** signals (configurable)

### Email alerts (EmailJS — free tier)
1. Create an account at [emailjs.com](https://www.emailjs.com/)
2. Create a service + email template with these variables:
   - `{{symbol}}`, `{{action}}`, `{{side}}`, `{{entry_price}}`, `{{target_price}}`, `{{stop_loss}}`, `{{confidence}}`, `{{sentiment}}`, `{{message}}`, `{{to_email}}`
3. Add to `.env`:
   ```
   VITE_EMAILJS_SERVICE_ID=...
   VITE_EMAILJS_TEMPLATE_ID=...
   VITE_EMAILJS_PUBLIC_KEY=...
   VITE_ALERT_EMAIL_TO=your@email.com
   ```
4. Toggle **Email Alerts** in the AI Advisor panel

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS + Zustand
- Lightweight Charts (TradingView)
- Alpha Vantage / Finnhub news APIs
- Web Notifications API + EmailJS

## Demo Account

Starts with **$100,000** paper money. All trades are simulated locally.

## Build

```bash
npm run build
npm run preview
```

## Disclaimer

This is a demo/educational platform. AI signals and sentiment analysis are not financial advice. Never trade real money based solely on this app.
