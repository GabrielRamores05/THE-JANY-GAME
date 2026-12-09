import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import { DEV_API_PORT, DEV_WEB_PORT, LOOPBACK_HOST } from './shared/ports.ts';
import { BRAND, brandFavicon } from './shared/brand.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** Fills %BRAND_*% placeholders in index.html from shared/brand.json (BRD-01). */
const brandHtml = {
  name: 'giftquest-brand-html',
  transformIndexHtml: (html: string) =>
    html.replaceAll('%BRAND_NAME%', esc(BRAND.productName)).replaceAll('%BRAND_DESCRIPTION%', esc(BRAND.description)).replaceAll('%BRAND_FAVICON%', esc(brandFavicon())),
};

// Static demo hosting (Vercel): the real game content is injected at build time, never committed.
// It comes from the gitignored private seed (a `vercel` CLI deploy uploads it) or an env var
// (a GitHub-connected Vercel project, set in the dashboard).
const demoSeed = 'private/jany/jany.project.json';
const demoProjectJson = process.env.VITE_DEMO_PROJECT_JSON ?? (fs.existsSync(demoSeed) ? fs.readFileSync(demoSeed, 'utf8') : '');

// Frontend root is /frontend; production build is served by the backend from /dist
// on the single fixed origin http://127.0.0.1:4222 (DEV-012 amended).
export default defineConfig({
  root: 'frontend',
  plugins: [react(), brandHtml],
  define: { __DEMO_PROJECT_JSON__: JSON.stringify(demoProjectJson) },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  server: {
    host: LOOPBACK_HOST,
    port: DEV_WEB_PORT,
    strictPort: true,
    proxy: { '/api': `http://${LOOPBACK_HOST}:${DEV_API_PORT}` },
  },
});
