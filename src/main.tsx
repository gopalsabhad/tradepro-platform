import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { bootstrapMarket } from './store/useTradingStore';
import './index.css';

bootstrapMarket();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
