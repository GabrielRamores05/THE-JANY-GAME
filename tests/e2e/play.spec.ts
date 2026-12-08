import { expect, test, type Page } from '@playwright/test';

const DEMO = "Rosa's Garden of Wonders";

async function projectId(page: Page, title: string) {
  const list = await (await page.request.get('/api/v1/projects')).json();
  const p = list.find((x: { title: string }) => x.title === title);
  expect(p, `project ${title} present`).toBeTruthy();
  return p.id as string;
}

/** Plays a whole project start → finale using the QA autopilot through the real mechanics. */
export async function playThrough(page: Page, id: string) {
  const project = (await (await page.request.get(`/api/v1/projects/${id}/snapshot?mode=play`)).json()).project;
  const worlds = [...project.worlds].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
  // acceptance #15: gameplay never contacts anything outside the loopback origin
  const external: string[] = [];
  const attempts: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['data:', 'blob:'].includes(u.protocol) && u.hostname !== '127.0.0.1') external.push(r.url());
  });
  await page.goto(`/?qa=1#/play/${id}`);
  await page.getByRole('button', { name: /Play Adventure|Continue Adventure/ }).click();
  // prologue dialogue → skip, then practice world solved by autopilot
  if (project.settings.prologue.enabled) {
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('.hud .objective')).toContainText('Practice');
  }
  for (const w of worlds) {
    const node = page.locator('.map-node', { hasText: w.title }).first();
    await expect(node).not.toHaveClass(/locked/);
    await node.click();
    const skip = page.getByRole('button', { name: 'Skip' });
    if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
    await expect(page.locator('.hud .objective')).toContainText(w.title);
    // FIX-04: a stage can be lost (clock / hearts). Then "Try again" starts a new arrangement.
    const cont = page.getByRole('button', { name: 'Continue' });
    const again = page.getByRole('button', { name: 'Try again' });
    for (let tries = 1; ; tries++) {
      await expect(cont.or(again)).toBeVisible({ timeout: 120_000 });
      if (await cont.isVisible()) break;
      expect(tries, `${w.title}: autopilot failed 4 attempts in a row`).toBeLessThan(4);
      attempts.push(`${w.title}: retry ${tries}`);
      await again.click();
    }
    await cont.click();
    if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
    await expect(page.locator('.map-node', { hasText: w.title }).first()).toHaveClass(/done/);
  }
  const castle = page.locator('.map-node', { hasText: project.finale.title }).last();
  await expect(castle).not.toHaveClass(/locked/);
  await castle.click();
  const skip = page.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible({ timeout: 1500 }).catch(() => false)) await skip.click();
  let sawBirthday = false;
  for (let i = 0; i < 80 && !(await page.getByRole('button', { name: 'Replay finale' }).isVisible()); i++) {
    if (await page.locator('.big-msg', { hasText: project.finale.birthdayMessage }).isVisible()) sawBirthday = true;
    await page.getByRole('button', { name: /Next/ }).click();
  }
  expect(sawBirthday, 'birthday message shown').toBe(true);
  await expect(page.getByRole('button', { name: 'Replay finale' })).toBeVisible();
  expect(external, 'no external network requests').toEqual([]);
  if (attempts.length) console.log('autopilot retries: ' + attempts.join('; '));
  return project;
}

test('dashboard lists the demo project and the creator opens', async ({ page }) => {
  await page.goto('/#/editor');
  await expect(page.getByText('Create New Game').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: new RegExp(DEMO) })).toBeVisible();
  const id = await projectId(page, DEMO);
  await page.goto(`/#/project/${id}/characters`);
  await expect(page.locator('.roster-item')).toHaveCount(5);
});

test('QA-004/005: demo plays start to finale; progress persists after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const id = await projectId(page, DEMO);
  await page.request.delete(`/api/v1/projects/${id}/progress/player`);
  const project = await playThrough(page, id);
  const prog = await (await page.request.get(`/api/v1/projects/${id}/progress/player`)).json();
  expect(prog.completedWorldIds.sort()).toEqual(project.worlds.map((w: any) => w.id).sort());
  // reload: progress still there, title offers Continue
  await page.goto(`/#/play/${id}`);
  await expect(page.getByRole('button', { name: 'Continue Adventure' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('FR-019: unapproved greeting hidden in play, shown in preview', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const play = (await (await page.request.get(`/api/v1/projects/${id}/snapshot?mode=play`)).json()).project;
  const prev = (await (await page.request.get(`/api/v1/projects/${id}/snapshot?mode=preview`)).json()).project;
  expect(prev.greetings.length).toBeGreaterThan(play.greetings.length);
});

test('CNT-06: sample greetings are labelled in the Creator, preview-only', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const play = (await (await page.request.get(`/api/v1/projects/${id}/snapshot?mode=play`)).json()).project;
  expect(play.greetings.some((g: { isSample: boolean }) => g.isSample)).toBe(false);
  await page.goto(`/#/project/${id}/finale`);
  await expect(page.getByText('SAMPLE GREETING').first()).toBeVisible();
  const boxes = page.getByRole('checkbox', { name: /Sample text/ });
  const checked = await boxes.evaluateAll((els) => els.filter((e) => (e as HTMLInputElement).checked).length);
  expect(checked).toBe(1); // demo has exactly one sample greeting (g3)
});

test('Full-screen mode toggles from the player', async ({ page }) => {
  const id = await projectId(page, DEMO);
  await page.setViewportSize({ width: 1366, height: 650 }); // a windowed laptop browser: letterbox at the sides
  await page.goto(`/#/preview/${id}`);
  const btn = page.locator('.fs-btn');
  await expect(btn).toBeVisible();
  // the corner button sits OUTSIDE the game picture
  const b = (await btn.boundingBox())!;
  const st = (await page.locator('.stage').boundingBox())!;
  expect(b.x >= st.x + st.width || b.x + b.width <= st.x || b.y >= st.y + st.height).toBe(true);
  await btn.click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect(btn).toHaveCount(0); // never drawn over the picture in full screen
  await page.keyboard.press('f');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await expect(btn).toBeVisible();
  // exact 16:9 window: no room → no button (F, title menu and Settings still work)
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(btn).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Full Screen' })).toBeVisible();
});

test('DEV-018: game keeps 16:9 without distortion across window sizes and full-screen switches mid-world', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const O = { headers: { origin: 'http://127.0.0.1:4299' } };
  await page.request.delete(`/api/v1/projects/${id}/progress/preview`, O);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/#/preview/${id}`);
  await page.getByRole('button', { name: /Play Adventure|Continue Adventure/ }).click();
  const skip = page.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible({ timeout: 2000 }).catch(() => false)) await skip.click();
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible();
  const check = async (label: string) => {
    await page.waitForTimeout(400); // Phaser re-fits on resize
    const r = await canvas.boundingBox();
    const vp = page.viewportSize()!;
    expect(r, label).toBeTruthy();
    expect(Math.abs(r!.width / r!.height - 16 / 9), `${label}: aspect`).toBeLessThan(0.02);
    expect(r!.x, `${label}: left`).toBeGreaterThanOrEqual(-1);
    expect(r!.y, `${label}: top`).toBeGreaterThanOrEqual(-1);
    expect(r!.x + r!.width, `${label}: right`).toBeLessThanOrEqual(vp.width + 1);
    expect(r!.y + r!.height, `${label}: bottom`).toBeLessThanOrEqual(vp.height + 1);
  };
  for (const [w, h] of [[1366, 768], [1280, 800], [1920, 1080], [1024, 768], [1280, 720]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await check(`${w}x${h}`);
  }
  await page.keyboard.press('f');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await check('fullscreen');
  await page.keyboard.press('f');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await check('windowed again');
  await expect(page.locator('.hud .objective')).toBeVisible(); // still playing, nothing reset
  expect(errors).toEqual([]);
});

test('DEV-018: text size setting persists; sound test runs', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/#/preview/${id}`);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Text size').selectOption('xlarge');
  await expect(page.locator('.player-root')).toHaveClass(/ts-xlarge/);
  await page.getByRole('button', { name: /Sound test/ }).click();
  await page.reload();
  await expect(page.locator('.player-root')).toHaveClass(/ts-xlarge/);
  const fs = await page.locator('.p-btn').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Text size').selectOption('normal');
  await expect(page.locator('.player-root')).toHaveClass(/ts-normal/);
  const fsNormal = await page.locator('.p-btn').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(fs).toBeGreaterThan(fsNormal * 1.2);
  expect(errors).toEqual([]);
});

test('TST-01: preview test tools — direct world, finale preview, give keys, reset; play mode has no tools', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const snap = (await (await page.request.get(`/api/v1/projects/${id}/snapshot?mode=preview`)).json()).project;
  const worlds = [...snap.worlds].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // deep link straight into the LAST world (no earlier world completed)
  await page.request.delete(`/api/v1/projects/${id}/progress/preview`, { headers: { origin: 'http://127.0.0.1:4299' } });
  await page.goto(`/#/preview/${id}/world/${worlds[worlds.length - 1].id}`);
  await expect(page.locator('.hud .objective')).toContainText(worlds[worlds.length - 1].title);
  // tools: jump to world 1, then finale preview without completing anything
  await page.getByRole('button', { name: /Test tools/ }).click();
  await page.getByRole('button', { name: new RegExp(`1\. ${worlds[0].title}`) }).click();
  await expect(page.locator('.hud .objective')).toContainText(worlds[0].title);
  await page.getByRole('button', { name: /Test tools/ }).click();
  await page.getByRole('button', { name: /Test the finale/ }).click();
  let sawSample = false;
  for (let i = 0; i < 40 && !sawSample; i++) {
    sawSample = await page.getByText('SAMPLE GREETING').first().isVisible().catch(() => false);
    if (sawSample) break;
    const skipBtn = page.getByRole('button', { name: 'Skip' });
    if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click();
    else await page.getByRole('button', { name: /Next/ }).click({ timeout: 3000 }).catch(() => {});
  }
  expect(sawSample).toBe(true); // dummy greetings visible in preview, labelled
  // give all keys → reset; content untouched
  const before = (await (await page.request.get(`/api/v1/projects/${id}`)).json()).revision;
  await page.getByRole('button', { name: /Test tools/ }).click();
  await page.getByRole('button', { name: /Give all keys/ }).click();
  await expect(page.locator('.tt-msg')).toContainText('All worlds marked complete');
  const full = (await (await page.request.get(`/api/v1/projects/${id}/progress/preview`)).json());
  expect(full.completedWorldIds).toHaveLength(worlds.length);
  await page.getByRole('button', { name: /Reset test progress/ }).click();
  await expect(page.locator('.tt-msg')).toContainText('Test progress reset');
  const empty = (await (await page.request.get(`/api/v1/projects/${id}/progress/preview`)).json());
  expect(empty.completedWorldIds).toHaveLength(0);
  expect((await (await page.request.get(`/api/v1/projects/${id}`)).json()).revision).toBe(before);
  // creator shortcuts
  await page.goto(`/#/project/${id}/finale`);
  await expect(page.getByRole('link', { name: /Test the finale/ })).toHaveAttribute('href', `#/preview/${id}/finale`);
  await page.goto(`/#/project/${id}/worlds`);
  await expect(page.getByRole('link', { name: /Test this world/ })).toBeVisible();
  // the real player has no test tools
  await page.goto(`/#/play/${id}`);
  await expect(page.getByRole('button', { name: /Play Adventure|Continue Adventure/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Test tools/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const view of [undefined, 'first-person-blocks', 'third-person-blocks'] as const) {
  test(`FIX-01/02/04: timed collect in ${view ?? 'overhead'} view — failure and retry`, async ({ page }) => {
    const id = await projectId(page, DEMO);
    const proj = (await (await page.request.get(`/api/v1/projects/${id}`)).json());
    const w = proj.worlds.find((x: any) => x.challenge.config.mechanic === 'collect');
    expect(w).toBeTruthy();
    const pool = Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, label: `Thing ${i}`, icon: '⭐', assetId: null }));
    const zones = pool.map((t) => ({ id: `${t.id}-spot`, label: `${t.label} spot`, icon: '🗄️', assetId: null }));
    const timed = { ...w, theme: { ...w.theme, view }, challenge: { ...w.challenge, risk: { timeLimitSec: 6, lives: null }, config: { ...w.challenge.config, items: pool, dropZones: zones, wanderers: null, itemsPerRound: 2, solidSpots: true } } };
    const put = await page.request.put(`/api/v1/projects/${id}/worlds/${w.id}`, { data: timed, headers: { origin: 'http://127.0.0.1:4299', 'x-expected-revision': String(proj.revision) } });
    expect(put.ok()).toBe(true);
    expect((await put.json()).worlds.find((x: any) => x.id === w.id).challenge.risk).toEqual({ timeLimitSec: 6, lives: null });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/#/preview/${id}/world/${w.id}`); // no autopilot: the player stands still
    const clock = page.locator('.hud .clock');
    await expect(clock).toContainText('0:0');
    await expect(page.locator('.hud .count')).toHaveText('0/2');
    if (view) {
      await expect(page.locator('.objective small')).toContainText('turn');
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(150);
      await page.keyboard.up('ArrowRight');
    }
    // pausing stops the clock
    await page.keyboard.press('Escape');
    const frozen = await clock.textContent();
    await page.waitForTimeout(2000);
    expect(await clock.textContent()).toBe(frozen);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByRole('alertdialog')).toContainText("Time's up", { timeout: 12_000 });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(clock).toContainText('try 2');
    await expect(page.locator('.hud .count')).toHaveText('0/2');
    // restore the demo world for later tests
    const cur = (await (await page.request.get(`/api/v1/projects/${id}`)).json());
    await page.request.put(`/api/v1/projects/${id}/worlds/${w.id}`, { data: w, headers: { origin: 'http://127.0.0.1:4299', 'x-expected-revision': String(cur.revision) } });
    expect(errors).toEqual([]);
  });
}

test('FIX-03/04: rescue with a river — hearts are lost when a character falls in; out of hearts = try again', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const proj = (await (await page.request.get(`/api/v1/projects/${id}`)).json());
  // the synthetic demo has no rescue world: turn its first world into one temporarily (restored below)
  const w = [...proj.worlds].sort((x: any, y: any) => x.sortOrder - y.sortOrder)[0];
  const cast = proj.characters.filter((c: any) => c.id !== proj.settings.heroCharacterId).slice(0, 3).map((c: any) => c.id);
  const risky = { ...w, challenge: { ...w.challenge, risk: { timeLimitSec: null, lives: 1 }, config: { mechanic: 'rescue', characterIds: cast, wanderers: null, hazard: { kind: 'river', drift: 3 } } } };
  const put = await page.request.put(`/api/v1/projects/${id}/worlds/${w.id}`, { data: risky, headers: { origin: 'http://127.0.0.1:4299', 'x-expected-revision': String(proj.revision) } });
  expect(put.ok()).toBe(true);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/#/preview/${id}/world/${w.id}`);
  await expect(page.locator('.hud .hearts')).toHaveAttribute('aria-label', '1 of 1 hearts left');
  await expect(page.getByRole('alertdialog')).toContainText('Out of hearts', { timeout: 40_000 });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.hud .hearts')).toHaveAttribute('aria-label', '1 of 1 hearts left');
  const cur = (await (await page.request.get(`/api/v1/projects/${id}`)).json());
  await page.request.put(`/api/v1/projects/${id}/worlds/${w.id}`, { data: w, headers: { origin: 'http://127.0.0.1:4299', 'x-expected-revision': String(cur.revision) } });
  expect(errors).toEqual([]);
});

test('DEV-014: character portrait replaced through the creator without code changes', async ({ page }) => {
  const id = await projectId(page, DEMO);
  await page.goto(`/#/project/${id}/characters`);
  await page.locator('.roster-item').nth(1).click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
  const slot = page.locator('.slot', { hasText: 'Cartoon portrait' });
  await slot.locator('input[type=file]').setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: png });
  await expect(slot.getByRole('button', { name: 'Remove' })).toBeVisible();
  await expect(slot.locator('.preview img')).toHaveAttribute('src', /\/assets\/.+\/file$/);
  await page.reload();
  await page.locator('.roster-item').nth(1).click();
  await expect(page.locator('.slot', { hasText: 'Cartoon portrait' }).locator('.preview img')).toHaveAttribute('src', /\/assets\/.+\/file$/);
});

// Local-only: runs when the private seed was imported (E2E_SEED_JANY=1). Names are never hard-coded here.
test('Main project: all 7 worlds playable start → finale (private seed)', async ({ page }) => {
  test.skip(process.env.E2E_SEED_JANY !== '1', 'private seed not loaded');
  const list = await (await page.request.get('/api/v1/projects')).json();
  const p = list.find((x: { counts: { worlds: number } }) => x.counts.worlds === 7);
  expect(p).toBeTruthy();
  expect(p.counts.characters).toBeGreaterThanOrEqual(28); // the owner may add characters (e.g. a new pet)
  expect(p.issues.errors).toBe(0);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const project = await playThrough(page, p.id);
  const prog = await (await page.request.get(`/api/v1/projects/${p.id}/progress/player`)).json();
  expect(prog.completedWorldIds).toHaveLength(7);
  expect(prog.rewardIds).toHaveLength(project.rewards.length);
  expect(errors).toEqual([]);
});

test('FR-003/009/011/017: creator editors save and persist (DNA, story, world, finale, settings)', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const get = async () => (await (await page.request.get(`/api/v1/projects/${id}`)).json());
  const saved = page.locator('.save-state.saved');

  // Settings
  await page.goto(`/#/project/${id}/settings`);
  await page.locator('.field', { hasText: 'Edition badge' }).locator('input').fill('LEVEL 60 · E2E');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(saved).toBeVisible();

  // DNA: answer one category
  await page.goto(`/#/project/${id}/dna`);
  await page.locator('.dna-rail button', { hasText: 'Humor' }).click();
  await page.locator('.dna-card textarea').fill('Loves terrible garden puns.');
  await page.getByRole('button', { name: /Save & continue/ }).click();
  await expect(saved).toBeVisible();

  // Story: edit the first line of the selected scene
  await page.goto(`/#/project/${id}/story`);
  await page.locator('.line-row textarea').first().fill('E2E edited line.');
  await page.getByRole('button', { name: 'Save scene' }).click();
  await expect(saved).toBeVisible();

  // World: rename + change catch target on world 2
  await page.goto(`/#/project/${id}/worlds`);
  await page.locator('.world-card').nth(1).click();
  await page.locator('.field', { hasText: /^Title/ }).first().locator('input').fill('Bread Bakery E2E');
  await page.locator('.field', { hasText: 'How many to catch' }).locator('input').fill('6');
  await page.getByRole('button', { name: 'Save world' }).click();
  await expect(saved).toBeVisible();

  // Finale
  await page.goto(`/#/project/${id}/finale`);
  await page.locator('.field', { hasText: 'Birthday message' }).locator('input').fill('Happy 60th, E2E!');
  await page.getByRole('button', { name: 'Save finale' }).click();
  await expect(saved).toBeVisible();

  const p = await get();
  expect(p.edition).toBe('LEVEL 60 · E2E');
  expect(p.profile.dna.humor.text).toBe('Loves terrible garden puns.');
  expect(p.scenes.some((s: any) => s.lines.some((l: any) => l.text === 'E2E edited line.'))).toBe(true);
  const w = p.worlds.find((x: any) => x.title === 'Bread Bakery E2E');
  expect(w?.challenge.config.target).toBe(6);
  expect(p.finale.birthdayMessage).toBe('Happy 60th, E2E!');
});

test('DEV-009: export a package from the dashboard and import it back as a separate copy', async ({ page }) => {
  const before = await (await page.request.get('/api/v1/projects')).json();
  await page.goto('/#/editor');
  const card = page.locator('.project-card', { hasText: DEMO }).first();
  const [download] = await Promise.all([page.waitForEvent('download'), card.getByRole('link', { name: 'Export' }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.giftquest\.zip$/);
  const file = await download.path();
  await page.locator('input[type=file][accept*=".zip"]').first().setInputFiles(file!);
  await expect(page.locator('.project-card')).toHaveCount(before.length + 1);
  const after = await (await page.request.get('/api/v1/projects')).json();
  const ids = new Set(before.map((p: { id: string }) => p.id));
  const copy = after.find((p: { id: string }) => !ids.has(p.id));
  const orig = before.find((p: { title: string }) => p.title === DEMO);
  expect(copy.counts.worlds).toBe(orig.counts.worlds);
  expect(copy.counts.characters).toBe(orig.counts.characters);
  expect(copy.counts.assets).toBe(orig.counts.assets);
});

test('DEV-009: backup via the UI, change data, restore via the UI → change undone', async ({ page }) => {
  const id = await projectId(page, DEMO);
  await page.goto(`/#/project/${id}/backup`);
  await page.getByPlaceholder(/Optional label/).fill('e2e');
  await page.getByRole('button', { name: 'Create backup now' }).click();
  await expect(page.locator('.notice.ok')).toContainText('Backup created');
  const name = (await page.locator('.notice.ok').innerText()).match(/backup-\S+/)![0];
  // change something after the backup
  const p = await (await page.request.get(`/api/v1/projects/${id}`)).json();
  await page.request.patch(`/api/v1/projects/${id}`, { data: { title: 'Changed after backup' }, headers: { 'x-expected-revision': String(p.revision), origin: 'http://127.0.0.1:4299' } });
  expect((await (await page.request.get(`/api/v1/projects/${id}`)).json()).title).toBe('Changed after backup');
  // restore through the UI
  await page.locator('tr', { hasText: name }).getByRole('button', { name: /Restore/ }).click();
  await page.locator('.modal').getByRole('button', { name: 'Restore' }).click();
  await expect(page.locator('.notice.ok')).toContainText('Restored');
  await expect.poll(async () => (await (await page.request.get(`/api/v1/projects/${id}`)).json()).title).toBe(DEMO);
  const backups = await (await page.request.get('/api/v1/backups')).json();
  expect(backups.some((b: { name: string }) => b.name.endsWith('before-restore'))).toBe(true);
});

test('ARC-01: Dog Dash — unlocked after the finale, one-button play, game over, best score saved', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const O = { headers: { origin: 'http://127.0.0.1:4299' } };
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // real player: locked until the finale has been seen
  await page.request.delete(`/api/v1/projects/${id}/progress/player`, O);
  await page.request.patch(`/api/v1/projects/${id}/progress/player`, { ...O, data: { prologueDone: true } });
  await page.goto(`/#/play/${id}`);
  await page.getByRole('button', { name: /Continue Adventure|Play Adventure/ }).click();
  await expect(page.locator('.map-node').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Arcade/ })).toHaveCount(0);
  // preview: always available from the map
  await page.request.delete(`/api/v1/projects/${id}/progress/preview`, O);
  await page.goto(`/#/preview/${id}/map`);
  await page.getByRole('button', { name: /Arcade/ }).click();
  await page.locator('.arcade-card', { hasText: 'Dog Dash' }).click();
  await expect(page.locator('.dd-card')).toContainText('Tap to start');
  await page.keyboard.press('Space'); // start; with no more taps the dog drifts down and lands
  await expect(page.getByRole('alertdialog', { name: 'Game over' })).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('dd-final')).toHaveText('0');
  await expect.poll(async () => (await (await page.request.get(`/api/v1/projects/${id}/progress/preview`)).json()).arcadeBest['dog-dash']).toBe(0);
  // instant retry with the same button, then back to the map
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await expect(page.getByRole('alertdialog', { name: 'Game over' })).toHaveCount(0);
  await expect(page.getByRole('alertdialog', { name: 'Game over' })).toBeVisible({ timeout: 8000 });
  await page.getByRole('alertdialog').getByRole('button', { name: 'Back to the arcade' }).click();
  await expect(page.locator('.arcade-card', { hasText: 'Dog Dash' })).toBeVisible();
  // ARC-02 Yarn Grid: keyboard placement (pick shape 1, place at the cursor) scores points
  await page.locator('.arcade-card', { hasText: 'Yarn Grid' }).click();
  await expect(page.getByTestId('yg-score')).toHaveText('Score 0');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('yg-score')).not.toHaveText('Score 0');
  await page.getByRole('button', { name: 'Back to the arcade' }).click();
  await expect(page.locator('.arcade-card', { hasText: 'Yarn Grid' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('ARC-03…07: every arcade game opens, starts and returns to the arcade', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/#/preview/${id}/map`);
  await page.getByRole('button', { name: /Arcade/ }).click();
  for (const name of ['Food Rush', 'Bug Squash', 'Tidy Up']) {
    await page.getByRole('button', { name: new RegExp(name) }).click();
    await expect(page.locator('.dd-card')).toContainText(name);
    await page.keyboard.press('Space');
    await expect(page.locator('.dd-card')).toHaveCount(0);
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Back to the arcade' }).first().click();
  }
  // Garden Merge: a few slides always change the board and eventually merge
  await page.locator('.arcade-card', { hasText: 'Garden Merge' }).click();
  for (let i = 0; i < 30; i++) await page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][i % 4]);
  await expect(page.getByTestId('gm-score')).not.toHaveText('Score 0');
  await page.getByRole('button', { name: 'Back to the arcade' }).first().click();
  // Shop Stack: the first box overlaps the base after a moment
  await page.locator('.arcade-card', { hasText: 'Shop Stack' }).click();
  await page.keyboard.press('Space');
  await page.waitForTimeout(900);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('ss-score')).not.toHaveText('Score 0');
  await page.getByRole('button', { name: 'Back to the arcade' }).first().click();
  await expect(page.locator('.arcade-card', { hasText: 'Shop Stack' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('DAY-01…04: daily challenge, trophies, album and a daily surprise written in the editor', async ({ page }) => {
  const id = await projectId(page, DEMO);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // write a surprise that opens today
  await page.goto(`/#/project/${id}/surprises`);
  await page.locator('input[type=date]').fill(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  await page.getByRole('button', { name: '+ Add a message' }).click();
  await page.locator('textarea').last().fill('A little note for today.');
  await page.getByRole('checkbox', { name: /Ready/ }).last().check();
  await page.getByRole('button', { name: 'Save surprises' }).click();
  await expect(page.getByRole('button', { name: 'Save surprises' })).toBeDisabled();
  await expect(page.getByText('(today)').first()).toBeVisible();
  // the game: surprise on the map, challenge + trophies + album in the arcade
  await page.goto(`/#/preview/${id}/map`);
  await page.getByRole('button', { name: /Today's surprise/ }).click();
  await expect(page.getByRole('dialog', { name: 'Daily surprise' })).toContainText('A little note for today.');
  await page.getByRole('dialog', { name: 'Daily surprise' }).getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Arcade/ }).click();
  await expect(page.getByTestId('daily-banner')).toContainText("Today's challenge");
  await page.getByRole('button', { name: /Trophies/ }).click();
  await expect(page.getByRole('dialog', { name: 'Trophies' })).toContainText('Tried them all');
  await page.getByRole('dialog', { name: 'Trophies' }).getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /Album/ }).click();
  await expect(page.getByRole('dialog', { name: 'Album' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('PLAY-01: the launcher page opens straight into the game, with nothing from testing; editor can start it fresh', async ({ page }) => {
  const id = await projectId(page, DEMO);
  await page.request.put('/api/v1/start-game', { data: { projectId: id } });
  await page.request.patch(`/api/v1/projects/${id}/progress/player`, { data: { prologueDone: true, muted: false } });
  await page.goto(`/#/project/${id}/overview`);
  await expect(page.getByText(/game has been played/)).toBeVisible();
  await page.getByRole('button', { name: /Start .* game fresh/ }).click();
  await page.getByRole('button', { name: /Yes, start .* game fresh/ }).click();
  await expect(page.getByText(/starts from the very beginning/)).toBeVisible();
  const prog = await (await page.request.get(`/api/v1/projects/${id}/progress/player`)).json();
  expect(prog).toMatchObject({ prologueDone: false, muted: false });
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`#/play/${id}$`));
  await expect(page.getByRole('button', { name: /Play Adventure/ })).toBeVisible();
  await expect(page.locator('.preview-badge')).toHaveCount(0);
  await expect(page.getByText(/Test tools|TEST PLAY|PREVIEW/)).toHaveCount(0);
});
