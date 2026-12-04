# Database, storage, packages and backups (DEV-015, DEV-009)

## Location
| Item | Path (all gitignored) |
|---|---|
| Database | `data/giftquest.sqlite` (+ `-wal`, `-shm`) |
| Media | `data/media/<projectId>/<assetId>.<ext>` |
| Backups | `data/backups/backup-YYYYMMDD-HHMMSS[-label]/` |
| Logs | `data/logs/` |

`GIFTQUEST_DATA_DIR` overrides the data root (tests and E2E use temporary folders).

## Engine and settings
- Node 24 built-in `node:sqlite` (SQLite 3.51), with `PRAGMA foreign_keys=ON`, `journal_mode=WAL` and `busy_timeout`.
- `backend/src/db/database.ts` → `openDatabase()` runs pending migrations on every start.

## Migrations
- Files: `backend/src/db/migrations/NNN_name.sql`, applied in numeric order, each inside a transaction. Applied versions are recorded in `schema_migrations(version, name, applied_at)`.
- Current: **002_greeting_sample** (adds `greetings.is_sample`, CNT-06), after **001_init** (schema version 1). `GET /api/v1/health` reports `dbMigration`.
- Adding a change means a **new** file (`002_….sql`). Never edit an applied migration. Bump `SCHEMA_VERSION` in `shared/schema.ts` only when the project JSON contract changes, and add an upgrade step to `packageService.parse` for older packages (newer packages are refused).
- Command: `node backend/src/cli.ts migrate`.

## Tables (migration 001)
All content uses the primary key **(project_id, id)**. IDs are stable and immutable; display names can change. Foreign keys are composite, so references can never cross projects. References to shared things (assets, characters, rewards) use NO ACTION: deleting something still in use fails with 409 `IN_USE_OR_BROKEN_REFERENCE`, while deleting a whole project cascades.

| Table | Purpose | Notable constraints |
|---|---|---|
| `projects` | One game; `meta` JSON (subtitle, edition, tagline, settings) | `revision > 0` (optimistic concurrency); `owner_id` nullable (future tenancy) |
| `celebrant_profiles` | Celebrant basics + `dna` JSON (12 categories, each with text, source and approved) | age 0–150 |
| `assets` | Media metadata: kind, mime, bytes, sha256, **relative** `storage_path`, original name, status, rights | kind ∈ image/audio/video; status ∈ placeholder…integrated |
| `characters` | Roster | species ∈ human/dog/cat/fictional/other; permission ∈ pending/granted/declined/not_required |
| `character_assets` | DEV-014 slots: photo, portrait, sprite, voice, video | one asset per (character, slot) |
| `rewards` | Keys / qualities | |
| `worlds` | Ordered worlds; theme, cast JSON, background/music | `UNIQUE(project_id, sort_order)` |
| `challenges` | One per world; mechanic + config JSON + target + reward | mechanic CHECK; `target > 0`; `UNIQUE(project_id, world_id)` |
| `scenes`, `dialogues` | Story flow; lines with speaker (NULL = narrator), kind fiction/authentic, approved, voice | placement CHECK |
| `greetings` | Family messages + optional media; hidden from the player until `approved` | |
| `finales` | Title, narrator line, birthday message, `config` JSON (required keys, reunion, reasons, gift, media) | |
| `progress` | Per (project, player) JSON; players `player` and `preview` | |
| `app_settings` | Key/value JSON | |

## Media rules
- Type is detected from **file content** (PNG, JPEG, WebP, GIF, WAV, OGG, MP3, M4A/MP4, WebM). The client MIME type is ignored.
- Limits: image 10 MB, audio 15 MB, video 50 MB, package 500 MB.
- File names are generated (`<assetId>.<ext>`). Path traversal is rejected, and writes are atomic (temp file + rename).
- Files are served from `/api/v1/projects/:id/assets/:aid/file` with `nosniff` and immutable caching.

## Project package (`.giftquest.zip`)
`giftquest-package.json` (format `giftquest.project-package`, packageVersion 1, schemaVersion 1, appVersion, exportedAt, project, progress[], manifest[]) + `media/<assetId>.<ext>`.
Import checks the entry-name whitelist, sizes, each file's SHA-256 against the manifest, and the sniffed type against the declared kind. It always creates a **new project ID**. Files are written first and rolled back if the DB insert fails.

## Backups
`POST /api/v1/backups`, the CLI `backup [label]`, `BACKUP_JANY_GAME.cmd`, or automatically once a day when the launcher starts. Each backup contains `giftquest.sqlite` (made with `VACUUM INTO`, a consistent snapshot), a copy of `media/`, and `manifest.json`.
Restore (`POST /api/v1/backups/:name/restore` or `restore <name>`) first makes a `before-restore` safety backup, then swaps in the DB and media and reopens the database.

## Transfer file (`*.gqtransfer`, DEV-016)
Whole-installation move to another PC: a `VACUUM INTO` DB snapshot, all of `media/`, and the gitignored `private/` folder, zipped with a `transfer.json` SHA-256 manifest. With a passphrase the zip is encrypted with AES-256-GCM, using a key derived by scrypt (N=2^15) from a random salt. Import checks the format, the allowed paths (no traversal), the manifest membership and every checksum **before** changing anything. It then takes a `before-restore` safety backup (which includes a copy of `private/`) and restores through the normal backup path. CLI: `transfer-export [out]`, `transfer-import <file>`; the passphrase is read from `GIFTQUEST_TRANSFER_PASSPHRASE`. Import refuses to run while the service is running.
