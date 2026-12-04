/** Application context: owns the database connection and services; can be reopened after a restore. */
import fs from 'node:fs';
import { openDatabase, type Db } from './db/database.ts';
import { resolvePaths, type AppPaths } from './config.ts';
import { ProjectRepository } from './repositories/projectRepository.ts';
import { FileStore } from './storage/fileStore.ts';
import { ProjectService } from './services/projectService.ts';
import { PackageService } from './services/packageService.ts';
import { BackupService } from './services/backupService.ts';

export class AppContext {
  readonly paths: AppPaths;
  private _db: Db | null = null;
  private _projects: ProjectService | null = null;
  private _packages: PackageService | null = null;
  readonly backups: BackupService;

  constructor(dataDir?: string) {
    this.paths = resolvePaths(dataDir);
    for (const d of [this.paths.dataDir, this.paths.mediaDir, this.paths.backupDir]) fs.mkdirSync(d, { recursive: true });
    this.backups = new BackupService(this);
    this.open();
  }

  open() {
    this._db = openDatabase(this.paths.dbFile, {
      // content must survive program updates: snapshot DB + media before any schema change
      beforeMigrate: (db, pending) => {
        this._db = db;
        this.backups.create(`before-migration-${pending.map((v) => String(v).padStart(3, '0')).join('-')}`);
      },
    });
    const repo = new ProjectRepository(this._db);
    this._projects = new ProjectService(repo, new FileStore(this.paths.mediaDir));
    this._packages = new PackageService(this._projects);
  }

  close() {
    this._db?.close();
    this._db = null;
  }

  get db(): Db {
    if (!this._db) throw new Error('Database is not open');
    return this._db;
  }
  get projects(): ProjectService {
    return this._projects!;
  }
  get packages(): PackageService {
    return this._packages!;
  }
}
