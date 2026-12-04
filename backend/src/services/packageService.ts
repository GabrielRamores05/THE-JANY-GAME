/**
 * Portable project packages (DEV-009 as amended): one self-contained .giftquest.zip containing
 * giftquest-package.json (schema + package version, full project, progress, media manifest)
 * and media/<assetId>.<ext>. Import always creates a NEW project; nothing is overwritten.
 */
import { BRAND } from '../../../shared/brand.ts';
import crypto from 'node:crypto';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { tx } from '../db/database.ts';
import { HttpError } from '../errors.ts';
import { APP_VERSION, LIMITS } from '../config.ts';
import { extOf } from '../repositories/projectRepository.ts';
import { sha256, sniff } from '../storage/fileStore.ts';
import { PACKAGE_FORMAT, PACKAGE_VERSION, SCHEMA_VERSION, zPackage, type Project, type ProjectPackage } from '../../../shared/schema.ts';
import { validateProject } from '../../../shared/validate.ts';
import type { ProjectService } from './projectService.ts';

const PKG_JSON = 'giftquest-package.json';
const MEDIA_RE = /^media\/[A-Za-z0-9_-]{1,64}\.[a-z0-9]{2,5}$/;

export class PackageService {
  readonly projects: ProjectService;
  constructor(projects: ProjectService) {
    this.projects = projects;
  }

  build(id: string, includeProgress = true): { pkg: ProjectPackage; media: Map<string, Uint8Array> } {
    const project = this.projects.get(id);
    const media = new Map<string, Uint8Array>();
    const manifest: ProjectPackage['manifest'] = [];
    for (const a of this.projects.repo.allAssetPaths(id)) {
      const path = `media/${a.id}.${extOf(a.mime)}`;
      const data = this.projects.files.read(a.storage_path);
      if (sha256(data) !== a.sha256) throw new HttpError(500, 'CORRUPT_ASSET', `Stored file for asset ${a.id} does not match its checksum.`);
      media.set(path, data);
      manifest.push({ assetId: a.id, path, sha256: a.sha256, bytes: data.byteLength });
    }
    const pkg: ProjectPackage = {
      format: PACKAGE_FORMAT,
      packageVersion: PACKAGE_VERSION,
      schemaVersion: SCHEMA_VERSION,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      project,
      progress: includeProgress ? this.projects.repo.allProgress(id) : [],
      manifest,
    };
    return { pkg, media };
  }

  exportZip(id: string): { filename: string; data: Uint8Array } {
    const { pkg, media } = this.build(id);
    const files: Zippable = { [PKG_JSON]: [strToU8(JSON.stringify(pkg, null, 2)), { level: 6 }] };
    for (const [p, d] of media) files[p] = [d, { level: 0 }];
    const safe = pkg.project.title.replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'project';
    const stamp = pkg.exportedAt.slice(0, 19).replace(/[:T]/g, '-');
    return { filename: `${safe}_${stamp}.giftquest.zip`, data: zipSync(files) };
  }

  /** Parse and fully verify a package (zip or bare JSON) before anything is written. */
  parse(data: Uint8Array): { pkg: ProjectPackage; media: Map<string, Uint8Array> } {
    if (data.byteLength > LIMITS.packageBytes) throw new HttpError(413, 'TOO_LARGE', 'Package is too large.');
    let json: string;
    const media = new Map<string, Uint8Array>();
    const isZip = data[0] === 0x50 && data[1] === 0x4b;
    if (isZip) {
      let total = 0;
      let entries: Record<string, Uint8Array>;
      try {
        entries = unzipSync(data, {
          filter: (f) => {
            if (f.name.endsWith('/')) return false;
            if (f.name !== PKG_JSON && !MEDIA_RE.test(f.name)) throw new HttpError(422, 'UNSAFE_PACKAGE', `Unexpected file in package: ${f.name.slice(0, 80)}`);
            total += f.originalSize;
            if (f.originalSize > LIMITS.video || total > LIMITS.packageBytes) throw new HttpError(413, 'TOO_LARGE', 'Package contents are too large.');
            return true;
          },
        });
      } catch (e) {
        if (e instanceof HttpError) throw e;
        throw new HttpError(422, 'BAD_PACKAGE', `The file is not a valid ${BRAND.productName} package.`);
      }
      if (!entries[PKG_JSON]) throw new HttpError(422, 'BAD_PACKAGE', 'Package is missing giftquest-package.json.');
      json = strFromU8(entries[PKG_JSON]);
      for (const [name, d] of Object.entries(entries)) if (name !== PKG_JSON) media.set(name, d);
    } else {
      json = new TextDecoder('utf-8', { fatal: false }).decode(data);
    }
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new HttpError(422, 'BAD_PACKAGE', 'Package JSON is corrupted.');
    }
    const ver = (raw as any)?.schemaVersion;
    if (typeof ver === 'number' && ver > SCHEMA_VERSION)
      throw new HttpError(422, 'NEWER_VERSION', `This package uses schema version ${ver}; this app supports up to ${SCHEMA_VERSION}.`);
    const pkg = zPackage.parse(raw);

    // Every asset must have exactly one verified file of the declared kind.
    const byAsset = new Map(pkg.manifest.map((m) => [m.assetId, m]));
    for (const a of pkg.project.assets) {
      const m = byAsset.get(a.id);
      if (!m) throw new HttpError(422, 'MISSING_MEDIA', `Package has no file for asset ${a.id}.`);
      const d = media.get(m.path);
      if (!d) throw new HttpError(422, 'MISSING_MEDIA', `Package is missing ${m.path}.`);
      if (sha256(d) !== m.sha256 || m.sha256 !== a.sha256) throw new HttpError(422, 'CHECKSUM', `Checksum mismatch for ${m.path}; the package may be damaged.`);
      const s = sniff(d);
      if (!s || s.kind !== a.kind) throw new HttpError(422, 'UNSUPPORTED_FILE', `${m.path} is not a valid ${a.kind} file.`);
      a.mime = s.mime;
    }
    const errors = validateProject(pkg.project).filter((i) => i.severity === 'error' && i.code === 'DUPLICATE_ID');
    if (errors.length) throw new HttpError(422, 'INVALID_PROJECT', errors[0].message, errors);
    return { pkg, media };
  }

  /** Import as a brand-new project copy (new project ID; entity IDs are project-scoped and kept). */
  import(pkg: ProjectPackage, media: Map<string, Uint8Array>, opts: { titlePrefix?: string; includeProgress?: boolean } = {}): Project {
    const newId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const project: Project = {
      ...pkg.project,
      id: newId,
      title: ((opts.titlePrefix ?? '') + pkg.project.title).slice(0, 120),
      revision: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const byAsset = new Map(pkg.manifest.map((m) => [m.assetId, m]));
    const written: string[] = [];
    try {
      for (const a of project.assets) {
        const m = byAsset.get(a.id)!;
        const rel = this.projects.files.relPath(newId, a.id, extOf(a.mime));
        this.projects.files.write(rel, media.get(m.path)!);
        written.push(rel);
      }
      tx(this.projects.repo.db, () => {
        this.projects.repo.insertAggregate(project);
        if (opts.includeProgress !== false) for (const pr of pkg.progress) this.projects.repo.putProgress(newId, pr.playerId, pr.data);
      });
    } catch (e) {
      this.projects.files.removeProject(newId);
      throw e;
    }
    return this.projects.get(newId);
  }

  duplicate(id: string): Project {
    const { pkg, media } = this.build(id, false);
    return this.import(pkg, media, { titlePrefix: 'Copy of ', includeProgress: false });
  }
}
