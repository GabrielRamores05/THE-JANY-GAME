# Implementation amendments — DEV-015 and related owner decisions

*Recorded 2026-12-04 inside the working directory only. The read-only framework documents are not modified; this file states how the implementation departs from them.*

## 1. DEV-015 in one paragraph
The application now has an **operational local backend**: a Node.js 24 + TypeScript service (Fastify 5) using **SQLite as the authoritative store** (`data/giftquest.sqlite`), with versioned SQL migrations, CHECK and foreign-key constraints, and stable project-scoped IDs. Media files are kept in organised local storage (`data/media/<projectId>/<assetId>.<ext>`), and their metadata, SHA-256 hashes and relative paths are stored in the DB. The service and the built UI are served from **one fixed loopback origin, http://127.0.0.1:4222**, started by a one-click launcher. Commercial capabilities are kept as seams (§4), not built.

## 2. Architecture
```
Chrome ──http://127.0.0.1:4222──►  Fastify (backend/src/app.ts)
                                      ├─ /api/v1/*  ─► services ─► repositories ─► SQLite (node:sqlite, WAL, FK on)
                                      │                         └► FileStore ─► data/media/…
                                      └─ /          ─► dist/ (React creator + player, Phaser engine)
```
- Request safety: the Host header must be loopback; non-GET requests must carry a local Origin; unknown `/api` routes return 404.
- Every write is validated with the shared Zod schema and runs in one transaction that bumps `projects.revision`.
- The engine never fetches data. The player loads a **snapshot** (`/snapshot?mode=play|preview`); `play` removes unapproved authentic lines and greetings.

## 3. Impact on the framework documents

| Doc | Original position | Amended position |
|---|---|---|
| **04 Data & Backend Schema** | Browser storage (IndexedDB) for B; server schema for C | SQLite tables mirror the 04 entities (projects, profiles/DNA, characters, assets, rewards, worlds, challenges, scenes, dialogues, greetings, finales, progress, settings), plus `character_assets` (DEV-014) and `schema_migrations`. See `docs/DATABASE.md`. Nullable `projects.owner_id` reserved for tenancy. |
| **05 Technical Architecture** | Static SPA; no running server in B; backend as an interface only | Local server process on loopback, launched by `START_JANY_GAME.cmd`. Still no remote or privileged operations, no cloud, no AI calls. |
| **07 Test & QA Plan** | Browser persistence tests | New tests: API persistence and restart, revision conflicts, upload validation, package tamper and path traversal, backup/restore, privacy guard, Chrome E2E with full playthrough and offline assertion. Results: `docs/QA_RECORD.md`. |
| **08 Implementation Plan** | P0 IndexedDB persistence | P0 = backend + SQLite + storage; schedule below |
| **09 Development Rulebook** | Local only, no secrets, no publishing | Unchanged and enforced: loopback binding, gitignored `data/` and `private/`, no remote, privacy test |
| **Annex A** (engine) | Mechanics enum | + `collect.dropZones`, `wanderers.mischief`, `catch.target`, optional dash (I-5, I-6, I-7) |
| **Annex B** (Jany design) | Proposed cast and messenger | Messenger = a configurable existing dog (D01 default); W6–7 family cast configurable (CNT-02, CNT-03) |
| **Annex C** (registry) | Asset status vocabulary | Implemented as asset `status` (placeholder, submitted, generated, approved, integrated) + `rights`; 5 slots per character |

## 4. Commercial seams (not built; designed so they can be added)
| Future capability | Seam |
|---|---|
| PostgreSQL | All SQL is in `backend/src/repositories/` + `db/migrations`; services never touch SQL |
| Cloud storage | `FileStore` (write/read/exists/remove by relative path) can be swapped for an object-store adapter |
| Auth / multi-tenancy | `projects.owner_id`; every route is project-scoped; the Host/Origin guard sits where auth middleware would go |
| Billing | Not referenced anywhere; would wrap project creation and export |
| AI generation | Asset `status: generated` and `rights` already exist; no AI calls are made (Doc 06 is deferred) |
| Sync | `revision` + `updatedAt` per project; packages carry schema and package versions |

## 5. Schedule risk (reported honestly)
- DEV-015 added backend, DB, storage and launcher work that the IndexedDB plan did not have. On **Dec 4** the following are done and tested: foundation, backend, SQLite, storage, frontend, engine, the full creator, all 7 worlds with 28 characters, the finale, export/import, backup/restore and the launcher. This is ahead of the Dec 5–7 milestones.
- **The remaining risk is content and human validation, not code:** real photos and cartoon art (all characters are generated placeholders), authentic family greetings (none yet), optional music, an owner playthrough for fun and difficulty, and the **presentation-device test** (acceptance #17).
- Mitigations: the daily automatic backup on launch; a manual backup before Dec 8 editing; a rehearsal on Dec 8 on the presentation device; the content freeze target Dec 7 18:00 with editing still possible on Dec 8.

## 6. Owner responses of 2026-12-04 (DEV-016, DEV-017, CNT-06, CNT-07)
- **Presentation device = a separate Windows laptop.** The program goes by private GitHub (no push until authorised). Personal content goes by the encrypted transfer file on USB. Setup, transfer, rehearsal and recovery: `docs/INSTALL_AND_TRANSFER.md`. A clean-clone install with transfer import was rehearsed on the desktop in a different folder (see QA record). The real laptop run is still pending (acceptance #17).
- **Doc 05/08 impact:** deployment is now "clone + first-run `npm ci` + transfer import" instead of copying the folder. L-6 (first install needs internet) stays and is covered by step A of the guide.
- **Doc 07 impact:** new checks: transfer round trip, encryption, tamper and traversal rejection (unit); sample-greeting labelling and full-screen (E2E); clean-clone rehearsal (manual, recorded).
- **Content:** sample greetings (CNT-06) are flagged end to end and never shown to the player unless explicitly approved. Placeholders continue under CNT-07 / DEV-014.
- **Schedule:** no change to Dec 9. Owner tasks: create the private repo and authorise the push; install on the laptop; transfer; rehearse by Dec 8.

## 7. Owner decisions of 2026-12-04 evening (GH-01, DEV-018, DEV-019, BRD-01)
- **GitHub (GH-01):** private remote `egx77/GIFTQUEST`, pushed after `scripts/prepush-audit.mjs`. Doc 08 (delivery): source transfer by git; personal content never in git.
- **Laptop readiness (DEV-018):** `CHECK_PREREQUISITES.cmd` and an install procedure with instructions for missing prerequisites (guide §A).
- **Projector/TV (DEV-018):** text-size setting, sound test, full-screen everywhere, a button that never covers the picture, and 16:9/16:10/4:3 letterboxing with no cropping or stretching. **Doc 04/06 impact:** progress gets a `textSize` display preference (schema-compatible default, no migration).
- **USB contingency (DEV-019):** `MAKE_USB_KIT.cmd`, an offline-capable program copy plus encrypted content.
- **Branding (BRD-01):** `shared/brand.json` is the single source for platform identity, separate from game content and never read by the engine. **Doc 05 impact:** a new shared config file; no API change.
- **Schedule:** unchanged. Code is ready for the laptop. Remaining work is owner-side: laptop install, transfer, content, rehearsal by Dec 8.
