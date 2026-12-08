# Project state

**Last updated:** 2026-12-05 (early morning)

**Latest (owner PHASE-01 testing):** FIX-09…FIX-13 done and pushed (last commit `7896609`). Characters are now cel-shaded cartoon figures in vivid colour, symmetrical, ~20% smaller in play; every person and pet has an Appearance (`character.look`, migration 004) set from the owner's photos via the private `private/jany/apply-looks.ts`. A 13th dog was added (private seed + live DB; rescue = 13). Owner verdict 2026-12-05: "this is ok for now". Open: owner photo uploads (optional), human tuning of clocks/hearts (L-12), laptop install + rehearsal by Dec 8.

- **Phase:** P0–P3 code complete; laptop-transfer tooling done (DEV-016/017); sample greetings in place (CNT-06). The game is playable end to end with editable placeholders. Remaining work: **owner content, private-repo push (needs owner authorisation), laptop install + rehearsal by Dec 8**.
- **Authorisation:** Master Development Authorization 2026-12-04 (DEV-009…DEV-015, content decisions). See DECISION_LOG.md.
- **Run it:** `START_JANY_GAME.cmd` → http://127.0.0.1:4222. Data lives in `data/` (gitignored); daily backup on launch.
- **Projects in local DB:** THE JANY GAME — LEVEL 22 (28 characters, 7 worlds, 7 keys, finale; imported from `private/jany/jany.project.json`) and the synthetic demo "Rosa's Garden of Wonders".
- **Phase (PHASE-01):** hands-on owner testing and iteration **on the desktop**. Laptop install later (preferably by Dec 8). Not final; changes come from owner feedback. Guide: `docs/OWNER_TESTING_GUIDE.md` (Preview → 🧪 Test tools).
- **Latest owner feedback done (FIX-01…06, VIS-HERO):** every stage has risk (clock/hearts; failing restarts it with a new arrangement), solid furniture in World 1, river rescue in World 2, kittens hide yarn in World 4, celebrant bigger and full-body in the finale, 2× rendering. **FIX-07:** semi-realistic characters and drawn scenery per world. **Open:** real photos from the owner (any time), human tuning of clocks/hearts (L-12).
- **Tests (actual, 2026-12-04 night, later):** typecheck clean · 32/32 unit+API · 15/15 Chrome E2E · npm audit 0 · pre-push audit PASS. Details: `docs/QA_RECORD.md`.
- **Acceptance (18):** 16 pass (some with noted limits: #8 autopilot only, #14 test data only, #15 request inspection), #12 partial (no real greetings yet), **#17 not done** (presentation device).
- **Spec (read-only):** `…\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`.
- **GitHub:** private `egx77/GIFTQUEST` (GH-01), `main` pushed after the audit. Push only tested milestones; run `node scripts/prepush-audit.mjs` first.
- **Presentation device:** a separate Windows laptop. Run `CHECK_PREREQUISITES` → clone → START → `IMPORT_PERSONAL_CONTENT`. Plan B: `MAKE_USB_KIT`. Projector/TV: full screen, text size, sound test. Guide: `docs/INSTALL_AND_TRANSFER.md`.
- **Branding:** platform identity in `shared/brand.json` (BRD-01).
- **Next:** owner plays and evaluates on the desktop → feedback → iterative fixes and improvements → owner content (photos, greetings) → later: laptop install + rehearsal (guide §A–E), preferably by Dec 8 → Dec 9 acceptance.
- **Open owner questions:** result of `CHECK_PREREQUISITES` on the laptop; venue display (projector/TV, HDMI?) once known.

World 1 has a local seaside terrace visual trial ready for owner review.

World 1’s current local preview includes a harbor, a revised walking avatar, and an expandable objective panel.

The World 1 face refinement is available in the local preview for owner review.

The World 1 preview now uses optional per-character facial proportions from the local project.

**2026-12-08:** Checkpoint committed and pushed (`f0a3b95`, 32/32 + 17/17). New **Dog Dash** bonus game (ARC-01): unlocked on the map after the finale, best score saved; 33/33 unit+API, 18/18 Chrome. The college mystery redesign (Kilo plan, chapter backend dormant) is paused until after Dec 9. **Next:** laptop install + rehearsal, owner plays Dog Dash.

**2026-12-08 (later):** Arcade has 7 games (ARC-01…07) plus everyday features (DAY-01…04: daily surprise, daily challenge, trophies, sticker album); `e40e4ca`, 46/46 unit+API, 20/20 Chrome. **Next:** owner writes the daily surprise messages, laptop install + rehearsal for Dec 9, human playtest.

**2026-12-08 (evening):** PLAY-01: START opens the game only, OPEN_EDITOR opens the editor, one-click fresh start; full play-mode walkthrough of the live game clean. 47/47, 21/21. **Next (owner):** real greetings, laptop install via `git pull` + transfer file, Start Jany's game fresh, rehearsal.
