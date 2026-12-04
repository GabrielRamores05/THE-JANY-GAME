import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const APP_VERSION = '0.1.0';

export type AppPaths = {
  dataDir: string;
  dbFile: string;
  mediaDir: string;
  backupDir: string;
  exportDir: string;
  distDir: string;
};

/** All live data stays under one portable folder (default: <repo>/data, gitignored). */
export function resolvePaths(dataDir = process.env.GIFTQUEST_DATA_DIR ?? path.join(REPO_ROOT, 'data')): AppPaths {
  const d = path.resolve(dataDir);
  return {
    dataDir: d,
    dbFile: path.join(d, 'giftquest.sqlite'),
    mediaDir: path.join(d, 'media'),
    backupDir: path.join(d, 'backups'),
    exportDir: path.join(d, 'exports'),
    distDir: path.join(REPO_ROOT, 'dist'),
  };
}

/** Upload limits (Doc 04 §4). */
export const LIMITS = {
  image: 10 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  packageBytes: 500 * 1024 * 1024,
} as const;
