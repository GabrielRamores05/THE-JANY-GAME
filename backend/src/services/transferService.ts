/**
 * Personal-content transfer pack (owner instruction 2026-12-04, DEV-016).
 *
 * Moves EVERYTHING personal from one PC to another without git: a consistent SQLite snapshot,
 * all media files and the gitignored private/ folder, with a SHA-256 manifest.
 * Optional passphrase encryption: AES-256-GCM, key = scrypt(passphrase, random salt). Node built-ins only.
 *
 * Import never merges: it takes a safety backup of the current state (incl. private/), then restores
 * the pack through the same tested path as a normal backup restore.
 */
import { BRAND } from '../../../shared/brand.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync, zipSync, type Zippable } from 'fflate';
import { APP_VERSION, REPO_ROOT } from '../config.ts';
import { HttpError } from '../errors.ts';
import type { AppContext } from '../context.ts';

export const TRANSFER_FORMAT = 'giftquest.transfer';
export const TRANSFER_EXT = '.gqtransfer';
const MAGIC = Buffer.from('GQENC1\n');
const MAX_PACK = 2 * 1024 * 1024 * 1024; // 2 GB hard ceiling

type Entry = { path: string; sha256: string; bytes: number };
type TransferManifest = { format: string; version: 1; createdAt: string; appVersion: string; backupName: string; projects: number; files: Entry[] };

const ALLOWED = [
  /^backup\/giftquest\.sqlite$/,
  /^backup\/manifest\.json$/,
  /^backup\/media\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}\.[a-z0-9]{2,5}$/,
  /^private\/(?:[A-Za-z0-9][A-Za-z0-9._ -]{0,100}\/){0,6}[A-Za-z0-9][A-Za-z0-9._ -]{0,100}$/,
];
const allowed = (p: string) => !p.includes('..') && !p.includes('\\') && ALLOWED.some((r) => r.test(p));
const sha = (b: Uint8Array) => crypto.createHash('sha256').update(b).digest('hex');

function walk(dir: string, base = dir): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });
}

export function encrypt(data: Uint8Array, passphrase: string): Buffer {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}

export function isEncrypted(data: Uint8Array) {
  return Buffer.from(data.subarray(0, MAGIC.length)).equals(MAGIC);
}

export function decrypt(data: Uint8Array, passphrase: string): Buffer {
  const b = Buffer.from(data);
  let o = MAGIC.length;
  const salt = b.subarray(o, (o += 16));
  const iv = b.subarray(o, (o += 12));
  const tag = b.subarray(o, (o += 16));
  const key = crypto.scryptSync(passphrase, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  try {
    return Buffer.concat([d.update(b.subarray(o)), d.final()]);
  } catch {
    throw new HttpError(400, 'WRONG_PASSPHRASE', 'The passphrase is wrong, or the transfer file is damaged.');
  }
}

export class TransferService {
  readonly ctx: AppContext;
  readonly privateDir: string;
  constructor(ctx: AppContext, privateDir = path.join(REPO_ROOT, 'private')) {
    this.ctx = ctx;
    this.privateDir = privateDir;
  }

  /** Build a pack from the live data. Returns the file name and bytes (encrypted when a passphrase is given). */
  create(passphrase?: string): { filename: string; data: Buffer; manifest: TransferManifest } {
    const info = this.ctx.backups.create('transfer-out');
    const bdir = path.join(this.ctx.paths.backupDir, info.name);
    const files: Zippable = {};
    const entries: Entry[] = [];
    const add = (zipPath: string, abs: string, level: 0 | 6) => {
      if (!allowed(zipPath)) return; // e.g. odd file names in private/ are skipped, never smuggled
      const buf = new Uint8Array(fs.readFileSync(abs));
      files[zipPath] = [buf, { level }];
      entries.push({ path: zipPath, sha256: sha(buf), bytes: buf.length });
    };
    add('backup/giftquest.sqlite', path.join(bdir, 'giftquest.sqlite'), 6);
    add('backup/manifest.json', path.join(bdir, 'manifest.json'), 6);
    for (const rel of walk(path.join(bdir, 'media'))) add(`backup/media/${rel}`, path.join(bdir, 'media', rel), 0);
    for (const rel of walk(this.privateDir)) add(`private/${rel}`, path.join(this.privateDir, rel), 6);
    const manifest: TransferManifest = { format: TRANSFER_FORMAT, version: 1, createdAt: info.createdAt, appVersion: APP_VERSION, backupName: info.name, projects: info.projects, files: entries };
    files['transfer.json'] = [new TextEncoder().encode(JSON.stringify(manifest, null, 2)), { level: 6 }];
    const zip = Buffer.from(zipSync(files));
    const data = passphrase ? encrypt(zip, passphrase) : zip;
    const stamp = info.name.replace(/^backup-/, '').replace(/-transfer-out.*$/, '');
    return { filename: `giftquest-transfer-${stamp}${TRANSFER_EXT}`, data, manifest };
  }

  /** Verify and apply a pack: safety backup (DB + media + private/), then restore. */
  apply(data: Uint8Array, passphrase?: string) {
    if (data.length > MAX_PACK) throw new HttpError(413, 'TOO_LARGE', 'Transfer file is too large.');
    let zip: Uint8Array = data;
    if (isEncrypted(data)) {
      if (!passphrase) throw new HttpError(400, 'PASSPHRASE_REQUIRED', 'This transfer file is protected with a passphrase.');
      zip = decrypt(data, passphrase);
    }
    let raw: Record<string, Uint8Array>;
    try {
      raw = unzipSync(zip);
    } catch {
      throw new HttpError(400, 'BAD_PACK', `This is not a ${BRAND.productName} transfer file (or it is damaged).`);
    }
    const mf = raw['transfer.json'];
    if (!mf) throw new HttpError(400, 'BAD_PACK', 'Missing transfer.json.');
    const manifest = JSON.parse(new TextDecoder().decode(mf)) as TransferManifest;
    if (manifest.format !== TRANSFER_FORMAT || manifest.version !== 1) throw new HttpError(400, 'BAD_PACK', 'Unsupported transfer format.');
    const names = Object.keys(raw).filter((n) => n !== 'transfer.json' && !n.endsWith('/'));
    const listed = new Map(manifest.files.map((f) => [f.path, f]));
    for (const n of names) {
      if (!allowed(n)) throw new HttpError(400, 'BAD_PACK', `Unexpected entry in transfer file: ${n}`);
      const f = listed.get(n);
      if (!f) throw new HttpError(400, 'BAD_PACK', `Entry not in manifest: ${n}`);
      if (sha(raw[n]) !== f.sha256) throw new HttpError(400, 'CHECKSUM', `Checksum mismatch: ${n}`);
    }
    for (const f of manifest.files) if (!raw[f.path]) throw new HttpError(400, 'BAD_PACK', `Missing file: ${f.path}`);
    if (!raw['backup/giftquest.sqlite']) throw new HttpError(400, 'BAD_PACK', 'Missing database.');

    // stage the pack as an ordinary backup, then use the tested restore path
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const name = `backup-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-transfer-in`;
    const stage = path.join(this.ctx.paths.backupDir, name);
    fs.rmSync(stage, { recursive: true, force: true });
    for (const n of names.filter((x) => x.startsWith('backup/'))) {
      const out = path.join(stage, ...n.slice('backup/'.length).split('/'));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, raw[n]);
    }
    fs.mkdirSync(path.join(stage, 'media'), { recursive: true });
    const res = this.ctx.backups.restore(name);

    // keep a copy of the current private/ inside the safety backup, then replace it
    const privateFiles = names.filter((x) => x.startsWith('private/'));
    const safetyPrivate = path.join(this.ctx.paths.backupDir, res.safetyBackup.name, 'private');
    if (fs.existsSync(this.privateDir)) fs.cpSync(this.privateDir, safetyPrivate, { recursive: true });
    for (const n of privateFiles) {
      const out = path.join(this.privateDir, ...n.slice('private/'.length).split('/'));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, raw[n]);
    }
    return { restored: res.restored, safetyBackup: res.safetyBackup, privateFiles: privateFiles.length, packCreatedAt: manifest.createdAt };
  }
}
