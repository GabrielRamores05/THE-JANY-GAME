/**
 * Whole-application backup and restore (DEV-009 amended): a consistent SQLite snapshot
 * (VACUUM INTO) plus a copy of the media folder, in data/backups/<name>/.
 * Restore always takes a safety backup of the current state first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../config.ts';
import { HttpError } from '../errors.ts';
import type { AppContext } from '../context.ts';

const NAME_RE = /^backup-\d{8}-\d{6}(?:-[a-z0-9-]{1,40})?$/;

export type BackupInfo = { name: string; createdAt: string; label: string; projects: number; mediaFiles: number; bytes: number };

export class BackupService {
  readonly ctx: AppContext;
  constructor(ctx: AppContext) {
    this.ctx = ctx;
  }

  list(): BackupInfo[] {
    const dir = this.ctx.paths.backupDir;
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((n) => NAME_RE.test(n) && fs.existsSync(path.join(dir, n, 'manifest.json')))
      .map((n) => JSON.parse(fs.readFileSync(path.join(dir, n, 'manifest.json'), 'utf8')) as BackupInfo)
      .sort((a, b) => b.name.localeCompare(a.name));
  }

  create(label = ''): BackupInfo {
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const safeLabel = label.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    let name = `backup-${stamp}${safeLabel ? '-' + safeLabel : ''}`;
    let target = path.join(this.ctx.paths.backupDir, name);
    for (let i = 2; fs.existsSync(target); i++) {
      name = `backup-${stamp}-${safeLabel ? safeLabel + '-' : ''}${i}`;
      target = path.join(this.ctx.paths.backupDir, name);
    }
    fs.mkdirSync(target, { recursive: true });
    const dbCopy = path.join(target, 'giftquest.sqlite');
    this.ctx.db.prepare('VACUUM INTO ?').run(dbCopy);
    const mediaTarget = path.join(target, 'media');
    if (fs.existsSync(this.ctx.paths.mediaDir)) fs.cpSync(this.ctx.paths.mediaDir, mediaTarget, { recursive: true });
    else fs.mkdirSync(mediaTarget);
    const files = walk(mediaTarget);
    const info: BackupInfo = {
      name,
      createdAt: d.toISOString(),
      label: safeLabel,
      projects: (this.ctx.db.prepare('SELECT COUNT(*) n FROM projects').get() as { n: number }).n,
      mediaFiles: files.length,
      bytes: files.reduce((s, f) => s + fs.statSync(f).size, 0) + fs.statSync(dbCopy).size,
    };
    fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify({ ...info, appVersion: APP_VERSION }, null, 2));
    return info;
  }

  restore(name: string): { restored: BackupInfo; safetyBackup: BackupInfo } {
    if (!NAME_RE.test(name)) throw new HttpError(400, 'BAD_NAME', 'Invalid backup name.');
    const src = path.join(this.ctx.paths.backupDir, name);
    const srcDb = path.join(src, 'giftquest.sqlite');
    if (!fs.existsSync(srcDb)) throw new HttpError(404, 'NOT_FOUND', 'Backup not found.');
    const restored = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8')) as BackupInfo;
    const safetyBackup = this.create('before-restore');
    const { dbFile, mediaDir } = this.ctx.paths;
    this.ctx.close();
    try {
      for (const ext of ['', '-wal', '-shm']) fs.rmSync(dbFile + ext, { force: true });
      fs.copyFileSync(srcDb, dbFile);
      const old = mediaDir + '.restoring-old';
      fs.rmSync(old, { recursive: true, force: true });
      if (fs.existsSync(mediaDir)) fs.renameSync(mediaDir, old);
      fs.cpSync(path.join(src, 'media'), mediaDir, { recursive: true });
      fs.rmSync(old, { recursive: true, force: true });
    } finally {
      this.ctx.open();
    }
    return { restored, safetyBackup };
  }
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
