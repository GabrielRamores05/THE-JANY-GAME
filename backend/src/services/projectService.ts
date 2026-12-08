/**
 * Project application service: every write is validated with the shared schema, guarded by the
 * project revision (stale writes rejected) and committed in one SQLite transaction.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import { tx } from '../db/database.ts';
import { HttpError } from '../errors.ts';
import { ProjectRepository, NotFoundError, extOf } from '../repositories/projectRepository.ts';
import { FileStore, checkLimit, sha256, sniff } from '../storage/fileStore.ts';
import {
  CHARACTER_SLOTS,
  PLAYER_IDS,
  SLOT_KIND,
  ASSET_STATUSES,
  zCharacter,
  zFinale,
  zGreeting,
  zId,
  zProfile,
  zProgress,
  ARCADE_GAMES,
  zProjectMeta,
  zReward,
  zScene,
  zWorld,
  type Asset,
  type Progress,
  type Project,
  type ProjectSummary,
} from '../../../shared/schema.ts';
import { toPlayableSnapshot, validateProject } from '../../../shared/validate.ts';
import { applyWorldCompletion, isWorldUnlocked } from '../../../shared/progress.ts';
import { applyArcadeScore, localDate } from '../../../shared/daily.ts';
import { chapterReadyForPuzzle, checkPuzzleAnswer, emptyChapterProgress } from '../../../shared/chapter.ts';
import { blankProject, type NewProjectInput } from '../../../shared/templates.ts';

export const COLLECTIONS = {
  characters: { schema: zCharacter, upsert: 'upsertCharacter', del: 'deleteCharacter' },
  rewards: { schema: zReward, upsert: 'upsertReward', del: 'deleteReward' },
  worlds: { schema: zWorld, upsert: 'upsertWorld', del: 'deleteWorld' },
  scenes: { schema: zScene, upsert: 'upsertScene', del: 'deleteScene' },
  greetings: { schema: zGreeting, upsert: 'upsertGreeting', del: 'deleteGreeting' },
} as const;
export type CollectionName = keyof typeof COLLECTIONS;

const zNewProject = z.object({
  title: z.string().trim().min(1).max(120),
  celebrantName: z.string().trim().max(80).default(''),
  occasion: z.string().trim().max(80).optional(),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const zChapterAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('investigate'), worldId: zId, hotspotId: zId }),
  z.object({ type: z.literal('choose'), worldId: zId, optionId: zId }),
  z.object({ type: z.literal('hint'), worldId: zId }),
  z.object({ type: z.literal('solve'), worldId: zId, answer: z.unknown() }),
  z.object({ type: z.literal('score'), worldId: zId, score: z.number().int().min(0).max(100000) }),
]);

export class ProjectService {
  readonly repo: ProjectRepository;
  readonly files: FileStore;
  constructor(repo: ProjectRepository, files: FileStore) {
    this.repo = repo;
    this.files = files;
  }

  get(id: string): Project {
    const p = this.repo.load(id);
    if (!p) throw new NotFoundError(`Project not found`);
    return p;
  }

  list(): ProjectSummary[] {
    return this.repo.listIds().map(({ id }) => {
      const p = this.get(id);
      const issues = validateProject(p);
      const hero = p.characters.find((c) => c.id === p.settings.heroCharacterId);
      return {
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        celebrantName: p.profile.celebrantName,
        occasion: p.profile.occasion,
        birthday: p.profile.birthday,
        deliveryDate: p.profile.deliveryDate,
        status: p.status,
        revision: p.revision,
        updatedAt: p.updatedAt,
        counts: { characters: p.characters.length, worlds: p.worlds.length, assets: p.assets.length, greetings: p.greetings.length },
        issues: { errors: issues.filter((i) => i.severity === 'error').length, warnings: issues.filter((i) => i.severity === 'warning').length },
        heroPortraitAssetId: hero?.assets.portrait ?? hero?.assets.photo ?? null,
      };
    });
  }

  create(input: unknown): Project {
    const data = zNewProject.parse(input) as NewProjectInput;
    const p = blankProject(crypto.randomUUID(), data, new Date().toISOString());
    this.repo.insertAggregate(p);
    return this.get(p.id);
  }

  delete(id: string) {
    this.get(id);
    tx(this.repo.db, () => this.repo.deleteProject(id));
    this.files.removeProject(id);
  }

  updateMeta(id: string, body: unknown, expected?: number | null): Project {
    const meta = zProjectMeta.parse(body);
    return this.write(id, expected, () => this.repo.saveMeta(id, meta));
  }

  saveProfile(id: string, body: unknown, expected?: number | null): Project {
    const profile = zProfile.parse(body);
    return this.write(id, expected, () => this.repo.saveProfile(id, profile));
  }

  saveFinale(id: string, body: unknown, expected?: number | null): Project {
    const finale = zFinale.parse(body);
    return this.write(id, expected, () => this.repo.saveFinale(id, finale));
  }

  saveEntity(id: string, coll: CollectionName, entityId: string, body: unknown, expected?: number | null): Project {
    const def = COLLECTIONS[coll];
    const entity = def.schema.parse(body) as any;
    if (entity.id !== entityId) throw new HttpError(400, 'ID_MISMATCH', 'IDs are permanent and cannot be changed.');
    return this.write(id, expected, () => {
      if (coll === 'characters' && entity.isHero) {
        // Exactly one hero: keep settings in sync.
        const p = this.get(id);
        for (const c of p.characters) if (c.isHero && c.id !== entity.id) this.repo.upsertCharacter(id, { ...c, isHero: false });
        this.repo.saveMeta(id, { ...p, settings: { ...p.settings, heroCharacterId: entity.id } });
      }
      (this.repo as any)[def.upsert](id, entity);
    });
  }

  deleteEntity(id: string, coll: CollectionName, entityId: string, expected?: number | null): Project {
    const def = COLLECTIONS[coll];
    return this.write(id, expected, () => {
      const n = (this.repo as any)[def.del](id, entityId);
      if (!n) throw new NotFoundError('Item not found');
      if (coll === 'worlds') this.repo.compactWorldOrder(id);
    });
  }

  reorderWorlds(id: string, ids: unknown, expected?: number | null): Project {
    const list = z.array(zId).parse(ids);
    const p = this.get(id);
    const current = new Set(p.worlds.map((w) => w.id));
    if (list.length !== current.size || !list.every((x) => current.has(x))) throw new HttpError(422, 'VALIDATION', 'Reorder list must contain every world exactly once.');
    return this.write(id, expected, () => this.repo.reorderWorlds(id, list));
  }

  /** Run a mutation + revision bump atomically, then re-validate the full aggregate. */
  private write(id: string, expected: number | null | undefined, fn: () => void): Project {
    tx(this.repo.db, () => {
      this.repo.bumpRevision(id, expected);
      fn();
    });
    return this.get(id);
  }

  validate(id: string) {
    return validateProject(this.get(id));
  }

  snapshot(id: string, mode: 'play' | 'preview') {
    const p = this.get(id);
    const issues = validateProject(p);
    return { project: toPlayableSnapshot(p, mode), issues };
  }

  // ---------------- assets ----------------
  addAsset(
    id: string,
    file: { data: Uint8Array; filename: string },
    opts: { status?: string; rights?: string; attach?: { characterId: string; slot: string } | null },
    expected?: number | null,
  ): { project: Project; asset: Asset } {
    this.get(id);
    const kind = sniff(file.data);
    if (!kind) throw new HttpError(415, 'UNSUPPORTED_FILE', 'Unsupported file type. Use PNG, JPEG, WebP, GIF, MP3, OGG, WAV, M4A, MP4 or WebM.');
    const tooBig = checkLimit(kind.kind, file.data.byteLength);
    if (tooBig) throw new HttpError(413, 'TOO_LARGE', tooBig);
    const status = z.enum(ASSET_STATUSES).catch('submitted').parse(opts.status ?? 'submitted');
    const asset: Asset = {
      id: crypto.randomUUID(),
      kind: kind.kind,
      mime: kind.mime,
      bytes: file.data.byteLength,
      sha256: sha256(file.data),
      originalName: file.filename.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 255),
      status,
      rights: (opts.rights ?? '').slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    let attach = opts.attach;
    if (attach) {
      if (!(CHARACTER_SLOTS as readonly string[]).includes(attach.slot)) throw new HttpError(422, 'VALIDATION', 'Unknown character slot.');
      const want = SLOT_KIND[attach.slot as keyof typeof SLOT_KIND];
      if (want !== kind.kind) throw new HttpError(422, 'WRONG_KIND', `The ${attach.slot} slot needs a ${want} file, but this is ${kind.kind === 'image' ? 'an' : 'a'} ${kind.kind}.`);
    }
    const rel = this.files.relPath(id, asset.id, extOf(kind.mime));
    this.files.write(rel, file.data);
    try {
      const project = this.write(id, expected, () => {
        this.repo.insertAsset(id, asset, rel);
        if (attach) {
          const p = this.get(id);
          const c = p.characters.find((x) => x.id === attach!.characterId);
          if (!c) throw new NotFoundError('Character not found');
          this.repo.upsertCharacter(id, { ...c, assets: { ...c.assets, [attach.slot]: asset.id } });
        }
      });
      return { project, asset };
    } catch (e) {
      this.files.remove(rel);
      throw e;
    }
  }

  updateAsset(id: string, aid: string, body: unknown, expected?: number | null): Project {
    const m = z.object({ status: z.enum(ASSET_STATUSES).optional(), rights: z.string().max(500).optional() }).parse(body);
    return this.write(id, expected, () => this.repo.updateAssetMeta(id, aid, m));
  }

  deleteAsset(id: string, aid: string, expected?: number | null): Project {
    const row = this.repo.assetStoragePath(id, aid);
    if (!row) throw new NotFoundError('Asset not found');
    const p = this.write(id, expected, () => this.repo.deleteAsset(id, aid)); // FK blocks deletion of in-use assets
    this.files.remove(row.storage_path);
    return p;
  }

  assetFile(id: string, aid: string): { path: string; mime: string; bytes: number } {
    const row = this.repo.assetStoragePath(id, aid);
    if (!row) throw new NotFoundError('Asset not found');
    const abs = this.files.abs(row.storage_path);
    if (!this.files.exists(row.storage_path)) throw new NotFoundError('Asset file is missing on disk');
    return { path: abs, mime: row.mime, bytes: row.bytes };
  }

  // ---------------- progress ----------------
  getProgress(id: string, player: string): Progress {
    this.get(id);
    return this.repo.getProgress(id, zId.parse(player));
  }

  /** Persist one validated investigation/choice/puzzle action without trusting arbitrary progress patches. */
  chapterAction(id: string, player: string, body: unknown): Progress {
    const action = zChapterAction.parse(body);
    const p = this.get(id);
    const world = p.worlds.find((w) => w.id === action.worldId);
    if (!world?.chapter) throw new HttpError(404, 'CHAPTER_NOT_FOUND', 'This world has no cinematic chapter.');
    const chapter = world.chapter;
    return tx(this.repo.db, () => {
      const cur = this.repo.getProgress(id, player);
      if (player !== PLAYER_IDS.preview && !isWorldUnlocked(cur, p, world.id) && !cur.completedWorldIds.includes(world.id)) throw new HttpError(409, 'LOCKED', 'That world is not unlocked yet.');
      const before = cur.chapters[world.id] ?? emptyChapterProgress();
      let state = before;
      if (action.type === 'investigate') {
        if (!chapter.hotspots.some((h) => h.id === action.hotspotId)) throw new HttpError(422, 'UNKNOWN_HOTSPOT', 'That investigation point does not exist.');
        state = { ...before, investigatedIds: [...new Set([...before.investigatedIds, action.hotspotId])] };
      } else if (action.type === 'choose') {
        const option = chapter.choice.options.find((o) => o.id === action.optionId);
        if (!option) throw new HttpError(422, 'UNKNOWN_CHOICE', 'That dialogue choice does not exist.');
        state = { ...before, choiceId: option.id, choiceTags: option.tags };
      } else if (action.type === 'hint') {
        state = { ...before, hintsUsed: Math.min(chapter.puzzle.hints.length, before.hintsUsed + 1) };
      } else if (action.type === 'solve') {
        if (!chapterReadyForPuzzle(chapter, before)) throw new HttpError(409, 'CHAPTER_NOT_READY', 'Finish the required investigation and conversation first.');
        const verdict = checkPuzzleAnswer(chapter.puzzle, action.answer);
        if (!verdict.ok) throw new HttpError(422, 'WRONG_ANSWER', 'That solution does not fit the evidence yet. Review the clues or try a hint.');
        state = { ...before, puzzleSolved: true, puzzleTags: verdict.tags, puzzleLines: verdict.futureLines };
      } else {
        if (!before.puzzleSolved || chapter.puzzle.challengeSeconds == null) throw new HttpError(409, 'CHALLENGE_LOCKED', 'Complete the story puzzle before scoring a challenge replay.');
        state = { ...before, bestScore: Math.max(before.bestScore ?? 0, action.score) };
      }
      return this.repo.putProgress(id, player, { ...cur, chapters: { ...cur.chapters, [world.id]: state } });
    });
  }

  completeWorld(id: string, player: string, worldId: string): Progress {
    const p = this.get(id);
    return tx(this.repo.db, () => {
      const cur = this.repo.getProgress(id, player);
      // Preview (test progress) may complete worlds in any order — testers jump straight to a world (TST-01).
      // The real player keeps the unlock order.
      if (player !== PLAYER_IDS.preview && !isWorldUnlocked(cur, p, worldId) && !cur.completedWorldIds.includes(worldId))
        throw new HttpError(409, 'LOCKED', 'That world is not unlocked yet.');
      const world = p.worlds.find((w) => w.id === worldId);
      if (world?.chapter && player !== PLAYER_IDS.preview && !cur.chapters[worldId]?.puzzleSolved) throw new HttpError(409, 'CHAPTER_INCOMPLETE', 'Restore this chapter’s message fragment before claiming its key.');
      return this.repo.putProgress(id, player, applyWorldCompletion(cur, p, worldId));
    });
  }

  updateProgress(id: string, player: string, patch: unknown): Progress {
    this.get(id);
    const allowed = z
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
      .strict()
      .parse(patch);
    return tx(this.repo.db, () => {
      const cur = this.repo.getProgress(id, player);
      return this.repo.putProgress(id, player, zProgress.parse({ ...cur, ...allowed }));
    });
  }

  /** ARC-01: record an arcade score; the server keeps the best. */
  arcadeScore(id: string, player: string, body: unknown): Progress {
    this.get(id);
    const { game, score } = z.object({ game: z.enum(ARCADE_GAMES), score: z.number().int().min(0).max(1_000_000) }).strict().parse(body);
    return tx(this.repo.db, () => {
      const cur = this.repo.getProgress(id, player);
      return this.repo.putProgress(id, player, applyArcadeScore(cur, game, score, localDate()));
    });
  }

  resetProgress(id: string, player: string) {
    this.get(id);
    this.repo.deleteProgress(id, player);
    return this.repo.getProgress(id, player);
  }

  static isPlayer(p: string) {
    return p === PLAYER_IDS.play || p === PLAYER_IDS.preview;
  }
}
