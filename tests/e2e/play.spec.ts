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
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible({ timeout: 90_000 });
    await page.getByRole('button', { name: 'Continue' }).click();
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
  return project;
}

test('dashboard lists the demo project and the creator opens', async ({ page }) => {
  await page.goto('/');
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
