// Dev tool (PLAY-01): play a game start → finale → arcade exactly as the player sees it (#/game, play mode),
// screenshotting every screen. Uses the QA autopilot (?qa=1) to solve worlds. Point it at a COPY of the data.
// Usage: node scripts/walkthrough.mjs <baseUrl> <outDir>
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const [base = 'http://127.0.0.1:4298', out = 'test-results/walkthrough'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let n = 0;
const shot = async (name, wait = 700) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` });
};
const skipIfShown = async () => {
  const skip = page.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
};

await page.goto(base + '/?qa=1#/game');
await page.waitForURL(/#\/play\//);
const id = page.url().split('#/play/')[1];
await page.request.delete(`${base}/api/v1/projects/${id}/progress/player`);
await page.reload();
await shot('title', 1200);
const project = (await (await page.request.get(`${base}/api/v1/projects/${id}/snapshot?mode=play`)).json()).project;
await page.getByRole('button', { name: /Play Adventure|Continue Adventure/ }).click();
await shot('prologue', 1200);
for (let i = 0; i < 4; i++) {
  const next = page.getByRole('button', { name: /Next/ });
  if (!(await next.isVisible().catch(() => false))) break;
  await next.click();
  await shot('prologue-next', 500);
}
await skipIfShown();
await shot('practice-howto', 1500);
const start = page.getByRole('button', { name: /Start/ });
if (await start.isVisible().catch(() => false)) await start.click();
await shot('practice', 2500);
const worlds = [...project.worlds].sort((a, c) => a.sortOrder - c.sortOrder);
for (const [i, w] of worlds.entries()) {
  const node = page.locator('.map-node', { hasText: w.title }).first();
  await node.waitFor({ timeout: 180_000 });
  await shot(`map-before-${i + 1}`);
  await node.click();
  await page.waitForTimeout(800);
  await shot(`world-${i + 1}-intro`);
  await skipIfShown();
  await shot(`world-${i + 1}-howto`, 800);
  const st = page.getByRole('button', { name: /Start/ });
  if (await st.isVisible().catch(() => false)) await st.click();
  await shot(`world-${i + 1}-play`, 3000);
  const cont = page.getByRole('button', { name: 'Continue' });
  const again = page.getByRole('button', { name: 'Try again' });
  for (let t = 0; t < 4; t++) {
    await cont.or(again).first().waitFor({ timeout: 180_000 });
    if (await cont.isVisible()) break;
    await again.click();
  }
  await shot(`world-${i + 1}-done`);
  await cont.click();
  await page.waitForTimeout(800);
  await shot(`world-${i + 1}-after`);
  await skipIfShown();
}
await shot('map-final', 1000);
await page.locator('.map-node', { hasText: project.finale.title }).last().click();
await page.waitForTimeout(800);
await skipIfShown();
for (let i = 0; i < 80 && !(await page.getByRole('button', { name: 'Replay finale' }).isVisible()); i++) {
  await shot(`finale-${i}`, 600);
  await page.getByRole('button', { name: /Next/ }).click();
}
await shot('finale-end', 1000);
await page.getByRole('button', { name: /Back to map/ }).click();
await shot('map-after-finale', 1000);
const arc = page.getByRole('button', { name: /Arcade/ });
if (await arc.isVisible().catch(() => false)) {
  await arc.click();
  await shot('arcade', 1000);
}
console.log(JSON.stringify({ shots: n, errors }, null, 1));
await b.close();
