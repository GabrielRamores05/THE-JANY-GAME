# AGENTS.md — instructions for any coding agent (Codex, Claude Code, others)

This file mirrors `CLAUDE.md` so that any tool can continue or review the work.

## Mission
GIFTQUEST is a reusable, local-first personalised adventure-game platform. Its first project is **THE JANY GAME — LEVEL 22**, presented privately on **9 Dec 2026** on a Windows PC in Google Chrome. The engine and platform must remain reusable, so no personal content may live in source code.

## Hard rules
1. The spec folder `C:\Users\user\Documents\EGX\APP PDFs\THE JANY GAME\1_PDFRAMEWORK_TJG\1_FINAL\…` is **read-only**.
2. Work only inside this repository folder.
3. **Local only.** Only remote: private `egx77/GIFTQUEST` (GH-01); push only tested milestones after `node scripts/prepush-audit.mjs` passes; personal content never goes in git (transfer file only); no deploy, no publishing, no paid services, no AI or network calls from the app, no uploading of private media. The server binds to `127.0.0.1`.
4. Never commit `private/`, `data/` (database, media, backups, logs), exports, secrets, `node_modules/` or `dist/`. `tests/unit/privacy.test.ts` must stay green.
5. Never fabricate test results, approvals or quotes. Fictional dialogue is labelled `fiction`. Real words (`authentic` lines and greetings) are hidden from the player until `approved`.
6. Do not hard-code celebrant data in `engine/`, `shared/`, `backend/` or `frontend/`.
7. Do not remove worlds, characters, the story or the finale. Simplify mechanics instead.

## Map of the code
| Path | What |
|---|---|
| `shared/` | Zod schema (project contract v1), validation, progress rules, placeholders, templates, ports |
| `backend/src/` | Fastify app, SQLite (`db/migrations/*.sql`), repositories, services (project, package, backup), CLI |
| `engine/src/` | Phaser 3.90 `WorldScene` (collect, rescue, catch, match, order), placeholder art, sfx |
| `frontend/src/` | React app: `creator/` (dashboard + workspace sections), `player/` (title, dialogue, map, world, finale) |
| `fixtures/` | Synthetic demo project ("Rosa's Garden of Wonders"): the reuse proof |
| `private/jany/` | (gitignored) `build-seed.ts` → `jany.project.json` |
| `scripts/` | launcher (`launcher.ps1`), dev runner, e2e server, screenshot tools |
| `tests/` | `backend/` API tests, `unit/` (rules + privacy), `e2e/` Playwright in installed Chrome |
| `docs/` | Amendments (DEV-015), database, traceability, QA record, readiness assessment |

## Commands
```
npm ci                      # install (pinned lockfile)
npm run typecheck           # tsc strict
npm test                    # vitest: backend API + unit
npm run build               # vite → dist/
npm start                   # serve API + dist at http://127.0.0.1:4222
npm run dev                 # API :4223 (watch) + Vite :5173
npx playwright test         # E2E on an isolated data dir, port 4299 (E2E_SEED_JANY=1 adds the private project)
node backend/src/cli.ts list|import|export|backup|backups|restore
START_JANY_GAME.cmd / STOP_JANY_GAME.cmd / BACKUP_JANY_GAME.cmd
```

## QA roles (owner decision 2026-12-04)
Claude Code builds the app, runs the automated tests and does initial QA. Codex may review independently. The owner does final gameplay testing and acceptance. Record results in `docs/QA_RECORD.md`.
