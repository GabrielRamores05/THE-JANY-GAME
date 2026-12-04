// Dev tool: screenshot every world of a project in preview mode. Usage: node scripts/world-shots.mjs <projectId> <outDir>  [width height]
import { chromium } from '@playwright/test';
const [id, out, vw = '1366', vh = '768'] = process.argv.slice(2); // optional viewport for projector checks
const base = 'http://127.0.0.1:4222';
const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: Number(vw), height: Number(vh) } });
const api = (p) => `${base}/api/v1/projects/${id}${p}`;
const project = (await (await page.request.get(api('/snapshot?mode=preview'))).json()).project;
const worlds = [...project.worlds].sort((a, c) => a.sortOrder - c.sortOrder);
await page.request.delete(api('/progress/preview'));
await page.request.patch(api('/progress/preview'), { data: { prologueDone: true } });
for (const w of worlds) await page.request.post(api('/progress/preview/complete'), { data: { worldId: w.id } });
for (const [i, w] of worlds.entries()) {
  await page.goto(`${base}/#/preview/${id}`);
  await page.reload();
  await page.getByRole('button', { name: /Continue Adventure/ }).click();
  await page.locator('.map-node', { hasText: w.title }).first().click();
  const skip = page.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) {
    if (i === 0) await page.screenshot({ path: `${out}/w-intro.png` });
    await skip.click();
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/w${i + 1}.png` });
}
await page.goto(`${base}/#/preview/${id}`);
await page.reload();
await page.getByRole('button', { name: /Continue Adventure/ }).click();
await page.screenshot({ path: `${out}/w-map.png` });
await page.locator('.map-node').last().click();
const skip = page.getByRole('button', { name: 'Skip' });
if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/f1-reunion.png` });
await page.getByRole('button', { name: /Next/ }).click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/f2-keys.png` });
await b.close();
