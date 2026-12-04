# Decision log

Inherited closed decisions (source: Starter Kit DECISION_LOG.md, 4 Dec 2026): D01, D02, DEV-001…DEV-008, UX-001, UI-01/03/05/09. The kit has the full text.

## Owner decisions — Master Development Authorization (2026-12-04)

| ID | Decision | Implementation |
|---|---|---|
| **DEV-015** | **Operational local backend.** Node.js + TypeScript (lightweight framework). SQLite is the authoritative store, with a schema, constraints, migrations and stable IDs. Media goes to organised local storage, with metadata in the DB, relative paths, validation, safe names and limits. One fixed loopback origin; a one-click Windows launcher; seams for future PostgreSQL, cloud, auth, tenancy, billing, AI and sync. **Supersedes** the IndexedDB-first and interface-only backend plans (I-4). | Fastify 5 + `node:sqlite` (`backend/`); `docs/DATABASE.md`; `docs/IMPLEMENTATION_AMENDMENTS.md` |
| DEV-009 (amended) | The export package holds config, characters, DNA, story/dialogue, worlds/challenges, progress, greetings, **the actual media**, and schema/package versions. Import always creates a copy. Backup and restore of the SQLite DB + media, tested before the presentation. | `.giftquest.zip` (`packageService.ts`); `backupService.ts`; tests in `tests/backend/api.test.ts` |
| DEV-010 | Pinned: Phaser 3.90.0, TypeScript 5.9.3, Vite 8.4.1, React 19.3.1 (plus backend pins in package.json) | `package.json` + lockfile |
| DEV-011 (amended by DEV-016, GH-01) | Local git; checkpoints after tested phases; ~~no remote, no push~~ → **private GitHub repository `egx77/GIFTQUEST` authorised 2026-12-04 (GH-01)**: push source + development docs after successfully tested milestones, each push preceded by `node scripts/prepush-audit.mjs` | commits `a4ba094`, `6c86c35`, … |
| DEV-012 (amended) | A fixed address; an alternative to 5173 is allowed if justified. The launcher prevents port changes and gives recovery instructions. | **http://127.0.0.1:4222** (justification: one origin serving both API and UI, so browser data and the API never split; 5173 stays the Vite dev port). `scripts/launcher.ps1` refuses to use another port. |
| DEV-013 | Plain CSS with design variables; keep the plum/gold creator style | `frontend/src/styles/*.css` |
| DEV-014 (amended) | Each character has independently replaceable **photo, cartoon portrait, in-game sprite, optional voice, optional video**. Start with generic cartoon placeholders, replaceable in the Creator Dashboard. | `CHARACTER_SLOTS`; `character_assets` table; Characters section; E2E "DEV-014" test |
| Device | Windows desktop/laptop + Google Chrome; responsive for future tablet/mobile; must be tested on the presentation device before Dec 9 | E2E runs in installed Chrome; device test is **pending** (acceptance #17) |
| QA roles | Claude Code builds, runs automated tests, initial QA; Codex may review independently later; owner does final gameplay testing and acceptance | AGENTS.md, QA_RECORD.md |

## Content decisions (2026-12-04)

| ID | Decision | Implementation |
|---|---|---|
| CNT-01 | Main content deadline **Dec 7 18:00**; editing must keep working afterwards, including Dec 8 | The Creator Dashboard edits the live DB; the daily automatic backup runs on each launch |
| CNT-02 | The opening messenger is **one of the 12 dogs**: a configurable placeholder linked to an existing record, not a 29th character | `settings.messengerCharacterId` = D01 by default; change it in Game Settings |
| CNT-03 | Family members may appear in Worlds 6–7; Jany stays the protagonist; all assignments are configurable | Seed: W6 cast H01/H02, W7 cast H03/H04 (fiction lines); editable in Worlds |
| CNT-04 | Annex B dialogue and narrator lines are approved as editable **fiction**; fiction is never presented as a real statement; authentic greetings must be supplied or approved by the family member | `kind: fiction/authentic`; play snapshot strips unapproved authentic lines and greetings; the seed contains only fiction and one hidden placeholder greeting |
| CNT-05 | If time runs short, simplify mechanics; never remove worlds, characters, the story or the finale | Rule in CLAUDE.md / AGENTS.md |

## Owner responses — presentation device, greetings, placeholders (2026-12-04, later)

| ID | Decision (owner) | Implementation |
|---|---|---|
| DEV-016 | The development PC (Windows desktop) is **not** the presentation device. The game is presented on a **separate Windows laptop**, installed from a **private GitHub repository** (source only). **No push until the owner confirms the repository and authorises the transfer.** Personal content (photos, recordings, databases, greetings, exports) stays out of git and travels **separately** through export/import. Full installation + rehearsal on the laptop **by Dec 8**. The laptop must run without the desktop, GitHub or any server. | Encrypted **transfer file** `*.gqtransfer`: DB snapshot + media + `private/`, SHA-256 manifest, optional AES-256-GCM (scrypt key), checksum-verified before anything changes, safety backup first (`backend/src/services/transferService.ts`). One-click `EXPORT_PERSONAL_CONTENT.cmd` / `IMPORT_PERSONAL_CONTENT.cmd`. `.gitignore` adds `/transfer/` and `*.gqtransfer`. Guide: `docs/INSTALL_AND_TRANSFER.md`. **No remote is configured; nothing has been pushed.** |
| DEV-017 | Works on Windows desktops and laptops; adapts to screen sizes; **full-screen gameplay**; fully offline; all fonts, images, music and sounds local; reproducible install; no PC-specific paths. | Fixed 16:9 stage scaled with container units (checked at 1024×768 … 2560×1600, including 125 %/150 % scaling: no scrolling). Full-screen button, title-menu entry and `F` key. Fonts are Windows system fonts (Segoe UI, Trebuchet MS, Segoe UI Emoji); sound effects are synthesised; no CDN or web fonts (build scanned). `npm ci` from the lockfile; `engines.node >=24`, `.nvmrc`; every path is relative to the repo root. |
| CNT-06 | Generate **dummy family greetings** now, warm and consistent with the story; editable and replaceable in Finale & Greetings; clearly marked as **sample** in the Creator; shown in preview and testing; **never presented as authentic in the final release unless explicitly approved**. | New `greetings.isSample` (migration 002). Samples are flagged in the Creator (yellow card, "SAMPLE GREETING" notice, checkbox) and in Preview (badge). The player hides them unless approved; approving a sample raises a red warning and a `SAMPLE_APPROVED` validation issue. 9 samples (8 family members + "All of us") live in `private/jany/sample-greetings.ts`. They invent no specific memories and draw only on the seven qualities and the stated interests. |
| CNT-07 | Use generic cartoon placeholders for photos, portraits and sprites until real media is uploaded. Keep independent replaceable slots for photo, cartoon portrait, sprite, voice and video, plus the permission record. Send nothing to external services without authorisation. Do not wait for content; finish the app with placeholders. | Already in place (DEV-014): generated cartoon placeholders and 5 slots per character with permission field, replaceable in Characters. No external services are used anywhere. |

## Owner decisions — GitHub, laptop, projector, branding (2026-12-04, evening)

| ID | Decision (owner) | Implementation |
|---|---|---|
| GH-01 | Use **https://github.com/egx77/GIFTQUEST** as the remote. Push source code and development documentation. Before pushing: verify it is private; audit `.gitignore`, tracked files and history; exclude private photos, recordings, personalised databases, sensitive media, credentials, secrets and unneeded dependencies. The repo must contain everything needed to install on another Windows PC. Keep local checkpoints; push tested milestones. **No deploy, no public publishing.** | Verified with `gh`: `isPrivate: true`; anonymous API → 404. `scripts/prepush-audit.mjs` checks the remote is private, no forbidden path in **any** commit, no family/pet name in any commit (names read from the gitignored seed at run time), no celebrant name in platform source in any commit, no secrets, no personal e-mail in committed content, no blob > 5 MB. First push `9468da8` after the audit passed. Commit *author* metadata on some commits carries the owner's own git identity (their own private repo); it is not file content. No GitHub Pages, Actions, releases or deploys are configured. |
| DEV-018 | Laptop install readiness + projector/TV support: prerequisite checker; simple install; instructions for missing prerequisites; one-click launcher; full-screen; responsive scaling for laptop/projector/TV resolutions, 16:9 and 16:10 without cropping or distortion; text readable from a distance; audio through laptop or external devices; smooth windowed↔full-screen switching; external display + audio in the rehearsal checklist. Internet assumed available for first setup only. | `CHECK_PREREQUISITES.cmd` (read-only: Windows, Node 24, npm, Chrome, Git, components, build, data, folder writable, disk, RAM, port 4222, displays and their aspect ratio, audio devices, battery/charger, internet for setup; report in `data\logs`). Player Settings: **Text size** Normal/Large/Extra large (stored in progress), **Sound test** (plays even when muted), full-screen toggle. The full-screen corner button is drawn only in letterbox space, never over the game. Preview badge moved off the HUD buttons. E2E: aspect ratio 16:9 ±0.02 and inside the viewport at 5 sizes + full-screen in and out mid-world with no reset or errors. |
| DEV-019 | Contingency backup transferable by USB flash drive. | `MAKE_USB_KIT.cmd [-Target E:\]`: whole program **with components and built screens** (no internet needed on the target, only Node.js), encrypted personal-content transfer file, README, `prerequisite-installers\` folder for the Node.js/Chrome installers (the owner downloads them; the developer does not). Rehearsed: kit built → copied to another folder → imported → served without `npm ci`. |
| BRD-01 | **GIFTQUEST** is the working product name (may be rebranded). Centralise platform name, logo, tagline, colours and app metadata. Keep the GIFTQUEST platform separate from THE JANY GAME. Rebranding must not touch the engine. | `shared/brand.json` (+ `shared/brand.ts`): name, short name, subtitle, tagline, description, logo (emoji or image URL), credit/about lines, colour tokens. Read by the Creator (logo, name, tagline, titles), the Player (credits, about), index.html (title, favicon, description, via a Vite plugin), server messages and the launcher heading. Game titles come from each project / the START shortcut (`-Title`). The engine never reads branding (unit test). Technical IDs (`.giftquest.zip`, `giftquest.transfer`, `GIFTQUEST_*` env vars, `giftquest.sqlite`) intentionally stay fixed so existing files keep working after a rebrand. |
| CNT-06 / CNT-07 (re-confirmed) | Dummy greetings and generic cartoon placeholders now; replaceable in the Creator; samples clearly marked and never shown as authentic in the player release unless approved; no external transmission of private media. | Already implemented (see CNT-06 / CNT-07 above). No change needed. |
| ARCH (re-confirmed) | Keep the approved stack: React, TypeScript, Phaser, Node.js, SQLite, local file storage. | Unchanged. |

## Owner decisions — desktop hands-on testing phase (2026-12-04, night)

| ID | Decision (owner) | Implementation |
|---|---|---|
| PHASE-01 | Continue development, testing, refinement and personalisation **on this desktop PC**. Install on the laptop later (preferably by Dec 8). **No laptop installation or testing now.** Keep the laptop install, USB kit and export/import provisions for later. The application is **not** final just because automated tests pass; the priority is hands-on owner testing and iterative improvement from owner feedback. | No laptop work scheduled now. Laptop docs and tools kept unchanged (`docs/INSTALL_AND_TRANSFER.md`). Owner guide: `docs/OWNER_TESTING_GUIDE.md`. |
| TST-01 | Preview/testing mode: new game, resume, reset test progress without deleting content, jump to individual worlds, preview the finale without completing worlds, preview dummy greetings without approving them, test character and media replacements. | Preview-only **Test tools** panel (opened from the PREVIEW label): play any world, finale, prologue, map, title, give all keys, reset test progress, reload content, open the Creator. Deep links `#/preview/<id>/world/<worldId>`, `#/preview/<id>/finale`, `#/preview/<id>/map`. Creator: **▶ Test this world** (Worlds), **🏰 Preview finale** (Finale & Greetings). The server lets **preview** progress complete worlds in any order; the real player keeps the unlock order (API test). The Play mode has no tools (E2E). |
| SAFE-01 | Preserve personalised content and uploaded assets across source updates, restarts and database migrations. | Content stays in gitignored `data\`. **New: automatic `before-migration-NNN` backup** (DB + media) before any pending migration runs on an existing database (unit test). The launcher **restarts the service when program files are newer** than the running service, so updates take effect without manual steps. The daily backup on launch is unchanged. |
| GH-01 (continued) | Keep local checkpoints; push successfully tested updates to the private repo; keep all private content out of GitHub. | Unchanged process: full test run → commit → `scripts/prepush-audit.mjs` → push. |

## Inconsistency resolutions (I-1 … I-12) — resolved 2026-12-04

| ID | Issue (short) | Resolution |
|---|---|---|
| I-1 | Dec 10 release vs Dec 9 gate | **Dec 9** local presentation is the gate; Dec 10 is the birthday |
| I-2 | Review guide cites v0.1 of Docs 04–08; files are v0.2 | v0.2 is the baseline |
| I-3 | Docs 01–03 headers say "approval pending" | Owner authorization of 2026-12-04 closes this |
| I-4 | `/backend` vs "no remote privileged operations" | **Superseded by DEV-015**: a real local backend, loopback only, with no remote operations |
| I-5 | W1 "return to marked spots" not in the Annex A enum | `collect` + optional `dropZones` (implemented) |
| I-6 | W4 cat mischief undefined | `wanderers` with `mischief` (cosmetic; nudges an item; never causes failure) |
| I-7 | FR-015 abilities undefined in Annex A | One optional **dash** (Shift); can be disabled; never required |
| I-8 | W6–7 cast is only the hero | CNT-03: configurable family supporting cast |
| I-9 | FR-028 backup deferred vs DEV-005 | DEV-009 amended: export/import + backup/restore implemented now |
| I-10 | Mockup names and numbers differ from the spec | The written spec prevails; approved world list and VIS IDs used |
| I-11 | Mobile/offline in the Directive vs deferral | Desktop Chrome is the target; responsive layout and touch controls exist; gameplay is fully offline (local server, no external requests: E2E-asserted) |
| I-12 | Jumping/platformer vs simple sprites | Top-down movement, no gravity or jumping |

## Technical decisions taken during build (developer, 2026-12-04)

| ID | Decision | Reason |
|---|---|---|
| TD-01 | Use Node's built-in `node:sqlite` instead of a native driver | No native compilation on Windows; Node 24.15 ships SQLite 3.51 |
| TD-02 | Composite keys `(project_id, id)`; FKs left at NO ACTION | Stable IDs per project; deleting an in-use item fails, while whole-project cascades still work |
| TD-03 | Optimistic concurrency via a `revision` + `x-expected-revision` header (409 on conflict) | Two open windows cannot silently overwrite each other |
| TD-04 | File type is detected from magic bytes, not the client's MIME type | Upload safety |
| TD-05 | QA autopilot in the engine, enabled only by the `?qa=1` URL flag | E2E plays the **real** mechanics end-to-end; off for normal players |
| TD-06 | Progress is stored server-side per player id (`player`, `preview`) | Preview never changes the real save; progress survives restarts and is included in backups |
