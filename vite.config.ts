import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { DEV_API_PORT, DEV_WEB_PORT, LOOPBACK_HOST } from './shared/ports.ts';

// Frontend root is /frontend; production build is served by the backend from /dist
// on the single fixed origin http://127.0.0.1:4222 (DEV-012 amended).
export default defineConfig({
  root: 'frontend',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: {
    host: LOOPBACK_HOST,
    port: DEV_WEB_PORT,
    strictPort: true,
    proxy: { '/api': `http://${LOOPBACK_HOST}:${DEV_API_PORT}` },
  },
});
