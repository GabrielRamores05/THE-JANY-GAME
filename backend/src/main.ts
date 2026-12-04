/**
 * Start the GIFTQUEST local server, bound to the loopback interface only.
 *   node backend/src/main.ts          → production: API + built frontend on http://127.0.0.1:4222
 *   node backend/src/main.ts --dev    → API only on 127.0.0.1:4223 (Vite serves the UI on :5173)
 */
import { BRAND } from '../../shared/brand.ts';
import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app.ts';
import { APP_PORT, DEV_API_PORT, LOOPBACK_HOST } from '../../shared/ports.ts';
import { REPO_ROOT } from './config.ts';

const dev = process.argv.includes('--dev');
const port = Number(process.env.GIFTQUEST_PORT ?? (dev ? DEV_API_PORT : APP_PORT));

if (!dev && !fs.existsSync(path.join(REPO_ROOT, 'dist', 'index.html'))) {
  console.error(`[${BRAND.shortName}] The app has not been built yet. Run "npm run build" first (the launcher does this automatically).`);
  process.exit(2);
}

const { app, ctx } = await buildApp({ serveFrontend: !dev, logger: false });

try {
  await app.listen({ host: LOOPBACK_HOST, port });
} catch (e: any) {
  if (e?.code === 'EADDRINUSE') {
    console.error(`[${BRAND.shortName}] Port ${port} is already in use. ${BRAND.productName} may already be running — open http://${LOOPBACK_HOST}:${port}`);
    console.error(`[${BRAND.shortName}] Otherwise close the other program using this port, then start again.`);
    process.exit(3);
  }
  throw e;
}
console.log(`[${BRAND.shortName}] Ready on http://${LOOPBACK_HOST}:${port}  (data: ${ctx.paths.dataDir})`);

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    console.log(`[${BRAND.shortName}] Shutting down…`);
    await app.close();
    process.exit(0);
  });
}
