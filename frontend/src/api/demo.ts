/**
 * Static demo backend for frontend-only hosting (Vercel and similar): plays the real game
 * content and keeps progress in this browser. No server, no network calls.
 *
 * The content is never committed: vite.config.ts injects it at build time from the
 * gitignored private seed (e.g. a `vercel` CLI upload) or the VITE_DEMO_PROJECT_JSON
 * environment variable (a GitHub-connected Vercel project).
 */
import { z } from 'zod';
import { applyArcadeScore, localDate } from '../../../shared/daily.ts';
import { applyWorldCompletion } from '../../../shared/progress.ts';
import { ARCADE_GAMES, PLAYER_IDS, zId, zProgress, zProject, type Progress, type Project } from '../../../shared/schema.ts';
import { toPlayableSnapshot, validateProject } from '../../../shared/validate.ts';
import { ApiError } from './errors.ts';

declare const __DEMO_PROJECT_JSON__: string;

const raw = typeof __DEMO_PROJECT_JSON__ === 'string' ? __DEMO_PROJECT_JSON__ : '';
const content = raw ? (JSON.parse(raw) as { project?: unknown }) : undefined;
const project: Project | null = content ? zProject.parse(content.project ?? content) : null;

/** True when the page is not served from this computer: the static demo plays instead of the local API. */
export const DEMO_MODE = typeof location !== 'undefined' && !['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);

const storageKey = (projectId: string, player: string) => `giftquest-demo-progress:${projectId}:${player}`;

function readProgress(projectId: string, player: string): Progress {
  try {
    const raw = localStorage.getItem(storageKey(projectId, player));
    return zProgress.parse(raw ? JSON.parse(raw) : {});
  } catch {
    return zProgress.parse({});
  }
}

function writeProgress(projectId: string, player: string, p: Progress): Progress {
  const data = { ...p, updatedAt: new Date().toISOString() };
  localStorage.setItem(storageKey(projectId, player), JSON.stringify(data));
  return data;
}

function projectOr404(id: string) {
  if (!project) throw new ApiError(404, 'NO_CONTENT', 'This deployment does not include the demo game.');
  if (id !== project.id) throw new ApiError(404, 'NOT_FOUND', 'The demo plays only the bundled game.');
  return project;
}

function playerOr404(p: string) {
  if (p !== PLAYER_IDS.play && p !== PLAYER_IDS.preview) throw new ApiError(404, 'NOT_FOUND', 'Unknown player.');
  return p;
}

/** Same patch keys the local server accepts (backend/src/services/projectService.ts). */
const zProgressPatch = z
  .object({
    prologueDone: z.literal(true).optional(),
    finaleSeen: z.literal(true).optional(),
    muted: z.boolean().optional(),
    reducedMotion: z.boolean().optional(),
    dashEnabled: z.boolean().optional(),
    textSize: z.enum(['normal', 'large', 'xlarge']).optional(),
    lastWorldId: zId.nullable().optional(),
    surpriseSeenDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .strict();

export async function demoCall<T>(method: string, url: string, body?: unknown): Promise<T> {
  const [path, query = ''] = url.split('?');
  const parts = path.split('/').filter(Boolean);
  const reply = (v: unknown) => v as T;

  if (parts[0] === 'start-game') {
    if (!project) {
      if (method === 'PUT') throw new ApiError(404, 'NO_CONTENT', 'This deployment does not include the demo game.');
      return reply({ projectId: null, chosen: false });
    }
    return reply({ projectId: project.id, chosen: true });
  }

  if (parts[0] === 'projects' && parts[1]) {
    const p = projectOr404(parts[1]);
    if (parts[2] === 'snapshot' && method === 'GET') {
      const mode = new URLSearchParams(query).get('mode') === 'preview' ? 'preview' : 'play';
      return reply({ project: toPlayableSnapshot(p, mode), issues: validateProject(p) });
    }
    if (parts[2] === 'progress' && parts[3]) {
      const player = playerOr404(parts[3]);
      if (method === 'GET') return reply(readProgress(p.id, player));
      if (method === 'PATCH') {
        const allowed = zProgressPatch.parse(body);
        return reply(writeProgress(p.id, player, zProgress.parse({ ...readProgress(p.id, player), ...allowed })));
      }
      if (method === 'POST' && parts[4] === 'complete') {
        const { worldId } = z.object({ worldId: zId }).parse(body);
        return reply(writeProgress(p.id, player, applyWorldCompletion(readProgress(p.id, player), p, worldId)));
      }
      if (method === 'POST' && parts[4] === 'arcade') {
        const { game, score } = z
          .object({ game: z.enum(ARCADE_GAMES), score: z.number().int().min(0).max(1_000_000) })
          .strict()
          .parse(body);
        return reply(writeProgress(p.id, player, applyArcadeScore(readProgress(p.id, player), game, score, localDate())));
      }
      if (method === 'DELETE') {
        localStorage.removeItem(storageKey(p.id, player));
        return reply(readProgress(p.id, player));
      }
    }
  }

  throw new ApiError(404, 'DEMO', 'This hosted page is a demo of the game itself. The Creator runs only in the local app on your computer.');
}
