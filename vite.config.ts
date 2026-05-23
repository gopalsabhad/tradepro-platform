import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const proxyConfig = {
    '/api/alphavantage': {
      target: 'https://www.alphavantage.co',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/alphavantage/, ''),
    },
    '/api/finnhub': {
      target: 'https://finnhub.io',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/finnhub/, ''),
    },
  };

  return {
    plugins: [react()],
    server: { proxy: proxyConfig },
    preview: { proxy: proxyConfig },
    define: {
      __HAS_AV_KEY__: JSON.stringify(Boolean(env.VITE_ALPHA_VANTAGE_API_KEY)),
      __HAS_FINNHUB_KEY__: JSON.stringify(Boolean(env.VITE_FINNHUB_API_KEY)),
    },
  };
});
