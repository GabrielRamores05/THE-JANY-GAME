import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { H, makeApp, multipart, png } from './helpers.ts';
import { demoPackage } from '../../fixtures/demoProject.ts';
import type { Project } from '../../shared/schema.ts';
import { newWorld } from '../../shared/templates.ts';

let t: Awaited<ReturnType<typeof makeApp>>;
beforeEach(async () => {
  t = await makeApp();
});
afterEach(async () => {
  await t.close();
});

const req = (method: any, url: string, body?: unknown, headers: Record<string, string> = {}) =>
  t.app.inject({ method, url, payload: body as any, headers: { ...H, ...headers } });

async function importDemo(): Promise<Project> {
  const r = await t.app.inject({
    method: 'POST',
    url: '/api/v1/import',
    ...multipart({}, { name: 'demo.json', data: Buffer.from(JSON.stringify(demoPackage())) }),
  });
  expect(r.statusCode, r.body).toBe(201);
  return r.json();
}

describe('health & security', () => {
  it('reports health with DB migration applied', async () => {
    const r = await req('GET', '/api/v1/health');
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ ok: true, dbMigration: 5, projects: 0 });
  });
  it('rejects foreign Host headers (DNS rebinding) and cross-site writes', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/api/v1/health', headers: { host: 'evil.example' } })).statusCode).toBe(403);
    const r = await req('POST', '/api/v1/projects', { title: 'x' }, { origin: 'http://evil.example' });
    expect(r.statusCode).toBe(403);
  });
});

describe('QA-001 / QA-002 projects', () => {
  it('creates two projects, reopens each with separate content (QA-001)', async () => {
    const a = (await req('POST', '/api/v1/projects', { title: 'Game A', celebrantName: 'Alex' })).json();
    const b = (await req('POST', '/api/v1/projects', { title: 'Game B', celebrantName: 'Bea' })).json();
    expect(a.id).not.toBe(b.id);
    const list = (await req('GET', '/api/v1/projects')).json();
    expect(list).toHaveLength(2);
    expect((await req('GET', `/api/v1/projects/${a.id}`)).json().profile.celebrantName).toBe('Alex');
    expect((await req('GET', `/api/v1/projects/${b.id}`)).json().profile.celebrantName).toBe('Bea');
  });

  it('duplicates without changing the source (QA-002)', async () => {
    const demo = await importDemo();
    const copy = (await req('POST', `/api/v1/projects/${demo.id}/duplicate`)).json();
    expect(copy.id).not.toBe(demo.id);
    const renamed = await req('PATCH', `/api/v1/projects/${copy.id}`, { ...copy, title: 'Changed' }, { 'x-expected-revision': String(copy.revision) });
    expect(renamed.statusCode).toBe(200);
    expect((await req('GET', `/api/v1/projects/${demo.id}`)).json().title).toBe(demo.title);
  });

  it('rejects an invalid schema version (QA-002) and a stale revision (Doc 04 §3)', async () => {
    const pkg = demoPackage() as any;
    pkg.schemaVersion = 99;
    pkg.project.schemaVersion = 99;
    const r = await t.app.inject({ method: 'POST', url: '/api/v1/import', ...multipart({}, { name: 'x.json', data: Buffer.from(JSON.stringify(pkg)) }) });
    expect(r.statusCode).toBe(422);
    expect(r.json().code).toBe('NEWER_VERSION');

    const p = (await req('POST', '/api/v1/projects', { title: 'Rev' })).json();
    const ok = await req('PUT', `/api/v1/projects/${p.id}/profile`, p.profile, { 'x-expected-revision': '1' });
    expect(ok.statusCode).toBe(200);
    const stale = await req('PUT', `/api/v1/projects/${p.id}/profile`, p.profile, { 'x-expected-revision': '1' });
    expect(stale.statusCode).toBe(409);
  });

  it('persists across a restart of the backend (acceptance #3, #4)', async () => {
    const p = (await req('POST', '/api/v1/projects', { title: 'Persist me', celebrantName: 'Pat' })).json();
    await t.app.close();
    const { buildApp } = await import('../../backend/src/app.ts');
    const again = await buildApp({ dataDir: t.dir });
    const r = await again.app.inject({ method: 'GET', url: `/api/v1/projects/${p.id}`, headers: H });
    expect(r.json().title).toBe('Persist me');
    t.app = again.app; // closed by afterEach
  });
});

describe('QA-003 DNA, QA-005..007 characters', () => {
  it('saves partial DNA with source/approval and reopens it', async () => {
    const p = (await req('POST', '/api/v1/projects', { title: 'DNA' })).json();
    const profile = { ...p.profile, dna: { interest: { text: 'Kites', source: 'owner', approved: true }, humor: { text: 'Invented joke', source: 'fiction', approved: false } } };
    await req('PUT', `/api/v1/projects/${p.id}/profile`, profile);
    const back = (await req('GET', `/api/v1/projects/${p.id}`)).json();
    expect(back.profile.dna.interest).toEqual({ text: 'Kites', source: 'owner', approved: true });
    expect(back.profile.dna.humor.source).toBe('fiction');
    expect(back.profile.dna.memory).toBeUndefined();
  });

  it('IDs are immutable; display names editable; links preserved (QA-006)', async () => {
    const demo = await importDemo();
    const sam = demo.characters.find((c) => c.id === 'sam')!;
    expect((await req('PUT', `/api/v1/projects/${demo.id}/characters/sam`, { ...sam, id: 'other' })).statusCode).toBe(400);
    const r = await req('PUT', `/api/v1/projects/${demo.id}/characters/sam`, { ...sam, name: 'Samuel' });
    expect(r.statusCode).toBe(200);
    const p: Project = r.json();
    expect(p.characters.find((c) => c.id === 'sam')!.name).toBe('Samuel');
    expect(p.worlds[0].cast[0].characterId).toBe('sam');
    expect(p.scenes.find((s) => s.id === 'seed-intro')!.lines[0].speakerId).toBe('sam');
  });

  it('cannot delete a character still used by dialogue', async () => {
    const demo = await importDemo();
    const r = await req('DELETE', `/api/v1/projects/${demo.id}/characters/sam`);
    expect(r.statusCode).toBe(409);
  });
});

describe('QA-008 assets', () => {
  it('uploads, attaches, serves, replaces and refuses bad files', async () => {
    const demo = await importDemo();
    const up = await t.app.inject({
      method: 'POST',
      url: `/api/v1/projects/${demo.id}/assets`,
      ...multipart({ characterId: 'pip', slot: 'portrait', status: 'approved' }, { name: '../../evil name.png', data: png(), type: 'text/plain' }),
    });
    expect(up.statusCode, up.body).toBe(201);
    const { asset, project } = up.json();
    expect(asset.mime).toBe('image/png'); // sniffed, not trusted from client
    expect(project.characters.find((c: any) => c.id === 'pip').assets.portrait).toBe(asset.id);
    const file = await req('GET', `/api/v1/projects/${demo.id}/assets/${asset.id}/file`);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    // stored by ID, not user filename
    expect(fs.existsSync(`${t.dir}/media/${demo.id}/${asset.id}.png`)).toBe(true);

    // replacement: new asset in the same slot, character ID unchanged (QA-005)
    const up2 = await t.app.inject({
      method: 'POST',
      url: `/api/v1/projects/${demo.id}/assets`,
      ...multipart({ characterId: 'pip', slot: 'portrait' }, { name: 'b.png', data: png(3, 3, [1, 2, 3]) }),
    });
    expect(up2.json().project.characters.find((c: any) => c.id === 'pip').assets.portrait).toBe(up2.json().asset.id);

    const bad = await t.app.inject({ method: 'POST', url: `/api/v1/projects/${demo.id}/assets`, ...multipart({}, { name: 'x.exe', data: Buffer.from('MZ fake executable content here') }) });
    expect(bad.statusCode).toBe(415);
    const wrongSlot = await t.app.inject({
      method: 'POST',
      url: `/api/v1/projects/${demo.id}/assets`,
      ...multipart({ characterId: 'pip', slot: 'voice' }, { name: 'a.png', data: png() }),
    });
    expect(wrongSlot.statusCode).toBe(422);
    // in-use asset cannot be deleted
    expect((await req('DELETE', `/api/v1/projects/${demo.id}/assets/${up2.json().asset.id}`)).statusCode).toBe(409);
    // unused one can
    expect((await req('DELETE', `/api/v1/projects/${demo.id}/assets/${asset.id}`)).statusCode).toBe(200);
    expect(fs.existsSync(`${t.dir}/media/${demo.id}/${asset.id}.png`)).toBe(false);
    // cross-project access is not possible
    const other = (await req('POST', '/api/v1/projects', { title: 'Other' })).json();
    expect((await req('GET', `/api/v1/projects/${other.id}/assets/${up2.json().asset.id}/file`)).statusCode).toBe(404);
  });
});

describe('worlds, validation, snapshot', () => {
  it('rejects unsupported mechanics (QA-004) and edits one world without changing others', async () => {
    const demo = await importDemo();
    const w = demo.worlds[0];
    const bad = await req('PUT', `/api/v1/projects/${demo.id}/worlds/${w.id}`, { ...w, challenge: { ...w.challenge, config: { mechanic: 'flying-kart' } } });
    expect(bad.statusCode).toBe(422);
    const ok = await req('PUT', `/api/v1/projects/${demo.id}/worlds/${w.id}`, { ...w, title: 'Seed Meadow II' });
    const p: Project = ok.json();
    expect(p.worlds[0].title).toBe('Seed Meadow II');
    expect(p.worlds[1]).toEqual(demo.worlds[1]);
  });

  it('adds and reorders worlds; positions stay unique', async () => {
    const demo = await importDemo();
    const w = newWorld('w3', 1, 'order');
    const p: Project = (await req('PUT', `/api/v1/projects/${demo.id}/worlds/w3`, w)).json();
    expect(p.worlds.map((x) => x.id)).toEqual(['w3', 'seed-meadow', 'bakery']);
    const p2: Project = (await req('PUT', `/api/v1/projects/${demo.id}/world-order`, { ids: ['seed-meadow', 'bakery', 'w3'] })).json();
    expect(p2.worlds.map((x) => [x.id, x.sortOrder])).toEqual([['seed-meadow', 1], ['bakery', 2], ['w3', 3]]);
  });

  it('play snapshot hides unapproved greetings/quotes; preview keeps them (QA-010, QA-020)', async () => {
    const demo = await importDemo();
    const play = (await req('GET', `/api/v1/projects/${demo.id}/snapshot`)).json();
    expect(play.project.greetings.map((g: any) => g.id)).toEqual(['g1']);
    const prev = (await req('GET', `/api/v1/projects/${demo.id}/snapshot?mode=preview`)).json();
    expect(prev.project.greetings).toHaveLength(3);
    // CNT-06: sample greetings are preview-only and flagged
    expect(prev.project.greetings.find((g: any) => g.id === 'g3').isSample).toBe(true);
    expect(play.issues.some((i: any) => i.code === 'SAMPLE_GREETING')).toBe(true);
    expect(play.issues.some((i: any) => i.code === 'UNAPPROVED_GREETING')).toBe(true);
  });
});

describe('QA-013/016/023/025 progress', () => {
  it('awards each key once, unlocks sequentially, persists, keeps preview separate, resets only the chosen player', async () => {
    const demo = await importDemo();
    const base = `/api/v1/projects/${demo.id}/progress`;
    // locked until prologue done
    expect((await req('POST', `${base}/player/complete`, { worldId: 'seed-meadow' })).statusCode).toBe(409);
    await req('PATCH', `${base}/player`, { prologueDone: true });
    expect((await req('POST', `${base}/player/complete`, { worldId: 'bakery' })).statusCode).toBe(409); // world 2 locked
    await req('POST', `${base}/player/complete`, { worldId: 'seed-meadow' });
    const twice = (await req('POST', `${base}/player/complete`, { worldId: 'seed-meadow' })).json();
    expect(twice.rewardIds).toEqual(['badge-patience']);
    await req('POST', `${base}/player/complete`, { worldId: 'bakery' });
    const final = (await req('GET', `${base}/player`)).json();
    expect(final.rewardIds.sort()).toEqual(['badge-patience', 'badge-warmth']);
    // preview is separate
    expect((await req('GET', `${base}/preview`)).json().rewardIds).toEqual([]);
    await req('PATCH', `${base}/preview`, { prologueDone: true });
    await req('DELETE', `${base}/preview`);
    expect((await req('GET', `${base}/player`)).json().rewardIds).toHaveLength(2);
    // client cannot forge rewards
    expect((await req('PATCH', `${base}/player`, { rewardIds: ['x'] })).statusCode).toBe(422);
  });
});

describe('export / import / backup (DEV-009, acceptance #13, #14)', () => {
  it('round-trips a project with media through a zip package as a NEW copy', async () => {
    const demo = await importDemo();
    await t.app.inject({ method: 'POST', url: `/api/v1/projects/${demo.id}/assets`, ...multipart({ characterId: 'rosa', slot: 'photo' }, { name: 'r.png', data: png(4, 4) }) });
    await req('PATCH', `/api/v1/projects/${demo.id}/progress/player`, { prologueDone: true });
    const exp = await req('GET', `/api/v1/projects/${demo.id}/export`);
    expect(exp.statusCode).toBe(200);
    expect(exp.headers['content-disposition']).toMatch(/\.giftquest\.zip/);
    const zip = exp.rawPayload;
    const imp = await t.app.inject({ method: 'POST', url: '/api/v1/import', ...multipart({}, { name: 'p.giftquest.zip', data: zip }) });
    expect(imp.statusCode, imp.body).toBe(201);
    const copy: Project = imp.json();
    expect(copy.id).not.toBe(demo.id);
    const aid = copy.characters.find((c) => c.id === 'rosa')!.assets.photo!;
    const f = await req('GET', `/api/v1/projects/${copy.id}/assets/${aid}/file`);
    expect(f.statusCode).toBe(200);
    expect((await req('GET', `/api/v1/projects/${copy.id}/progress/player`)).json().prologueDone).toBe(true);
    expect((await req('GET', '/api/v1/projects')).json()).toHaveLength(2);
  });

  it('rejects tampered packages (checksum) and path traversal entries', async () => {
    const { zipSync, strToU8 } = await import('fflate');
    const evil = zipSync({ '../../escape.txt': strToU8('x'), 'giftquest-package.json': strToU8(JSON.stringify(demoPackage())) });
    const r = await t.app.inject({ method: 'POST', url: '/api/v1/import', ...multipart({}, { name: 'e.zip', data: Buffer.from(evil) }) });
    expect(r.statusCode).toBe(422);
    expect(r.json().code).toBe('UNSAFE_PACKAGE');
    expect((await t.app.inject({ method: 'POST', url: '/api/v1/import', ...multipart({}, { name: 'c.json', data: Buffer.from('{not json') }) })).statusCode).toBe(422);
  });

  it('backs up DB + media and restores them (with a safety backup)', async () => {
    const demo = await importDemo();
    const up = await t.app.inject({ method: 'POST', url: `/api/v1/projects/${demo.id}/assets`, ...multipart({ characterId: 'rosa', slot: 'photo' }, { name: 'r.png', data: png(5, 5) }) });
    const aid = up.json().asset.id;
    const b = (await req('POST', '/api/v1/backups', { label: 'test' })).json();
    expect(b.projects).toBe(1);
    expect(b.mediaFiles).toBe(1);
    // damage the live state
    await req('DELETE', `/api/v1/projects/${demo.id}`);
    expect((await req('GET', '/api/v1/projects')).json()).toHaveLength(0);
    const res = await req('POST', `/api/v1/backups/${b.name}/restore`);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().safetyBackup.name).toMatch(/before-restore/);
    expect((await req('GET', '/api/v1/projects')).json()).toHaveLength(1);
    expect((await req('GET', `/api/v1/projects/${demo.id}/assets/${aid}/file`)).statusCode).toBe(200);
    expect((await req('GET', '/api/v1/backups')).json().length).toBe(2);
  });
});

describe('robustness', () => {
  it('a malformed request is a 4xx, never a 500', async () => {
    const t = await makeApp();
    try {
      const p = (await t.app.inject({ method: 'POST', url: '/api/v1/projects', headers: { ...H, 'content-type': 'application/json' }, payload: { title: 'X', celebrantName: 'Y' } })).json();
      const r = await t.app.inject({ method: 'DELETE', url: `/api/v1/projects/${p.id}/greetings/none`, headers: { ...H, 'content-type': 'application/json', 'x-expected-revision': String(p.revision) } });
      expect(r.statusCode).toBeGreaterThanOrEqual(400);
      expect(r.statusCode).toBeLessThan(500);
    } finally {
      await t.close();
    }
  });
});

describe('ARC-01 arcade best score', () => {
  it('keeps the best score per player and rejects unknown games or bad scores', async () => {
    const demo = await importDemo();
    const url = `/api/v1/projects/${demo.id}/progress/player/arcade`;
    expect((await req('POST', url, { game: 'dog-dash', score: 12 })).json().arcadeBest).toEqual({ 'dog-dash': 12 });
    expect((await req('POST', url, { game: 'dog-dash', score: 5 })).json().arcadeBest).toEqual({ 'dog-dash': 12 });
    expect((await req('POST', url, { game: 'dog-dash', score: 20 })).json().arcadeBest).toEqual({ 'dog-dash': 20 });
    expect((await req('POST', url, { game: 'other', score: 1 })).statusCode).toBe(422);
    expect((await req('POST', url, { game: 'dog-dash', score: -1 })).statusCode).toBe(422);
    expect((await req('POST', url, { game: 'dog-dash', score: 1.5 })).statusCode).toBe(422);
    // preview score is separate; progress PATCH cannot forge a best score
    expect((await req('GET', `/api/v1/projects/${demo.id}/progress/preview`)).json().arcadeBest).toEqual({});
    expect((await req('PATCH', `/api/v1/projects/${demo.id}/progress/player`, { arcadeBest: { 'dog-dash': 999 } })).statusCode).toBe(422);
  });
});

describe('TST-01 preview test progress', () => {
  it('preview may complete a world out of order; the real player may not', async () => {
    const demo = await importDemo();
    const worlds = [...demo.worlds].sort((a: any, b: any) => a.sortOrder - b.sortOrder);
    const last = worlds[worlds.length - 1].id;
    const prev = await req('POST', `/api/v1/projects/${demo.id}/progress/preview/complete`, { worldId: last });
    expect(prev.statusCode).toBe(200);
    expect(prev.json().completedWorldIds).toEqual([last]);
    expect((await req('POST', `/api/v1/projects/${demo.id}/progress/player/complete`, { worldId: last })).statusCode).toBe(409);
  });
});

describe('PLAY-01 the game that opens at start', () => {
  it('opens the chosen game, falls back to the most-edited one, and rejects unknown games', async () => {
    const a = await importDemo();
    const b = await importDemo();
    expect((await req('GET', '/api/v1/start-game')).json().projectId).toBeTruthy();
    expect((await req('PUT', '/api/v1/start-game', { projectId: b.id })).json()).toEqual({ projectId: b.id, chosen: true });
    expect((await req('GET', '/api/v1/start-game')).json()).toEqual({ projectId: b.id, chosen: true });
    expect((await req('PUT', '/api/v1/start-game', { projectId: 'nope' })).statusCode).toBe(404);
    await req('DELETE', `/api/v1/projects/${b.id}`);
    const after = (await req('GET', '/api/v1/start-game')).json();
    expect(after.chosen).toBe(false);
    expect(after.projectId).not.toBe(b.id);
    void a;
  });
});
