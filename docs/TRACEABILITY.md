# Requirements traceability (B-scope)

Key to evidence: **API** = `tests/backend/api.test.ts`, **UNIT** = `tests/unit/*`, **E2E** = `tests/e2e/play.spec.ts` (installed Chrome), **MAN** = manual check by the developer (screenshots), **OWNER** = pending owner acceptance.

| Req | Summary | Implementation | Evidence |
|---|---|---|---|
| FR-001 | Dashboard: create / continue | `creator/Dashboard.tsx`, `POST/GET /projects` | API QA-001; E2E dashboard |
| FR-002 | Multiple projects, isolated | composite keys; `projectService` | API QA-001, QA-002 (duplicate) |
| FR-003 | Celebrant DNA (12 categories, partial, source, approval) | `DnaSection.tsx`; `celebrant_profiles.dna` | API "partial DNA" |
| FR-005–007 | Characters: add/edit, species, relationship, permission, hero | `CharactersSection.tsx`; `characters` | API QA-006, in-use delete; E2E roster |
| FR-008 / DEV-014 | Replaceable photo, portrait, sprite, voice, video per character | `character_assets`; slots UI; engine `artPlan` | API upload/replace; E2E DEV-014 |
| FR-009–010 | Story & dialogue; fiction vs authentic; approval | `StorySection.tsx`; `scenes`/`dialogues`; `toPlayableSnapshot` | API QA-010/QA-020; UNIT snapshot |
| FR-011–012 | Worlds: ordered, themed, cast | `WorldsSection.tsx`; `worlds` | API reorder, edit-one-world |
| FR-013–014 | Challenges: collect(+drop zones, wanderers), rescue, catch, match, order | `engine/src/WorldScene.ts`; `zMechanicConfig` | E2E full playthrough (7 worlds, all mechanics); API unsupported mechanic rejected (QA-004) |
| FR-015 | Optional ability (dash), never required | engine dash; settings toggle | E2E completes without dash use |
| FR-016 | Rewards / keys, once each; finale gate | `shared/progress.ts`; `/progress/.../complete` | API keys-once; UNIT progress rules |
| FR-017, FR-020 | Finale: reunion, keys revealed, narrator, birthday message, credits/replay | `FinaleScreen.tsx` | E2E reaches the credits; birthday message seen |
| FR-019 | Authentic greetings shown only when approved | snapshot filter; Finale & Greetings section | API; E2E FR-019 |
| FR-023 / FR-036 | Validation and release checklist | `shared/validate.ts`; Overview | UNIT validation; API |
| FR-024 | Player: title, prologue, practice, map, HUD, pause/retry, mute, reduced motion | `player/*` | E2E playthrough; MAN screenshots |
| FR-025 | Saved progress, continue, new game, preview isolation | `progress` table; PlayerApp | API; E2E reload → "Continue Adventure" |
| FR-028 / DEV-009 | Export/import (with media); backup/restore | `packageService`, `backupService`, BackupPanel, CLI | API round-trip, tamper/traversal, backup/restore; launcher daily backup (MAN) |
| DEV-012 | Fixed origin + launcher | `shared/ports.ts`; `scripts/launcher.ps1` | MAN (cold start, already running, stop, restart, own console) |
| DEV-015 | Local backend, SQLite, storage | `backend/` | API suite (17) |
| NFR privacy | Loopback only; no private data in git; no external calls | `app.ts` host/origin guard; `.gitignore` | API host guard; UNIT privacy; E2E no-external-requests |
| Reuse | A second project runs on the same engine without code changes | `fixtures/demoProject.ts` | E2E demo playthrough |
