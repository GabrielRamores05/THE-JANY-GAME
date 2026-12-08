# Task tracker

Legend: [ ] pending · [~] in progress · [x] done (evidence in `docs/QA_RECORD.md` / CHANGELOG)

## Owner testing feedback (2026-12-04/05)
- [x] FIX-09 painted look · [x] FIX-10 glossy characters + per-character Appearance (all 29 characters) · [x] FIX-11 realistic/symmetrical/smaller · [x] FIX-12 vivid colour (root cause: pastel themes) · [x] FIX-13 cel-shaded cartoon style — owner: "ok for now"
- [ ] Optional: owner uploads real photos/portraits per character
- [ ] L-12 human tuning of clocks and hearts · [ ] laptop install + rehearsal (target Dec 8)

## Gate 0 — readiness
- [x] Inspect Starter Kit; verify checksums; environment check — 2026-12-04
- [x] Readiness assessment — `docs/DEVELOPMENT_READINESS_ASSESSMENT.md`
- [x] Owner authorisation; DEV-009…DEV-015; content decisions — 2026-12-04
- [x] Presentation device confirmed: separate Windows laptop (DEV-016)

## P0 — foundation (DEV-015) · FR-001, FR-002
- [x] Local git, .gitignore (private/, data/, exports, secrets, builds)
- [x] Pinned deps + lockfile; `npm audit` 0 vulnerabilities
- [x] Shared schema v1 (zod), validation, progress rules, templates
- [x] SQLite schema + migration 001; repositories; transactions; revision conflicts
- [x] File store (sniffing, limits, safe names, atomic writes)
- [x] API (/api/v1) with loopback Host/Origin guard
- [x] Export/import `.giftquest.zip` with media; backup/restore with safety backup; CLI
- [x] Synthetic demo fixture

## P1 — creator + engine + player · FR-003…FR-025
- [x] Dashboard (create/continue/duplicate/delete/import/export)
- [x] Overview & release checklist; Game Settings (hero, messenger, dash, prologue, title media)
- [x] Celebrant DNA (Typeform-style)
- [x] Characters with 5 replaceable slots + permission (DEV-014)
- [x] Story & Dialogue (Twine-style flow, fiction/authentic, approval, voice clips)
- [x] Worlds & Challenges (mechanic picker + editors, cast, theme, media, reorder)
- [x] Rewards/Keys; Finale & Greetings; Asset Library; Export & Backup
- [x] Phaser engine: collect (+drop zones, wanderers/mischief), rescue, catch, match, order; dash; touch controls
- [x] Player: title, prologue, practice, map, intro/outro, reward, finale (reunion, keys, narrator, greetings, reasons, gift, birthday, credits)

## P2 — THE JANY GAME content
- [x] Private seed: 28 characters (H01–H09, D01–D12, C01–C07), 7 worlds per Annex B, 7 keys, prologue, intros, finale
- [x] Messenger = a configurable existing dog; W6–7 family cast configurable
- [ ] Owner: photos / cartoon portraits / sprites + permissions (Creator → Characters)
- [x] 9 labelled sample greetings (CNT-06), preview-only
- [ ] Owner: replace samples with authentic greetings (untick sample, approve)
- [ ] Owner (optional): 22 reasons, gift reveal, music, backgrounds
- [ ] Content freeze target Dec 7 18:00 (editing still allowed Dec 8)

## P3 — launcher, tests, docs
- [x] START/STOP/BACKUP launchers; fixed port 4222; recovery messages; daily backup
- [x] Tests: API 17, unit 7, E2E 8 (full 7-world run, editors, UI export/import, UI backup/restore, offline assertion, privacy guard)
- [x] Docs: README, AGENTS, CLAUDE, amendments, database, traceability, QA record

## Desktop hands-on phase (PHASE-01)
- [x] Preview test tools + deep links + Creator shortcuts (TST-01)
- [x] Backup before DB migrations; launcher restarts after updates (SAFE-01)
- [x] Owner testing guide `docs/OWNER_TESTING_GUIDE.md`
- [x] FIX-01…05 risk in every stage (clock/hearts, fail → try again with new arrangement), solid furniture, river rescue, kittens hiding yarn
- [x] VIS-HERO celebrant bigger + full body in the finale; FIX-06 2× rendering
- [ ] Owner: playtest the new clocks/hearts and tune them (Creator → ⚠️ Risk)
- [x] FIX-07 realistic look: semi-realistic characters + drawn scenery per world
- [ ] Owner: upload real photos/portraits (any time; Creator → Characters) and check how they sit on the new bodies
- [ ] Owner: play and evaluate (fun, visuals, characters, story, difficulty, controls, finale, Creator) → feedback
- [ ] Developer: iterate on the feedback

## Laptop transfer (DEV-016/017) — later, preferably by Dec 8
- [x] Transfer file (encrypted, checksummed) + EXPORT_/IMPORT_PERSONAL_CONTENT launchers
- [x] Full-screen mode; screen-size check; offline resources verified; Node 24 pinned
- [x] Install/transfer/recovery guide `docs/INSTALL_AND_TRANSFER.md`
- [x] Clean-clone install + transfer rehearsal on the desktop
- [x] Private repo `egx77/GIFTQUEST` verified private; history audit; first push (GH-01)
- [x] Prerequisite checker; projector/TV support (text size, sound test, full screen, letterbox); USB kit; branding config (DEV-018/019, BRD-01)
- [ ] Owner: `CHECK_PREREQUISITES` on the laptop → install (guide §A) + transfer (§B)
- [ ] Owner: put the Node.js 24 installer into the USB kit's `prerequisite-installers`

## Dec 8 — integration & rehearsal
- [ ] Manual backup before editing (BACKUP_JANY_GAME)
- [ ] Owner full human playthrough (fun, difficulty, readability) → fix list
- [ ] Restore rehearsal on real data via the UI (then restore the latest)
- [ ] Unplugged-network run
- [ ] Laptop run: guide §E checklist (installation, persistence, media, offline, 7 worlds + finale, full screen, projector/TV, sound, backup/restore, USB kit)
- [ ] Export a `.giftquest.zip` safety copy to a private USB stick (owner)
- [ ] Minor: replace `confirm()` in Story with a modal (L-4)

## Dec 9 — acceptance & presentation
- [ ] Owner acceptance of the 18 criteria (`docs/QA_RECORD.md`)

- [ ] Owner plays the World 1 seaside trial and reviews avatar scale and camera framing.

- [ ] Owner reviews the harbor preview in motion, including turning and carrying an item.

- [ ] Owner reviews the updated human faces from the front and side during World 1 gameplay.

- [ ] Owner reviews the new curved silhouette, harbor colors and individualized face at gameplay size.

- [x] ARC-01 Dog Dash bonus game (evidence: QA_RECORD 2026-12-08)
- [ ] Owner plays Dog Dash and tunes difficulty (gap/speed in `frontend/src/player/DogDash.tsx`: `gapFor`, `speedFor`)
- [ ] Laptop install + rehearsal (docs/INSTALL_AND_TRANSFER.md) — before Dec 9
- [ ] After Dec 9: more arcade games (e.g. Yarn Grid, Food Rush); decide on the paused mystery redesign

- [x] ARC-00 Arcade screen + ARC-02 Yarn Grid (evidence: QA_RECORD 2026-12-08)
- [ ] After Dec 9 (owner chose all): Food Rush, Garden Merge, Bug Squash, Tidy Up, Shop Stack; Daily Surprise, Daily Challenge, Trophies, Collection album. Device: laptop only.
- [ ] Owner: list the parts of the app that are hard to understand or use (reported 2026-12-08)

- [x] UX-01 first usability pass (QA_RECORD 2026-12-08); owner to point out any remaining confusing spots

- [x] ARC-03…07 Food Rush, Garden Merge, Bug Squash, Tidy Up, Shop Stack (QA_RECORD 2026-12-08)
- [x] DAY-01…04 Daily Surprise, Daily Challenge, Trophies, Collection album (QA_RECORD 2026-12-08)
- [x] PLAY-01 START opens the game only; OPEN_EDITOR for editing; fresh start before the presentation (QA_RECORD 2026-12-08)
- [ ] Owner: real finale greetings (9 samples are hidden; finale shows none until real ones are approved)
- [ ] Owner: write the daily surprise messages (Creator → Daily surprises) and tick Ready
