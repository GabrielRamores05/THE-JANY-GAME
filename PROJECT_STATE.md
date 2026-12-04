# Project state

**Last updated:** 2026-12-04 (night)

- **Phase:** P0–P3 code complete and tested on the dev PC. The game is playable end to end. Remaining work is **content (photos, art, greetings, music), owner playtest, and the presentation-device test**.
- **Authorisation:** Master Development Authorization 2026-12-04 (DEV-009…DEV-015, content decisions). See DECISION_LOG.md.
- **Run it:** `START_JANY_GAME.cmd` → http://127.0.0.1:4222. Data lives in `data/` (gitignored); daily backup on launch.
- **Projects in local DB:** THE JANY GAME — LEVEL 22 (28 characters, 7 worlds, 7 keys, finale; imported from `private/jany/jany.project.json`) and the synthetic demo "Rosa's Garden of Wonders".
- **Tests (actual, 2026-12-04):** typecheck clean · 24/24 unit+API · 8/8 Chrome E2E (full 7-world playthrough, editors, UI export/import, UI backup/restore) · launcher checks. Details: `docs/QA_RECORD.md`.
- **Acceptance (18):** 16 pass (some with noted limits: #8 autopilot only, #14 test data only, #15 request inspection), #12 partial (no real greetings yet), **#17 not done** (presentation device).
- **Spec (read-only):** `…\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`.
- **Next:** owner content input via the Creator (target Dec 7 18:00) → Dec 8 full test, backup/restore rehearsal on real data, unplugged offline run, presentation-device run → Dec 9 acceptance.
- **Open owner questions:** Is this PC the presentation device? Who supplies greetings, and by when? Any real photos or cartoon art to upload (permissions recorded per person)?
