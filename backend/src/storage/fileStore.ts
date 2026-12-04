/**
 * Local media storage (DEV-015 §3.4). Files are stored as <mediaRoot>/<projectId>/<assetId>.<ext>.
 * User-supplied filenames are never used on disk; IDs are validated so paths cannot escape the root.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { LIMITS } from '../config.ts';

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export type Sniffed = { kind: 'image' | 'audio' | 'video'; mime: string; ext: string };

/** Detect file type from magic bytes; the browser-supplied MIME type is not trusted. */
export function sniff(buf: Uint8Array): Sniffed | null {
  const b = buf;
  const ascii = (o: number, s: string) => s.split('').every((ch, i) => b[o + i] === ch.charCodeAt(0));
  if (b.length < 12) return null;
  if (b[0] === 0x89 && ascii(1, 'PNG')) return { kind: 'image', mime: 'image/png', ext: 'png' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: 'jpg' };
  if (ascii(0, 'RIFF') && ascii(8, 'WEBP')) return { kind: 'image', mime: 'image/webp', ext: 'webp' };
  if (ascii(0, 'GIF87a') || ascii(0, 'GIF89a')) return { kind: 'image', mime: 'image/gif', ext: 'gif' };
  if (ascii(0, 'RIFF') && ascii(8, 'WAVE')) return { kind: 'audio', mime: 'audio/wav', ext: 'wav' };
  if (ascii(0, 'OggS')) return { kind: 'audio', mime: 'audio/ogg', ext: 'ogg' };
  if (ascii(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { kind: 'audio', mime: 'audio/mpeg', ext: 'mp3' };
  if (ascii(4, 'ftyp')) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (brand.startsWith('M4A')) return { kind: 'audio', mime: 'audio/mp4', ext: 'm4a' };
    return { kind: 'video', mime: 'video/mp4', ext: 'mp4' };
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: 'video', mime: 'video/webm', ext: 'webm' };
  return null;
}

export function sha256(buf: Uint8Array): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export class FileStore {
  readonly root: string;
  constructor(root: string) {
    this.root = path.resolve(root);
    fs.mkdirSync(this.root, { recursive: true });
  }

  relPath(projectId: string, assetId: string, ext: string): string {
    if (!SAFE_ID.test(projectId) || !SAFE_ID.test(assetId) || !/^[a-z0-9]{2,5}$/.test(ext)) throw new Error('Unsafe storage path');
    return `${projectId}/${assetId}.${ext}`;
  }

  /** Resolve a stored relative path, refusing anything outside the media root. */
  abs(rel: string): string {
    const p = path.resolve(this.root, rel);
    if (!p.startsWith(this.root + path.sep)) throw new Error('Path escapes media root');
    return p;
  }

  write(rel: string, data: Uint8Array) {
    const p = this.abs(rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, p);
  }

  read(rel: string): Buffer {
    return fs.readFileSync(this.abs(rel));
  }

  exists(rel: string) {
    try {
      return fs.statSync(this.abs(rel)).isFile();
    } catch {
      return false;
    }
  }

  remove(rel: string) {
    fs.rmSync(this.abs(rel), { force: true });
  }

  removeProject(projectId: string) {
    if (!SAFE_ID.test(projectId)) return;
    fs.rmSync(path.join(this.root, projectId), { recursive: true, force: true });
  }
}

export function checkLimit(kind: Sniffed['kind'], bytes: number): string | null {
  const max = LIMITS[kind];
  return bytes > max ? `File is too large for a ${kind} (${(bytes / 1048576).toFixed(1)} MB; limit ${max / 1048576} MB).` : null;
}
