// Screen-size check: screenshots the player title in preview at common desktop/laptop resolutions.
// Usage: node scripts/screen-sizes.mjs <outDir> [projectId]   (app running at 127.0.0.1:4222)
import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ channel: 'chrome' });
const list = await (await fetch('http://127.0.0.1:4222/api/v1/projects')).json();
const id = process.argv[3] ?? list.find((p) => p.counts.worlds === 2)?.id ?? list[0].id; // default: synthetic demo
for (const [w, h, dpr] of [[1366, 768, 1], [1280, 800, 1], [1536, 864, 1.25], [1920, 1080, 1], [2560, 1600, 1.5], [1024, 768, 1]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await pg.goto(`http://127.0.0.1:4222/#/preview/${id}`);
  await pg.waitForTimeout(1200);
  const m = await pg.evaluate(() => { const s = document.querySelector('.stage, .player-stage, .player-root > div'); const r = s?.getBoundingClientRect(); return { stage: r ? [Math.round(r.width), Math.round(r.height)] : null, scrollX: document.documentElement.scrollWidth > innerWidth, scrollY: document.documentElement.scrollHeight > innerHeight }; });
  console.log(`${w}x${h}@${dpr}`, JSON.stringify(m));
  await pg.screenshot({ path: `${out}/size-${w}x${h}.png` });
  await pg.close();
}
await b.close();
