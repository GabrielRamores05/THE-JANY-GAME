/**
 * SQLite repository for GIFTQUEST projects. The authoritative persistent store (DEV-015).
 * Maps between normalized tables and the shared Project aggregate (shared/schema.ts).
 * A future PostgreSQL implementation can provide the same methods.
 */
import type { Db } from '../db/database.ts';
import { tx } from '../db/database.ts';
import {
  SCHEMA_VERSION,
  zCharacter,
  zChapter,
  zFinale,
  zGameSettings,
  zProfile,
  zProgress,
  zTheme,
  type Asset,
  type Character,
  type Finale,
  type Greeting,
  type Profile,
  type Progress,
  type Project,
  type ProjectMeta,
  type Reward,
  type Scene,
  type World,
} from '../../../shared/schema.ts';

type Row = Record<string, any>;
const j = (s: string | null | undefined, fallback: unknown) => {
  if (!s) return fallback;
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
};
const b = (v: boolean) => (v ? 1 : 0);
const now = () => new Date().toISOString();

export class ConflictError extends Error {
  readonly current: number;
  constructor(current: number) {
    super(`The project was changed elsewhere (current revision ${current}). Reload to continue.`);
    this.current = current;
  }
}
export class NotFoundError extends Error {}

export class ProjectRepository {
  readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }

  // ---------------- projects ----------------
  listIds(): { id: string; updated_at: string }[] {
    return this.db.prepare('SELECT id, updated_at FROM projects ORDER BY updated_at DESC').all() as any;
  }

  exists(id: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM projects WHERE id = ?').get(id);
  }

  revision(id: string): number {
    const r = this.db.prepare('SELECT revision FROM projects WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFoundError(`Project ${id} not found`);
    return r.revision;
  }

  /** Optimistic concurrency: reject stale writes, then increment the revision. */
  bumpRevision(id: string, expected?: number | null): number {
    const current = this.revision(id);
    if (expected != null && expected !== current) throw new ConflictError(current);
    this.db.prepare('UPDATE projects SET revision = revision + 1, updated_at = ? WHERE id = ?').run(now(), id);
    return current + 1;
  }

  load(id: string): Project | null {
    const p = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Row | undefined;
    if (!p) return null;
    const meta = j(p.meta, {});
    const prof = this.db.prepare('SELECT * FROM celebrant_profiles WHERE project_id = ?').get(id) as Row | undefined;
    const profile: Profile = zProfile.parse({
      celebrantName: prof?.celebrant_name ?? '',
      nickname: prof?.nickname ?? '',
      age: prof?.age ?? null,
      occasion: prof?.occasion ?? '',
      birthday: prof?.birthday ?? null,
      deliveryDate: prof?.delivery_date ?? null,
      dna: j(prof?.dna, {}),
    });

    const assets: Asset[] = (this.db.prepare('SELECT * FROM assets WHERE project_id = ? ORDER BY created_at').all(id) as Row[]).map((r) => ({
      id: r.id,
      kind: r.kind,
      mime: r.mime,
      bytes: r.bytes,
      sha256: r.sha256,
      originalName: r.original_name,
      status: r.status,
      rights: r.rights,
      createdAt: r.created_at,
    }));

    const slots = new Map<string, Record<string, string>>();
    for (const r of this.db.prepare('SELECT * FROM character_assets WHERE project_id = ?').all(id) as Row[]) {
      const m = slots.get(r.character_id) ?? {};
      m[r.slot] = r.asset_id;
      slots.set(r.character_id, m);
    }
    const characters: Character[] = (this.db.prepare('SELECT * FROM characters WHERE project_id = ? ORDER BY sort_order, id').all(id) as Row[]).map((r) => ({
      id: r.id,
      name: r.name,
      species: r.species,
      relationship: r.relationship,
      role: r.role,
      description: r.description,
      permission: r.permission,
      isHero: !!r.is_hero,
      sortOrder: r.sort_order,
      color: r.color,
      look: zCharacter.shape.look.parse(j(r.look, {})),
      assets: slots.get(r.id) ?? {},
    }));

    const rewards: Reward[] = (this.db.prepare('SELECT * FROM rewards WHERE project_id = ? ORDER BY sort_order, id').all(id) as Row[]).map((r) => ({
      id: r.id,
      label: r.label,
      quality: r.quality,
      isKey: !!r.is_key,
      color: r.color,
      iconAssetId: r.icon_asset_id,
      sortOrder: r.sort_order,
    }));

    const challenges = new Map<string, Row>();
    for (const c of this.db.prepare('SELECT * FROM challenges WHERE project_id = ?').all(id) as Row[]) challenges.set(c.world_id, c);
    const worlds: World[] = (this.db.prepare('SELECT * FROM worlds WHERE project_id = ? ORDER BY sort_order').all(id) as Row[]).map((r) => {
      const c = challenges.get(r.id)!;
      return {
        id: r.id,
        sortOrder: r.sort_order,
        title: r.title,
        subtitle: r.subtitle,
        dnaLink: r.dna_link,
        theme: zTheme.parse(j(r.theme, {})),
        backgroundAssetId: r.background_asset_id,
        musicAssetId: r.music_asset_id,
        cast: j(r.cast_members, []),
        challenge: { id: c.id, title: c.title, objective: c.objective, config: j(c.config, {}), rewardId: c.reward_id, risk: { timeLimitSec: null, lives: null, ...j(c.risk, {}) } },
        chapter: r.chapter ? zChapter.parse(j(r.chapter, null)) : null,
      };
    });

    const lines = new Map<string, Scene['lines']>();
    for (const d of this.db.prepare('SELECT * FROM dialogues WHERE project_id = ? ORDER BY sort_order').all(id) as Row[]) {
      const arr = lines.get(d.scene_id) ?? [];
      arr.push({ id: d.id, speakerId: d.speaker_id, text: d.text, kind: d.kind, approved: !!d.approved, audioAssetId: d.audio_asset_id });
      lines.set(d.scene_id, arr);
    }
    const scenes: Scene[] = (this.db.prepare('SELECT * FROM scenes WHERE project_id = ? ORDER BY sort_order, id').all(id) as Row[]).map((r) => ({
      id: r.id,
      title: r.title,
      placement: r.placement,
      worldId: r.world_id,
      sortOrder: r.sort_order,
      lines: lines.get(r.id) ?? [],
    }));

    const greetings: Greeting[] = (this.db.prepare('SELECT * FROM greetings WHERE project_id = ? ORDER BY sort_order, id').all(id) as Row[]).map((r) => ({
      id: r.id,
      fromCharacterId: r.from_character_id,
      fromName: r.from_name,
      text: r.text,
      mediaAssetId: r.media_asset_id,
      approved: !!r.approved,
      isSample: !!r.is_sample,
      sortOrder: r.sort_order,
    }));

    const fr = this.db.prepare('SELECT * FROM finales WHERE project_id = ?').get(id) as Row | undefined;
    const finale: Finale = zFinale.parse({
      ...j(fr?.config, {}),
      title: fr?.title ?? 'The Grand Finale',
      narratorLine: fr?.narrator_line ?? '',
      birthdayMessage: fr?.birthday_message ?? '',
    });

    return {
      schemaVersion: SCHEMA_VERSION,
      id: p.id,
      title: p.title,
      subtitle: meta.subtitle ?? '',
      edition: meta.edition ?? '',
      tagline: meta.tagline ?? '',
      status: p.status,
      settings: zGameSettings.parse(meta.settings ?? {}),
      revision: p.revision,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      profile,
      characters,
      assets,
      rewards,
      worlds,
      scenes,
      greetings,
      finale,
    };
  }

  /** Insert a complete, already-validated aggregate as a new project (create / import / duplicate). */
  insertAggregate(p: Project): void {
    tx(this.db, () => {
      this.db
        .prepare('INSERT INTO projects (id, title, status, schema_version, revision, meta, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(p.id, p.title, p.status, SCHEMA_VERSION, p.revision, JSON.stringify(metaOf(p)), p.createdAt, p.updatedAt);
      this.saveProfile(p.id, p.profile);
      for (const a of p.assets) this.insertAsset(p.id, a, `${p.id}/${a.id}.${extOf(a.mime)}`);
      for (const c of p.characters) this.upsertCharacter(p.id, c);
      for (const r of p.rewards) this.upsertReward(p.id, r);
      for (const w of p.worlds) this.upsertWorld(p.id, w);
      for (const s of p.scenes) this.upsertScene(p.id, s);
      for (const g of p.greetings) this.upsertGreeting(p.id, g);
      this.saveFinale(p.id, p.finale);
    });
  }

  saveMeta(id: string, m: ProjectMeta) {
    this.db.prepare('UPDATE projects SET title = ?, status = ?, meta = ? WHERE id = ?').run(m.title, m.status, JSON.stringify(metaOf(m)), id);
  }

  deleteProject(id: string) {
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  }

  saveProfile(pid: string, p: Profile) {
    this.db
      .prepare(
        `INSERT INTO celebrant_profiles (project_id, celebrant_name, nickname, age, occasion, birthday, delivery_date, dna)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET celebrant_name=excluded.celebrant_name, nickname=excluded.nickname, age=excluded.age,
           occasion=excluded.occasion, birthday=excluded.birthday, delivery_date=excluded.delivery_date, dna=excluded.dna`,
      )
      .run(pid, p.celebrantName, p.nickname, p.age, p.occasion, p.birthday, p.deliveryDate, JSON.stringify(p.dna));
  }

  saveFinale(pid: string, f: Finale) {
    const { title, narratorLine, birthdayMessage, ...config } = f;
    this.db
      .prepare(
        `INSERT INTO finales (project_id, title, narrator_line, birthday_message, config) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET title=excluded.title, narrator_line=excluded.narrator_line,
           birthday_message=excluded.birthday_message, config=excluded.config`,
      )
      .run(pid, title, narratorLine, birthdayMessage, JSON.stringify(config));
  }

  // ---------------- assets ----------------
  insertAsset(pid: string, a: Asset, storagePath: string) {
    this.db
      .prepare(
        `INSERT INTO assets (project_id, id, kind, mime, bytes, sha256, storage_path, original_name, status, rights, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(pid, a.id, a.kind, a.mime, a.bytes, a.sha256, storagePath, a.originalName, a.status, a.rights, a.createdAt);
  }

  updateAssetMeta(pid: string, aid: string, m: { status?: string; rights?: string }) {
    const r = this.db
      .prepare('UPDATE assets SET status = COALESCE(?, status), rights = COALESCE(?, rights) WHERE project_id = ? AND id = ?')
      .run(m.status ?? null, m.rights ?? null, pid, aid);
    if (r.changes === 0) throw new NotFoundError('Asset not found');
  }

  assetStoragePath(pid: string, aid: string): { storage_path: string; mime: string; bytes: number; sha256: string } | undefined {
    return this.db.prepare('SELECT storage_path, mime, bytes, sha256 FROM assets WHERE project_id = ? AND id = ?').get(pid, aid) as any;
  }

  allAssetPaths(pid: string): { id: string; storage_path: string; mime: string; sha256: string; bytes: number }[] {
    return this.db.prepare('SELECT id, storage_path, mime, sha256, bytes FROM assets WHERE project_id = ?').all(pid) as any;
  }

  deleteAsset(pid: string, aid: string) {
    this.db.prepare('DELETE FROM assets WHERE project_id = ? AND id = ?').run(pid, aid);
  }

  // ---------------- characters ----------------
  upsertCharacter(pid: string, c: Character) {
    tx(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO characters (project_id, id, name, species, relationship, role, description, permission, is_hero, sort_order, color, look)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id, id) DO UPDATE SET name=excluded.name, species=excluded.species, relationship=excluded.relationship,
             role=excluded.role, description=excluded.description, permission=excluded.permission, is_hero=excluded.is_hero,
             sort_order=excluded.sort_order, color=excluded.color, look=excluded.look`,
        )
        .run(pid, c.id, c.name, c.species, c.relationship, c.role, c.description, c.permission, b(c.isHero), c.sortOrder, c.color, JSON.stringify(c.look ?? {}));
      this.db.prepare('DELETE FROM character_assets WHERE project_id = ? AND character_id = ?').run(pid, c.id);
      const ins = this.db.prepare('INSERT INTO character_assets (project_id, character_id, slot, asset_id) VALUES (?, ?, ?, ?)');
      for (const [slot, aid] of Object.entries(c.assets)) if (aid) ins.run(pid, c.id, slot, aid);
    });
  }
  deleteCharacter(pid: string, id: string) {
    return this.db.prepare('DELETE FROM characters WHERE project_id = ? AND id = ?').run(pid, id).changes;
  }

  // ---------------- rewards ----------------
  upsertReward(pid: string, r: Reward) {
    this.db
      .prepare(
        `INSERT INTO rewards (project_id, id, label, quality, is_key, color, icon_asset_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id, id) DO UPDATE SET label=excluded.label, quality=excluded.quality, is_key=excluded.is_key,
           color=excluded.color, icon_asset_id=excluded.icon_asset_id, sort_order=excluded.sort_order`,
      )
      .run(pid, r.id, r.label, r.quality, b(r.isKey), r.color, r.iconAssetId, r.sortOrder);
  }
  deleteReward(pid: string, id: string) {
    return this.db.prepare('DELETE FROM rewards WHERE project_id = ? AND id = ?').run(pid, id).changes;
  }

  // ---------------- worlds + challenge ----------------
  upsertWorld(pid: string, w: World) {
    tx(this.db, () => {
      // Inserting at an occupied position shifts that world and the ones after it down by one.
      const holder = this.db.prepare('SELECT id FROM worlds WHERE project_id = ? AND sort_order = ? AND id <> ?').get(pid, w.sortOrder, w.id) as Row | undefined;
      if (holder) {
        this.db.prepare('UPDATE worlds SET sort_order = -(sort_order + 1) WHERE project_id = ? AND sort_order >= ? AND id <> ?').run(pid, w.sortOrder, w.id);
        this.db.prepare('UPDATE worlds SET sort_order = -sort_order WHERE project_id = ? AND sort_order < 0').run(pid);
      }
      this.db
        .prepare(
          `INSERT INTO worlds (project_id, id, sort_order, title, subtitle, dna_link, theme, background_asset_id, music_asset_id, cast_members, chapter)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id, id) DO UPDATE SET sort_order=excluded.sort_order, title=excluded.title, subtitle=excluded.subtitle,
             dna_link=excluded.dna_link, theme=excluded.theme, background_asset_id=excluded.background_asset_id,
             music_asset_id=excluded.music_asset_id, cast_members=excluded.cast_members, chapter=excluded.chapter`,
        )
        .run(pid, w.id, w.sortOrder, w.title, w.subtitle, w.dnaLink, JSON.stringify(w.theme), w.backgroundAssetId, w.musicAssetId, JSON.stringify(w.cast), w.chapter ? JSON.stringify(w.chapter) : null);
      const c = w.challenge;
      this.db.prepare('DELETE FROM challenges WHERE project_id = ? AND world_id = ? AND id <> ?').run(pid, w.id, c.id);
      this.db
        .prepare(
          `INSERT INTO challenges (project_id, id, world_id, title, objective, mechanic, target, config, reward_id, risk) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id, id) DO UPDATE SET world_id=excluded.world_id, title=excluded.title, objective=excluded.objective,
             mechanic=excluded.mechanic, target=excluded.target, config=excluded.config, reward_id=excluded.reward_id, risk=excluded.risk`,
        )
        .run(pid, c.id, w.id, c.title, c.objective, c.config.mechanic, challengeTarget(w), JSON.stringify(c.config), c.rewardId, JSON.stringify(c.risk ?? {}));
      if (holder) this.compactWorldOrder(pid);
    });
  }
  /** Renumber worlds 1..n keeping their relative order. */
  compactWorldOrder(pid: string) {
    const rows = this.db.prepare('SELECT id FROM worlds WHERE project_id = ? ORDER BY sort_order').all(pid) as Row[];
    const up = this.db.prepare('UPDATE worlds SET sort_order = ? WHERE project_id = ? AND id = ?');
    rows.forEach((r, i) => up.run(-(i + 1), pid, r.id));
    rows.forEach((r, i) => up.run(i + 1, pid, r.id));
  }
  reorderWorlds(pid: string, ids: string[]) {
    tx(this.db, () => {
      const up = this.db.prepare('UPDATE worlds SET sort_order = ? WHERE project_id = ? AND id = ?');
      ids.forEach((id, i) => up.run(-(i + 1), pid, id));
      ids.forEach((id, i) => up.run(i + 1, pid, id));
    });
  }
  deleteWorld(pid: string, id: string) {
    return this.db.prepare('DELETE FROM worlds WHERE project_id = ? AND id = ?').run(pid, id).changes;
  }

  // ---------------- scenes + dialogue lines ----------------
  upsertScene(pid: string, s: Scene) {
    tx(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO scenes (project_id, id, title, placement, world_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id, id) DO UPDATE SET title=excluded.title, placement=excluded.placement, world_id=excluded.world_id, sort_order=excluded.sort_order`,
        )
        .run(pid, s.id, s.title, s.placement, s.worldId, s.sortOrder);
      this.db.prepare('DELETE FROM dialogues WHERE project_id = ? AND scene_id = ?').run(pid, s.id);
      const ins = this.db.prepare(
        'INSERT INTO dialogues (project_id, id, scene_id, sort_order, speaker_id, text, kind, approved, audio_asset_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      );
      s.lines.forEach((l, i) => ins.run(pid, l.id, s.id, i, l.speakerId, l.text, l.kind, b(l.approved), l.audioAssetId));
    });
  }
  deleteScene(pid: string, id: string) {
    return this.db.prepare('DELETE FROM scenes WHERE project_id = ? AND id = ?').run(pid, id).changes;
  }

  // ---------------- greetings ----------------
  upsertGreeting(pid: string, g: Greeting) {
    this.db
      .prepare(
        `INSERT INTO greetings (project_id, id, from_character_id, from_name, text, media_asset_id, approved, is_sample, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id, id) DO UPDATE SET from_character_id=excluded.from_character_id, from_name=excluded.from_name, text=excluded.text,
           media_asset_id=excluded.media_asset_id, approved=excluded.approved, is_sample=excluded.is_sample, sort_order=excluded.sort_order`,
      )
      .run(pid, g.id, g.fromCharacterId, g.fromName, g.text, g.mediaAssetId, b(g.approved), b(g.isSample), g.sortOrder);
  }
  deleteGreeting(pid: string, id: string) {
    return this.db.prepare('DELETE FROM greetings WHERE project_id = ? AND id = ?').run(pid, id).changes;
  }

  // ---------------- progress ----------------
  getProgress(pid: string, player: string): Progress {
    const r = this.db.prepare('SELECT data FROM progress WHERE project_id = ? AND player_id = ?').get(pid, player) as Row | undefined;
    return zProgress.parse(j(r?.data, {}));
  }
  allProgress(pid: string): { playerId: string; data: Progress }[] {
    return (this.db.prepare('SELECT player_id, data FROM progress WHERE project_id = ?').all(pid) as Row[]).map((r) => ({
      playerId: r.player_id,
      data: zProgress.parse(j(r.data, {})),
    }));
  }
  putProgress(pid: string, player: string, p: Progress): Progress {
    const data = { ...p, updatedAt: now() };
    this.db
      .prepare(
        `INSERT INTO progress (project_id, player_id, data, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id, player_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`,
      )
      .run(pid, player, JSON.stringify(data), data.updatedAt);
    return data;
  }
  deleteProgress(pid: string, player: string) {
    this.db.prepare('DELETE FROM progress WHERE project_id = ? AND player_id = ?').run(pid, player);
  }

  // ---------------- app settings ----------------
  getSetting<T>(key: string, fallback: T): T {
    const r = this.db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as Row | undefined;
    return r ? (j(r.value, fallback) as T) : fallback;
  }
  setSetting(key: string, value: unknown) {
    this.db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
  }
}

function metaOf(m: Pick<ProjectMeta, 'subtitle' | 'edition' | 'tagline' | 'settings'>) {
  return { subtitle: m.subtitle, edition: m.edition, tagline: m.tagline, settings: m.settings };
}

export function challengeTarget(w: World): number {
  const c = w.challenge.config;
  switch (c.mechanic) {
    case 'collect':
      return c.items.length;
    case 'rescue':
      return c.characterIds.length;
    case 'catch':
      return c.target;
    case 'match':
      return c.pairs.length;
    case 'order':
      return c.steps.length;
    default:
      return 1;
  }
}

export function extOf(mime: string): string {
  const map: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/mp4': 'm4a',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  };
  return map[mime] ?? 'bin';
}
