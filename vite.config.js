import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_PROXY_TARGET || 'http://localhost:5000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // In development the API and uploads are proxied, so cookies are same-site and no CORS is needed.
      proxy: { '/api': { target, changeOrigin: true }, '/uploads': { target, changeOrigin: true } },
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/recharts|d3-|victory-vendor/.test(id)) return 'charts';
            if (/react-dom|react-router|[\\/]react[\\/]|scheduler/.test(id)) return 'react';
            return undefined;
          },
        },
      },
    },
    test: { environment: 'node' },
  };
});
