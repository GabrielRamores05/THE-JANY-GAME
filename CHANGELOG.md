# Changelog

## 2026-12-04 (night) — playable release candidate
- **Creator Dashboard:** dashboard; and the workspace sections Overview/checklist, Game Settings, Celebrant DNA, Characters (5 replaceable slots), Story & Dialogue, Worlds & Challenges, Rewards, Finale & Greetings, Asset Library, Export & Backup.
- **Player:** title, prologue dialogue, practice area, world map with keys, world intros, Phaser challenges with HUD/pause/retry/mute, reward screen, finale sequence, credits/replay; preview mode with separate progress.
- **Engine:** collect (drop zones, wandering cats with mischief), rescue (parade), catch, match, order; dash; touch controls; a QA autopilot behind `?qa=1`.
- **Content:** private seed for THE JANY GAME — LEVEL 22 (gitignored) imported into the local DB.
- **Launcher:** `START_JANY_GAME.cmd`, `STOP_JANY_GAME.cmd`, `BACKUP_JANY_GAME.cmd` (fixed 127.0.0.1:4222, recovery messages, daily backup).
- **Tests:** Playwright E2E in installed Chrome (8), unit tests for progress, validation and privacy (7). Results: `docs/QA_RECORD.md`.
- **Fixed D-1:** creator editors could apply an edit to the previously selected item (stale draft race); new `useDraft` hook.
- **Docs:** README, AGENTS.md, CLAUDE.md updated; DECISION_LOG (DEV-009…015, content decisions, I-1…I-12 resolved); `docs/IMPLEMENTATION_AMENDMENTS.md`, `docs/DATABASE.md`, `docs/TRACEABILITY.md`, `docs/QA_RECORD.md`.
- **Fixes found during visual QA:** title-screen grid, map path alignment, map label width, key-card overflow.

## 2026-12-04 (afternoon) — P0 backend foundation (`a4ba094`)
- Node 24 + Fastify + `node:sqlite`; schema migration 001; repositories; file store; `/api/v1`; export/import zip; backup/restore; CLI; demo fixture; 17 API tests passing.

## 2026-12-04 (morning)
- Inspected the Development Starter Kit v1.0 (read-only); verified 84/84 SHA-256 checksums; readiness assessment and tracking files.
