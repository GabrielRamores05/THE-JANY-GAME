# Project state

**Last updated:** 2026-12-04 (night)

- **Phase:** P0–P3 code complete; laptop-transfer tooling done (DEV-016/017); sample greetings in place (CNT-06). The game is playable end to end with editable placeholders. Remaining work: **owner content, private-repo push (needs owner authorisation), laptop install + rehearsal by Dec 8**.
- **Authorisation:** Master Development Authorization 2026-12-04 (DEV-009…DEV-015, content decisions). See DECISION_LOG.md.
- **Run it:** `START_JANY_GAME.cmd` → http://127.0.0.1:4222. Data lives in `data/` (gitignored); daily backup on launch.
- **Projects in local DB:** THE JANY GAME — LEVEL 22 (28 characters, 7 worlds, 7 keys, finale; imported from `private/jany/jany.project.json`) and the synthetic demo "Rosa's Garden of Wonders".
- **Tests (actual, 2026-12-04 late):** typecheck clean · 27/27 unit+API · 10/10 Chrome E2E · clean-clone install + encrypted transfer rehearsal PASS · screen sizes 1024×768…2560×1600 OK. Details: `docs/QA_RECORD.md`.
- **Acceptance (18):** 16 pass (some with noted limits: #8 autopilot only, #14 test data only, #15 request inspection), #12 partial (no real greetings yet), **#17 not done** (presentation device).
- **Spec (read-only):** `…\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`.
- **Presentation device:** a separate Windows laptop. Program via private GitHub (**not pushed: awaiting repo + authorisation**); personal content via `EXPORT_/IMPORT_PERSONAL_CONTENT.cmd` on USB. Guide: `docs/INSTALL_AND_TRANSFER.md`.
- **Next:** owner creates the private repo and authorises the push → laptop install (guide §A) → transfer (§B) → content replacement in the Creator (target Dec 7 18:00) → laptop rehearsal (§C) by Dec 8 → Dec 9 acceptance.
- **Open owner questions:** the private repository URL and push authorisation; whether the laptop has Node 24 + Chrome (or internet for setup); whether a projector/TV will be used (check its resolution in rehearsal).
