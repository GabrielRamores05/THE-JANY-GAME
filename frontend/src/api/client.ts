/** Typed client for the local GIFTQUEST API (same origin). */
import type { ArcadeGame, Asset, Issue, Progress, Project, ProjectSummary } from '../../../shared/schema.ts';
import { BRAND } from '../../../shared/brand.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const BASE = '/api/v1';

async function call<T>(method: string, url: string, body?: unknown, rev?: number | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined && !(body instanceof FormData)) headers['content-type'] = 'application/json';
  if (rev != null) headers['x-expected-revision'] = String(rev);
  let res: Response;
  try {
    res = await fetch(BASE + url, { method, headers, body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'OFFLINE', `Cannot reach the ${BRAND.productName} app service. Is the launcher window still open?`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new ApiError(res.status, data?.code ?? 'ERROR', data?.message ?? `Request failed (${res.status})`, data?.details);
  return data as T;
}

export type CollectionName = 'characters' | 'rewards' | 'worlds' | 'scenes' | 'greetings';
export type ChapterAction =
  | { type: 'investigate'; worldId: string; hotspotId: string }
  | { type: 'choose'; worldId: string; optionId: string }
  | { type: 'hint'; worldId: string }
  | { type: 'solve'; worldId: string; answer: unknown }
  | { type: 'score'; worldId: string; score: number };

export const api = {
  health: () => call<{ ok: boolean; version: string; projects: number }>('GET', '/health'),
  list: () => call<ProjectSummary[]>('GET', '/projects'),
  startGame: () => call<{ projectId: string | null; chosen: boolean }>('GET', '/start-game'),
  setStartGame: (projectId: string) => call<{ projectId: string; chosen: boolean }>('PUT', '/start-game', { projectId }),
  create: (input: { title: string; celebrantName: string; occasion?: string; birthday?: string | null; deliveryDate?: string | null }) =>
    call<Project>('POST', '/projects', input),
  get: (id: string) => call<Project>('GET', `/projects/${id}`),
  remove: (id: string) => call<void>('DELETE', `/projects/${id}`),
  duplicate: (id: string) => call<Project>('POST', `/projects/${id}/duplicate`),
  saveMeta: (p: Project, meta: Partial<Project>) =>
    call<Project>('PATCH', `/projects/${p.id}`, { title: p.title, subtitle: p.subtitle, edition: p.edition, tagline: p.tagline, status: p.status, settings: p.settings, ...meta }, p.revision),
  saveProfile: (p: Project, profile: Project['profile']) => call<Project>('PUT', `/projects/${p.id}/profile`, profile, p.revision),
  saveFinale: (p: Project, finale: Project['finale']) => call<Project>('PUT', `/projects/${p.id}/finale`, finale, p.revision),
  saveEntity: <T extends { id: string }>(p: Project, coll: CollectionName, entity: T) => call<Project>('PUT', `/projects/${p.id}/${coll}/${entity.id}`, entity, p.revision),
  deleteEntity: (p: Project, coll: CollectionName, id: string) => call<Project>('DELETE', `/projects/${p.id}/${coll}/${id}`, undefined, p.revision),
  reorderWorlds: (p: Project, ids: string[]) => call<Project>('PUT', `/projects/${p.id}/world-order`, { ids }, p.revision),
  validation: (id: string) => call<Issue[]>('GET', `/projects/${id}/validation`),
  snapshot: (id: string, mode: 'play' | 'preview') => call<{ project: Project; issues: Issue[] }>('GET', `/projects/${id}/snapshot?mode=${mode}`),
  uploadAsset: (p: Project, file: File, opts: { characterId?: string; slot?: string; status?: string; rights?: string } = {}) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(opts)) if (v) fd.append(k, v);
    fd.append('expectedRevision', String(p.revision));
    fd.append('file', file);
    return call<{ project: Project; asset: Asset }>('POST', `/projects/${p.id}/assets`, fd);
  },
  updateAsset: (p: Project, aid: string, m: { status?: string; rights?: string }) => call<Project>('PATCH', `/projects/${p.id}/assets/${aid}`, m, p.revision),
  deleteAsset: (p: Project, aid: string) => call<Project>('DELETE', `/projects/${p.id}/assets/${aid}`, undefined, p.revision),
  progress: (id: string, player: string) => call<Progress>('GET', `/projects/${id}/progress/${player}`),
  patchProgress: (id: string, player: string, patch: Partial<Progress>) => call<Progress>('PATCH', `/projects/${id}/progress/${player}`, patch),
  completeWorld: (id: string, player: string, worldId: string) => call<Progress>('POST', `/projects/${id}/progress/${player}/complete`, { worldId }),
  arcadeScore: (id: string, player: string, game: ArcadeGame, score: number) => call<Progress>('POST', `/projects/${id}/progress/${player}/arcade`, { game, score }),
  resetProgress: (id: string, player: string) => call<Progress>('DELETE', `/projects/${id}/progress/${player}`),
  importPackage: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return call<Project>('POST', '/import', fd);
  },
  exportUrl: (id: string) => `${BASE}/projects/${id}/export`,
  backups: () => call<{ name: string; createdAt: string; label: string; projects: number; mediaFiles: number; bytes: number }[]>('GET', '/backups'),
  createBackup: (label: string) => call<{ name: string }>('POST', '/backups', { label }),
  restoreBackup: (name: string) => call<{ restored: { name: string }; safetyBackup: { name: string } }>('POST', `/backups/${name}/restore`),
};

export const assetUrl = (projectId: string) => (aid: string | null | undefined) => (aid ? `${BASE}/projects/${projectId}/assets/${aid}/file` : null);
