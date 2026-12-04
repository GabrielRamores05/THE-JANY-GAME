/** Owner requirement (2026-12-04): personalised content survives program updates and DB migrations. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AppContext } from '../../backend/src/context.ts';
import { pendingMigrations } from '../../backend/src/db/database.ts';

describe('migration safety', () => {
  it('backs up an existing database before applying a pending migration, and keeps the content', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gq-mig-'));
    let ctx = new AppContext(dir);
    const p = ctx.projects.create({ title: 'Keep me', celebrantName: 'Test' });
    expect(ctx.backups.list()).toHaveLength(0); // a brand-new database needs no backup
    // simulate an older install: forget the newest migration and undo it
    ctx.db.exec("DELETE FROM schema_migrations WHERE version = 2; ALTER TABLE greetings DROP COLUMN is_sample;");
    expect(pendingMigrations(ctx.db)).toEqual([2]);
    ctx.close();

    ctx = new AppContext(dir); // "program update" restart
    const backups = ctx.backups.list();
    expect(backups.map((b) => b.label)).toContain('before-migration-002');
    expect(pendingMigrations(ctx.db)).toEqual([]);
    expect(ctx.projects.get(p.id).title).toBe('Keep me');
    ctx.close();
    ctx = new AppContext(dir); // no pending migration → no extra backup
    expect(ctx.backups.list()).toHaveLength(backups.length);
    ctx.close();
  });
});
