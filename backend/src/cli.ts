/**
 * Maintenance CLI (works while the server is stopped):
 *   node backend/src/cli.ts migrate
 *   node backend/src/cli.ts import <package.zip|package.json>
 *   node backend/src/cli.ts export <projectId> [outFile]
 *   node backend/src/cli.ts backup [label]
 *   node backend/src/cli.ts backups
 *   node backend/src/cli.ts restore <backup-name>
 *   node backend/src/cli.ts list
 *   node backend/src/cli.ts transfer-export [outFile]   (passphrase via env GIFTQUEST_TRANSFER_PASSPHRASE; blank = unencrypted)
 *   node backend/src/cli.ts transfer-import <file>       (game service must be stopped)
 */
import fs from 'node:fs';
import path from 'node:path';
import { AppContext } from './context.ts';
import { toHttpError } from './errors.ts';
import { validateProject } from '../../shared/validate.ts';
import { TransferService, TRANSFER_EXT } from './services/transferService.ts';
import { APP_PORT, LOOPBACK_HOST } from '../../shared/ports.ts';

async function serviceRunning() {
  try {
    const r = await fetch(`http://${LOOPBACK_HOST}:${process.env.GIFTQUEST_PORT ?? APP_PORT}/api/v1/health`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch {
    return false;
  }
}

const [cmd, ...args] = process.argv.slice(2);
const ctx = new AppContext();
try {
  switch (cmd) {
    case 'migrate':
      console.log('Database is up to date:', ctx.paths.dbFile);
      break;
    case 'import': {
      const file = args[0];
      if (!file || !fs.existsSync(file)) throw new Error(`File not found: ${file ?? '(none)'}`);
      const { pkg, media } = ctx.packages.parse(fs.readFileSync(file));
      const p = ctx.packages.import(pkg, media);
      const issues = validateProject(p);
      console.log(`Imported "${p.title}" as project ${p.id}`);
      console.log(`  ${p.characters.length} characters, ${p.worlds.length} worlds, ${p.scenes.length} scenes, ${p.assets.length} assets`);
      console.log(`  validation: ${issues.filter((i) => i.severity === 'error').length} errors, ${issues.filter((i) => i.severity === 'warning').length} warnings`);
      for (const i of issues.filter((x) => x.severity === 'error')) console.log(`   ERROR ${i.path}: ${i.message}`);
      break;
    }
    case 'export': {
      const { filename, data } = ctx.packages.exportZip(args[0]);
      const out = args[1] ?? path.join(ctx.paths.exportDir, filename);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, data);
      console.log('Exported to', out);
      break;
    }
    case 'backup':
      console.log('Backup created:', ctx.backups.create(args[0] ?? 'manual'));
      break;
    case 'backups':
      console.table(ctx.backups.list());
      break;
    case 'restore':
      console.log(ctx.backups.restore(args[0]));
      break;
    case 'transfer-export': {
      const pass = process.env.GIFTQUEST_TRANSFER_PASSPHRASE || undefined;
      const { filename, data, manifest } = new TransferService(ctx).create(pass);
      const out = args[0] ?? path.join(ctx.paths.exportDir, filename);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, data);
      console.log(`Transfer pack created: ${out}`);
      console.log(`  ${manifest.projects} projects, ${manifest.files.filter((f) => f.path.startsWith('backup/media/')).length} media files, ${manifest.files.filter((f) => f.path.startsWith('private/')).length} private files, ${(data.length / 1048576).toFixed(1)} MB, ${pass ? 'ENCRYPTED with your passphrase' : 'NOT encrypted'}`);
      break;
    }
    case 'transfer-import': {
      const file = args[0];
      if (!file || !fs.existsSync(file)) throw new Error(`File not found: ${file ?? '(none)'} (expected a ${TRANSFER_EXT} file)`);
      if (await serviceRunning()) throw new Error('The game service is running. Stop it first (STOP_JANY_GAME), then import again.');
      const r = new TransferService(ctx).apply(fs.readFileSync(file), process.env.GIFTQUEST_TRANSFER_PASSPHRASE || undefined);
      console.log(`Transfer imported (pack made ${r.packCreatedAt}): ${r.restored.projects} projects, ${r.restored.mediaFiles} media files, ${r.privateFiles} private files.`);
      console.log(`  Previous state saved as backup: ${r.safetyBackup.name}`);
      break;
    }
    case 'list':
      console.table(ctx.projects.list().map((p) => ({ id: p.id, title: p.title, worlds: p.counts.worlds, characters: p.counts.characters, updated: p.updatedAt })));
      break;
    default:
      console.log('Commands: migrate | import <file> | export <projectId> [out] | backup [label] | backups | restore <name> | list | transfer-export [out] | transfer-import <file>');
  }
} catch (e) {
  const h = toHttpError(e);
  console.error(`Error (${h.code}): ${h.status === 500 && e instanceof Error ? e.message : h.message}`);
  if (h.details) console.error(JSON.stringify(h.details, null, 2).slice(0, 4000));
  process.exitCode = 1;
} finally {
  ctx.close();
}
