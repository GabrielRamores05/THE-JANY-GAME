# Project state

**Last updated:** 2026-12-04 (night)

- **Phase:** P0–P3 code complete; laptop-transfer tooling done (DEV-016/017); sample greetings in place (CNT-06). The game is playable end to end with editable placeholders. Remaining work: **owner content, private-repo push (needs owner authorisation), laptop install + rehearsal by Dec 8**.
- **Authorisation:** Master Development Authorization 2026-12-04 (DEV-009…DEV-015, content decisions). See DECISION_LOG.md.
- **Run it:** `START_JANY_GAME.cmd` → http://127.0.0.1:4222. Data lives in `data/` (gitignored); daily backup on launch.
- **Projects in local DB:** THE JANY GAME — LEVEL 22 (28 characters, 7 worlds, 7 keys, finale; imported from `private/jany/jany.project.json`) and the synthetic demo "Rosa's Garden of Wonders".
- **Tests (actual, 2026-12-04 evening):** typecheck clean · 30/30 unit+API · 12/12 Chrome E2E · pre-push audit PASS · clean-clone, transfer and USB-kit rehearsals PASS · prerequisite checker READY on the desktop. Details: `docs/QA_RECORD.md`.
- **Acceptance (18):** 16 pass (some with noted limits: #8 autopilot only, #14 test data only, #15 request inspection), #12 partial (no real greetings yet), **#17 not done** (presentation device).
- **Spec (read-only):** `…\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`.
- **GitHub:** private `egx77/GIFTQUEST` (GH-01), `main` pushed after the audit. Push only tested milestones; run `node scripts/prepush-audit.mjs` first.
- **Presentation device:** a separate Windows laptop. Run `CHECK_PREREQUISITES` → clone → START → `IMPORT_PERSONAL_CONTENT`. Plan B: `MAKE_USB_KIT`. Projector/TV: full screen, text size, sound test. Guide: `docs/INSTALL_AND_TRANSFER.md`.
- **Branding:** platform identity in `shared/brand.json` (BRD-01).
- **Next:** laptop: prerequisites + install (guide §A) → transfer (§B) → owner content in the Creator (target Dec 7 18:00) → USB kit (§C) → rehearsal incl. projector and sound (§E) by Dec 8 → Dec 9 acceptance.
- **Open owner questions:** result of `CHECK_PREREQUISITES` on the laptop; venue display (projector/TV, HDMI?) once known.
