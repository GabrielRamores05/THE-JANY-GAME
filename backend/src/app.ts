/**
 * GIFTQUEST local API (Fastify). Versioned under /api/v1 (Doc 05 §2); the same routes can later be
 * served by a hosted backend with authentication and tenant scoping (C).
 */
import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import { AppContext } from './context.ts';
import { APP_VERSION, LIMITS } from './config.ts';
import { HttpError, toHttpError } from './errors.ts';
import { COLLECTIONS, ProjectService, type CollectionName } from './services/projectService.ts';
import { SCHEMA_VERSION } from '../../shared/schema.ts';

export type AppOptions = { dataDir?: string; serveFrontend?: boolean; allowedPorts?: number[]; logger?: boolean; lan?: boolean };

/**
 * Loopback is always allowed. With `lan` (opt-in), also private IPv4 addresses, `.local`
 * mDNS names and plain machine names, so phones and TVs on the same network can play.
 * Public domains stay blocked (DNS rebinding).
 */
function hostAllowed(hostHeader: string, lan: boolean): boolean {
  const host = hostHeader.toLowerCase();
  if (/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)) return true;
  if (!lan) return false;
  return (
    /^((10|127)\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(host) ||
    /^[a-z0-9-]+(\.[a-z0-9-]+)*\.local(:\d+)?$/.test(host) ||
    /^[a-z0-9-]+(:\d+)?$/.test(host)
  );
}

export async function buildApp(opts: AppOptions = {}): Promise<{ app: FastifyInstance; ctx: AppContext }> {
  const ctx = new AppContext(opts.dataDir);
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 5 * 1024 * 1024 });

  await app.register(multipart, { limits: { fileSize: LIMITS.packageBytes, files: 1, fields: 10 } });

  // --- Local-only protections: reject foreign Host headers (DNS rebinding) and cross-site writes. ---
  app.addHook('onRequest', async (req, reply) => {
    if (!hostAllowed(req.headers.host ?? '', !!opts.lan)) return reply.code(403).send({ code: 'FORBIDDEN_HOST', message: 'Local access only.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const origin = req.headers.origin;
      if (origin) {
        let ok = false;
        try {
          const u = new URL(origin);
          ok = u.protocol === 'http:' && hostAllowed(u.host, !!opts.lan);
        } catch {
          ok = false;
        }
        if (!ok) return reply.code(403).send({ code: 'FORBIDDEN_ORIGIN', message: 'Cross-site request blocked.' });
      }
    }
  });

  app.setErrorHandler((err, _req, reply) => {
    const e = toHttpError(err);
    if (e.status >= 500) app.log.error(err);
    reply.code(e.status).send({ code: e.code, message: e.message, details: e.details });
  });

  const rev = (req: FastifyRequest) => {
    const h = req.headers['x-expected-revision'];
    return h ? Number(h) : null;
  };
  const P = () => ctx.projects;
  const coll = (name: string): CollectionName => {
    if (!(name in COLLECTIONS)) throw new HttpError(404, 'NOT_FOUND', 'Unknown collection');
    return name as CollectionName;
  };
  const player = (p: string) => {
    if (!ProjectService.isPlayer(p)) throw new HttpError(400, 'BAD_PLAYER', 'Unknown player profile.');
    return p;
  };

  // ---------------- health ----------------
  app.get('/api/v1/health', async () => {
    const n = (ctx.db.prepare('SELECT COUNT(*) n FROM projects').get() as { n: number }).n;
    const mig = ctx.db.prepare('SELECT MAX(version) v FROM schema_migrations').get() as { v: number };
    return { ok: true, app: 'giftquest', version: APP_VERSION, schemaVersion: SCHEMA_VERSION, dbMigration: mig.v, projects: n, time: new Date().toISOString() };
  });

  // ---------------- the game that opens at start (PLAY-01) ----------------
  // START_JANY_GAME opens #/game: the chosen game, or else the most-edited one. Kept in data/, never in git.
  const startFile = path.join(ctx.paths.dataDir, 'start-game.json');
  app.get('/api/v1/start-game', async () => {
    const rows = ctx.db.prepare('SELECT id, revision FROM projects ORDER BY revision DESC').all() as { id: string; revision: number }[];
    const ids = rows.map((r) => r.id);
    let chosen: string | null = null;
    try {
      chosen = JSON.parse(fs.readFileSync(startFile, 'utf8')).projectId ?? null;
    } catch {
      chosen = null;
    }
    if (chosen && ids.includes(chosen)) return { projectId: chosen, chosen: true };
    return { projectId: ids[0] ?? null, chosen: false };
  });
  app.put('/api/v1/start-game', async (req) => {
    const { projectId } = z.object({ projectId: z.string().min(1).max(80) }).strict().parse(req.body);
    if (!ctx.db.prepare('SELECT 1 FROM projects WHERE id = ?').get(projectId)) throw new HttpError(404, 'NOT_FOUND', 'That game no longer exists.');
    fs.writeFileSync(startFile, JSON.stringify({ projectId }));
    return { projectId, chosen: true };
  });

  // ---------------- projects ----------------
  app.get('/api/v1/projects', async () => P().list());
  app.post('/api/v1/projects', async (req, reply) => reply.code(201).send(P().create(req.body)));
  app.get<{ Params: { id: string } }>('/api/v1/projects/:id', async (req) => P().get(req.params.id));
  app.patch<{ Params: { id: string } }>('/api/v1/projects/:id', async (req) => P().updateMeta(req.params.id, req.body, rev(req)));
  app.delete<{ Params: { id: string } }>('/api/v1/projects/:id', async (req, reply) => {
    P().delete(req.params.id);
    return reply.code(204).send();
  });
  app.post<{ Params: { id: string } }>('/api/v1/projects/:id/duplicate', async (req, reply) => reply.code(201).send(ctx.packages.duplicate(req.params.id)));
  app.put<{ Params: { id: string } }>('/api/v1/projects/:id/profile', async (req) => P().saveProfile(req.params.id, req.body, rev(req)));
  app.put<{ Params: { id: string } }>('/api/v1/projects/:id/finale', async (req) => P().saveFinale(req.params.id, req.body, rev(req)));
  app.get<{ Params: { id: string } }>('/api/v1/projects/:id/validation', async (req) => P().validate(req.params.id));
  app.get<{ Params: { id: string }; Querystring: { mode?: string } }>('/api/v1/projects/:id/snapshot', async (req) =>
    P().snapshot(req.params.id, req.query.mode === 'preview' ? 'preview' : 'play'),
  );
  app.put<{ Params: { id: string } }>('/api/v1/projects/:id/world-order', async (req) => P().reorderWorlds(req.params.id, (req.body as any)?.ids, rev(req)));

  // Entity collections: characters, rewards, worlds, scenes, greetings
  app.put<{ Params: { id: string; coll: string; eid: string } }>('/api/v1/projects/:id/:coll/:eid', async (req) =>
    P().saveEntity(req.params.id, coll(req.params.coll), req.params.eid, req.body, rev(req)),
  );
  app.delete<{ Params: { id: string; coll: string; eid: string } }>('/api/v1/projects/:id/:coll/:eid', async (req) =>
    P().deleteEntity(req.params.id, coll(req.params.coll), req.params.eid, rev(req)),
  );

  // ---------------- assets ----------------
  app.post<{ Params: { id: string } }>('/api/v1/projects/:id/assets', async (req, reply) => {
    const file = await req.file({ limits: { fileSize: LIMITS.video + 1 } });
    if (!file) throw new HttpError(400, 'NO_FILE', 'Choose a file to upload.');
    const data = await file.toBuffer().catch(() => {
      throw new HttpError(413, 'TOO_LARGE', 'File exceeds the maximum upload size (50 MB).');
    });
    const f = (n: string) => {
      const v = (file.fields as any)[n];
      return v && typeof v === 'object' && 'value' in v ? String(v.value) : undefined;
    };
    const characterId = f('characterId');
    const slot = f('slot');
    const res = P().addAsset(
      req.params.id,
      { data, filename: file.filename },
      { status: f('status'), rights: f('rights'), attach: characterId && slot ? { characterId, slot } : null },
      f('expectedRevision') ? Number(f('expectedRevision')) : rev(req),
    );
    return reply.code(201).send(res);
  });
  app.patch<{ Params: { id: string; aid: string } }>('/api/v1/projects/:id/assets/:aid', async (req) => P().updateAsset(req.params.id, req.params.aid, req.body, rev(req)));
  app.delete<{ Params: { id: string; aid: string } }>('/api/v1/projects/:id/assets/:aid', async (req) => P().deleteAsset(req.params.id, req.params.aid, rev(req)));
  app.get<{ Params: { id: string; aid: string } }>('/api/v1/projects/:id/assets/:aid/file', async (req, reply) => {
    const f = P().assetFile(req.params.id, req.params.aid);
    reply
      .header('content-type', f.mime)
      .header('content-length', f.bytes)
      .header('cache-control', 'private, max-age=31536000, immutable') // asset IDs are immutable
      .header('x-content-type-options', 'nosniff');
    return reply.send(fs.createReadStream(f.path));
  });

  // ---------------- progress ----------------
  app.get<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player', async (req) => P().getProgress(req.params.id, player(req.params.player)));
  app.patch<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player', async (req) =>
    P().updateProgress(req.params.id, player(req.params.player), req.body),
  );
  app.post<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player/arcade', async (req) =>
    P().arcadeScore(req.params.id, player(req.params.player), req.body),
  );
  app.post<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player/chapter', async (req) =>
    P().chapterAction(req.params.id, player(req.params.player), req.body),
  );
  app.post<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player/complete', async (req) => {
    const { worldId } = z.object({ worldId: z.string() }).parse(req.body);
    return P().completeWorld(req.params.id, player(req.params.player), worldId);
  });
  app.delete<{ Params: { id: string; player: string } }>('/api/v1/projects/:id/progress/:player', async (req) => P().resetProgress(req.params.id, player(req.params.player)));

  // ---------------- export / import ----------------
  app.get<{ Params: { id: string } }>('/api/v1/projects/:id/export', async (req, reply) => {
    const { filename, data } = ctx.packages.exportZip(req.params.id);
    reply.header('content-type', 'application/zip').header('content-disposition', `attachment; filename="${filename}"`);
    return reply.send(Buffer.from(data));
  });
  app.post('/api/v1/import', async (req, reply) => {
    const file = await req.file();
    if (!file) throw new HttpError(400, 'NO_FILE', 'Choose a package file to import.');
    const buf = await file.toBuffer();
    const { pkg, media } = ctx.packages.parse(buf);
    return reply.code(201).send(ctx.packages.import(pkg, media));
  });

  // ---------------- backups ----------------
  app.get('/api/v1/backups', async () => ctx.backups.list());
  app.post('/api/v1/backups', async (req, reply) => reply.code(201).send(ctx.backups.create(String((req.body as any)?.label ?? ''))));
  app.post<{ Params: { name: string } }>('/api/v1/backups/:name/restore', async (req) => ctx.backups.restore(req.params.name));

  app.all('/api/*', async (_req, reply: FastifyReply) => reply.code(404).send({ code: 'NOT_FOUND', message: 'Unknown API route.' }));

  // ---------------- built frontend (single origin) ----------------
  if (opts.serveFrontend && fs.existsSync(path.join(ctx.paths.distDir, 'index.html'))) {
    await app.register(fastifyStatic, { root: ctx.paths.distDir, prefix: '/', index: 'index.html' });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === 'GET' && !req.url.startsWith('/api/')) return reply.type('text/html').sendFile('index.html');
      return reply.code(404).send({ code: 'NOT_FOUND', message: 'Not found.' });
    });
  }

  app.addHook('onClose', async () => ctx.close());
  return { app, ctx };
}
