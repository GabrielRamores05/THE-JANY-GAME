# Changelog

## 2026-12-05 — cel-shaded cartoon characters (FIX-13)
- Flat bold colours with a crisp shadow, outlines, bigger heads and expressive eyes.

## 2026-12-05 — vivid colour (FIX-12)
- Scenes, furniture, clothes and coats in saturated colour instead of pastels.

## 2026-12-05 — realistic, symmetrical, vivid, smaller characters (FIX-11)
- Realistic proportions and faces; symmetrical pose and markings; vivid clothes/coats and scene colour; characters ~20% smaller.

## 2026-12-04 (late night) — glossy characters and Appearance (FIX-10)
- Glossy 3D-movie-style characters (rounded shading, specular highlights, big glossy eyes).
- Creator → Characters → **Appearance**: skin/fur, hair, eyes, hair style (incl. big curly), earrings, hair clip, pearls, moustache & goatee.
- Migration 004 (`characters.look`).
- Appearance also offers glasses, long-curly hair, dog ears (floppy/pointy), dog markings (eye patch / dark muzzle), cat patterns (tabby, plain, tuxedo, calico) and **size in the worlds** (small → biggest).

## 2026-12-04 (night, final) — painted look (FIX-09)
- Painterly characters: expressive glossy eyes, layered hair, cel-shading, rim light, boots and belts, texture filter.
- Atmosphere: mountains in haze, sun rays, light motes, rich painted meadow, brush texture, colour grade.

## 2026-12-04 (night, last) — storybook detail (FIX-08)
- Drawn furniture for put-away spots; gold "belongs here" badges; outlined labels; no pasted edge decor.
- Breathing and walking animation; painted grain and warm light.
- Feet-level collision for the hero; furniture keeps clear of characters; route-planning QA autopilot.

## 2026-12-04 (night, latest) — realistic look (FIX-07)
- Semi-realistic generated characters (people, dogs, cats; celebrant in a gown with a tiara). Photos/portraits uploaded later become their faces.
- Drawn scenery per world (`theme.scene`: house, meadow, village, farm, market, city) with a Creator selector; vignette; river with depth.
- Readable match-column titles; no emoji crown over the tiara.

## 2026-12-04 (night, later) — owner feedback: risk in every stage, celebrant in focus
- **FIX-04 Risk for every challenge:** clock and/or hearts (Creator → Worlds & Challenges → ⚠️ Risk). Failing shows "Time's up!" / "Out of hearts!" → **Try again** restarts the stage with a new arrangement. DB migration 003 (`challenges.risk`), with an automatic backup first.
- **FIX-01** World 1: 15-chore pool, 6 per try, 40 s. **FIX-02** furniture spots are solid (walk up to them, not over them).
- **FIX-03** Rescue danger (river/cliff): dogs drift toward it; a fall costs a heart; warning rings. World 2: river, 90 s, 3 hearts.
- **FIX-05** Kittens kick **and hide** yarn (World 4, 60 s). Wrong matches/order steps and missed treats cost hearts (Worlds 3, 5–7).
- **VIS-HERO** Celebrant bigger in every world (👑, golden glow); finale reunion shows her full body in the centre with everyone around her.
- **FIX-06** Game canvas rendered at 2× (sharp on TVs/projectors).
- **Tests:** 32 unit/API, 15 E2E.

## 2026-12-04 (night) — desktop testing phase
- **TST-01 Test tools (Preview only):** play any world, preview the finale, prologue, map, title, give all keys, reset test progress, reload content, open the Creator. Deep links `#/preview/<id>/world/<wid>` and `/finale`. Creator buttons **▶ Test this world** and **🏰 Preview finale**. Preview progress may complete worlds in any order.
- **SAFE-01:** automatic backup before database migrations; the launcher restarts the service after program updates.
- **Fixed D-4, D-5** (see QA record).
- **Docs:** `docs/OWNER_TESTING_GUIDE.md`; DECISION_LOG PHASE-01, TST-01, SAFE-01.
- **Tests:** 32 unit/API, 13 E2E.

## 2026-12-04 (evening) — GitHub, laptop readiness, projector support, USB kit, branding
- **GH-01:** private remote `egx77/GIFTQUEST`; `scripts/prepush-audit.mjs` (privacy, secrets and size over the whole history; remote must be private); first push.
- **DEV-018:** `CHECK_PREREQUISITES.cmd`; Settings → Text size (Normal/Large/Extra large), 🔊 Sound test, full-screen toggle; the corner full-screen button only appears in letterbox space; preview badge moved off the HUD; `scripts/screen-sizes.mjs`; `world-shots.mjs` takes a viewport size.
- **DEV-019:** `MAKE_USB_KIT.cmd` (offline program copy + encrypted content + README).
- **BRD-01:** `shared/brand.json` single source for platform name, logo, tagline, colours and metadata; launcher heading from the brand + `-Title`.
- **Docs:** install guide rewritten (prerequisites, projector/TV, USB kit, Dec 8 rehearsal checklist, recovery); DECISION_LOG GH-01, DEV-018/019, BRD-01.
- **Tests:** 30 unit/API, 12 E2E.

## 2026-12-04 (late) — laptop transfer, sample greetings, full screen
- **DEV-016 transfer file:** `EXPORT_PERSONAL_CONTENT.cmd` / `IMPORT_PERSONAL_CONTENT.cmd` move the DB, media and `private/` as one encrypted, checksummed `.gqtransfer` file; safety backup before import; CLI `transfer-export`/`transfer-import`.
- **DEV-017:** full-screen mode (button, title menu, `F`); screen-size check script; Node 24 pinned (`engines`, `.nvmrc`).
- **CNT-06:** greetings get an `isSample` flag (migration 002), labelled in the Creator and preview, hidden from the player unless approved; 9 private sample greetings.
- **Fixed D-3:** malformed requests returned 500 instead of 4xx.
- **Docs:** `docs/INSTALL_AND_TRANSFER.md`; DECISION_LOG DEV-016/017, CNT-06/07, DEV-011 amended; QA record.
- **Tests:** 27 unit/API, 10 E2E; clean-clone install rehearsal.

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

## 2026-12-05 — World 1 seaside trial

Updated the third-person block view with a raised camera, molded avatars, studded paths, contact shadows and an ocean backdrop.

World 1 harbor refinement adds cottages, a beacon, a sailboat, water reflections and garden borders. Avatar legs, sleeves and long hair have segmented silhouettes. The stage title expands to show its objective and controls.

Refined human avatar faces in the third-person trial with a shaped jaw, dimensional nose and ears, eyelids, blinking, brows and a swept hairline.

Rounded the third-person body contours, reshaped long hair and rebalanced the harbor palette. Added optional facial proportions to the appearance contract.

## 2026-12-08 — Dog Dash (ARC-01)
- New bonus game unlocked after the finale: a dog floats on birthday balloons; tap or Space to rise, pass gates, grab treats, and a pup from the cast joins every 5 gates. Short rounds, instant retry, best score saved. Choose which dog flies. Also in Preview → Test tools.

## 2026-12-08 — Arcade screen and Yarn Grid (ARC-00, ARC-02)
- One 🕹️ Arcade screen on the map lists the bonus games with best scores.
- Yarn Grid: drag yarn shapes onto a loom, fill rows/columns to clear them, build combos; the cats cheer big clears.

## 2026-12-08 — Easier to use (UX-01)
- Clearer buttons and names everywhere (Play the game / Edit / Test play; About the birthday person; Photos & media …).
- "How to play" card before each world, with a ❓ button to see it again; the game waits until you press Start.
- Next ▶ button in conversations; Arcade button no longer covers the keys; softer face shading.

## 2026-12-08 — Easier to use, round 2 (UX-02)
- No codes like "H01" or "(D01)" anywhere; menu names and page headings match; Play links at the top of the menu.
- Greetings say exactly how to make them appear in the finale, and confirm when they will.
- "Preview" is now called "Test play"; a Sound on/off button on the title screen.

## 2026-12-08 — Five more arcade games (ARC-03…07)
- Food Rush, Garden Merge, Bug Squash, Tidy Up and Shop Stack join Dog Dash and Yarn Grid in the 🕹️ Arcade: one game for every world.

## 2026-12-08 — Everyday features (DAY-01…04)
- 🎁 Today's surprise on the map after the finale: one new message a day, written under Creator → Daily surprises.
- Daily challenge in the Arcade: one featured game a day with a target score.
- Trophies and a sticker album of the cast, earned by playing.

## 2026-12-08 — Presentation-ready start (PLAY-01)
- `START_JANY_GAME` opens straight into the game; the new `OPEN_EDITOR` opens the editor.
- Editor → Start here → "Get ready for the presentation": start Jany's game fresh with one click.
- Title screen buttons fit on screen; Arcade footer no longer hidden; World 2 intro counts 13 dogs.

## 2026-12-08 — The plain address opens the game (PLAY-01b)
- http://127.0.0.1:4222 now always opens Jany's game; the editor is at `#/editor` (OPEN_EDITOR).
