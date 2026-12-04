# Repository instructions — GIFTQUEST / THE JANY GAME

- **Spec (read-only, never modify):** `C:\Users\user\Documents\EGX\APP PDFs\THE JANY GAME\1_PDFRAMEWORK_TJG\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`. Markdown copies live in `02_PDFramework_Markdown/`. Document 09 governs conduct.
- **Read first:** PROJECT_STATE.md, TASK_TRACKER.md, DECISION_LOG.md, `docs/IMPLEMENTATION_AMENDMENTS.md`, `docs/QA_RECORD.md`. AGENTS.md has the same rules for other coding agents.
- **Coding authorised: YES** — owner's Master Development Authorization, 2026-12-04 (DEV-009…DEV-015 decided).
- **Architecture (DEV-015):** Node 24 + TypeScript backend (Fastify, built-in `node:sqlite`); SQLite is the source of truth (`data/giftquest.sqlite`); media files in `data/media/<projectId>/<assetId>.<ext>`; React 19 + Vite 8 creator/player; Phaser 3.90 engine. One fixed origin: **http://127.0.0.1:4222** (dev: Vite 5173 → API 4223). Never revert to a browser-only design.
- **This directory is the only working directory** for code, assets, dependencies and tests.
- **Local only:** no deploy or publish. Git remote = **private** `https://github.com/egx77/GIFTQUEST` (authorised GH-01): push only successfully tested milestones, and **always run `node scripts/prepush-audit.mjs` first** (it must pass). Personal content travels only in the encrypted transfer file (`EXPORT_/IMPORT_PERSONAL_CONTENT.cmd`), never in git; no paid services, no AI calls in the app, no private assets sent anywhere. Bind to 127.0.0.1 only.
- **No personal content in engine or platform source.** Personal data lives in `private/` and `data/` (both gitignored). `tests/unit/privacy.test.ts` enforces this. The synthetic fixture `fixtures/demoProject.ts` proves reuse.
- **Use FR/QA IDs** from the PRD and Doc 07 in tasks, tests and commits. **Never fabricate test results or approvals.** Autopilot E2E proves completability only; it is not a human playtest.
- After each slice: `npm run typecheck`, `npm test`, `npm run build`, `npx playwright test` (add `E2E_SEED_JANY=1` locally). Record the real results in `docs/QA_RECORD.md`, then update PROJECT_STATE, TASK_TRACKER, CHANGELOG and DECISION_LOG. Commit locally; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- If time runs short: simplify mechanics; **never remove worlds, characters, the story or the finale.**
