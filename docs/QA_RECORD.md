# QA record

Results are **actual** runs on the development PC: Windows 11 Pro, Node 24.15.0, Google Chrome (installed), with a 1366×768 E2E viewport. Nothing here counts as human gameplay acceptance unless marked **OWNER**.

## Run log

### 2026-12-04 (night): desktop testing phase, test tools, migration safety (PHASE-01, TST-01, SAFE-01)
| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **0 errors** |
| Unit + API | `npm test` | **32/32** (6 files; new: automatic backup before a pending migration with content intact, and no backup when nothing is pending; preview may complete worlds out of order while the player gets 409) |
| Build | `npm run build` | OK |
| E2E (Chrome) | `E2E_SEED_JANY=1 npx playwright test` | **13/13 passed** (new TST-01: deep link into the last world, tools jump to world 1, finale preview shows the labelled sample greeting, give all keys, reset, project revision unchanged so content is untouched, Creator shortcuts present, no tools in Play) |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |

Defects found and fixed while building TST-01:
| ID | Defect | Found by | Fix |
|---|---|---|---|
| D-4 | "Give all keys" did nothing: worlds were completed before the prologue flag was set, so the unlock rule rejected them, and the error was swallowed | E2E TST-01 | Prologue is set first, then worlds in order; tool errors are now shown in the panel |
| D-5 | Jumping straight to a locked world in Preview and finishing it would show "That world is not unlocked yet" | Review while writing TST-01 | Preview progress may complete worlds in any order; Play still enforces the order |

**Not covered by automation (owner hands-on now):** fun, difficulty, visuals, character representation, story, controls, finale emotion, Creator ease of use.

### 2026-12-04 (evening): GitHub push, prerequisite checker, projector support, USB kit, branding (GH-01, DEV-018/019, BRD-01)
| Check | Command | Result |
|---|---|---|
| Repo visibility | `gh repo view egx77/GIFTQUEST` + anonymous API | `isPrivate: true`, `visibility: PRIVATE`; anonymous request → **404** |
| Pre-push audit | `node scripts/prepush-audit.mjs` | **PASS** (5 commits, 93 paths ever committed, none forbidden; 27 family/pet names absent from all commits; celebrant name absent from platform source in all commits; no secrets; no personal e-mail in content; no blob > 5 MB). First run flagged an e-mail: it came from commit **author headers** (the owner's own git identity), not file content. The scan was narrowed to diffs, and author metadata is noted in GH-01. |
| Push | `git push -u origin main` | `9468da8` pushed. The repo is still private and non-empty afterwards. |
| Typecheck | `npm run typecheck` | **0 errors** |
| Unit + API | `npm test` | **30/30** (5 files; new: brand.json valid, engine never reads branding, no hard-coded product name in UI/engine/server literals) |
| Build | `npm run build` | OK; external URLs in `dist/` are only spec/doc strings (w3.org, json-schema.org, react.dev, phaser.io), none loaded |
| E2E (Chrome) | `E2E_SEED_JANY=1 npx playwright test` | **12/12 passed** (new: 16:9 aspect ±0.02 and inside the viewport at 1366×768, 1280×800, 1920×1080, 1024×768, 1280×720 + full-screen in and out mid-world, no reset, no page errors; text size persists after reload and enlarges text; sound test runs; the corner full-screen button never overlaps the game picture and is hidden in full screen) |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |
| Prerequisite checker | `CHECK_PREREQUISITES.cmd` on the desktop | READY, 0 warnings. Correctly detected Windows 11, Node 24.15, Chrome, Git, the running service on 4222, **2 displays** (1600×900 + 1366×768) and 4 audio devices. **Not run on the laptop yet.** |
| Projector text sizes | `scripts/world-shots.mjs <id> <dir> 1280 720` with Extra-large text | Title, map, all 7 worlds, reunion and keys reviewed. Text fits. Found and fixed: the full-screen corner button overlapped **Next** in an exact 16:9 window, and the preview badge overlapped the HUD buttons. |
| Second monitor | headed Chrome on the 1366×768 secondary display | The game renders correctly there in a window. **Inconclusive for full screen:** automated Chrome reported full screen but did not resize its window. Real full screen on an external display remains a manual rehearsal item. |
| USB kit | `MAKE_USB_KIT` (scripted passphrase) → copy the kit to another folder → import → serve | **PASS**: kit 261 MB; no `data/`, `private/` or `.git` in the kit; import restored 2 projects; the server ran from the kit's components without `npm ci` (7 worlds / 28 characters / 0 validation errors, page 200). Rehearsal files deleted afterwards. |
| Sound | Sound test button | Verified only that it runs without errors (E2E). **Actually hearing it** through laptop speakers or HDMI is a manual check. |

### 2026-12-04 (late): laptop transfer, sample greetings, full screen (DEV-016/017, CNT-06)
| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **0 errors** |
| Unit + API | `npm test` | **27/27 passed** (4 files; new: transfer round trip with encryption and wrong passphrase, tamper/extra-entry/traversal rejection, malformed request → 4xx) |
| Build | `npm run build` | OK; scan of `dist/` finds **no external resource URLs** (only spec/doc strings such as w3.org namespaces) and no web fonts |
| E2E (Chrome) | `E2E_SEED_JANY=1 npx playwright test` | **10/10 passed** (new: 9 sample greetings labelled in the Creator and absent from play; 10 full-screen on/off via button and `F`) |
| Audit | `npm audit --omit=dev` | 0 vulnerabilities |
| **Clean-clone install rehearsal** (on the desktop, simulating the laptop) | `git clone` into a different folder **with spaces** → `npm ci` (31 s) → encrypted transfer export from the real data → wrong passphrase (rejected, nothing changed) → correct passphrase → `npm run build` → the clone's own E2E suite → serve the imported DB on a test port | **PASS.** The clone contains no `private/` or `data/`. After import: 2 projects, Jany project 28 characters, 4 private files restored, safety backup created. Clone E2E **8/8** (it was cloned before the 2 newest tests were added) incl. the 7-world run seeded from the *transferred* private files. Imported DB served: preview 9 sample greetings, play 0. Listener bound to 127.0.0.1 only. No dev-PC paths in the logs. **Media transfer** is proven by the unit test only, because the real project has no uploads yet. |
| Screen sizes | `node scripts/screen-sizes.mjs <dir>` | 1024×768, 1280×800, 1366×768, 1536×864 @125 %, 1920×1080, 2560×1600 @150 %: the 16:9 stage scales and letterboxes with **no scrolling**. Screenshots reviewed. |
| Launcher | parse check of `scripts/launcher.ps1` | 0 parse errors. The interactive EXPORT/IMPORT wrappers were **not** run by double-click (they prompt for a passphrase); the CLI commands they call were run above. **OWNER** to try them. |

### Defects found and fixed (late session)
| ID | Defect | Found by | Fix |
|---|---|---|---|
| D-3 | A DELETE request carrying `content-type: application/json` with an empty body returned **500** instead of 4xx | Applying the sample greetings via the API | Framework 4xx errors keep their status (`errors.ts`); regression test added |

### 2026-12-04 (night): P1, content seed and launcher
| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **0 errors** |
| Unit + API | `npm test` | **24/24 passed** (17 API, 4 progress/validation, 3 privacy) |
| Build | `npm run build` | OK (JS 1.65 MB raw / 453 KB gzip, mostly Phaser; served locally) |
| Dependency audit | `npm audit --omit=dev` | 0 vulnerabilities |
| E2E (Chrome) | `E2E_SEED_JANY=1 npx playwright test` | **8/8 passed** (details below) |
| Launcher | `START_JANY_GAME.cmd` cold; again while running; `STOP_JANY_GAME.cmd`; start again; start in its own console window | All behaved as designed. Daily backup `backup-20261204-…-daily` was created. Data (2 projects) was intact after stop/start. |
| Visual review | `scripts/screenshots.mjs`, `scripts/world-shots.mjs` | Developer reviewed screenshots of the title, prologue, map, all 7 worlds, the reunion and the keys. Fixed: title grid broken by the sparkles layer; map path misaligned; long map labels; "Determination" overflowing its key card. |

E2E tests (isolated data folder, port 4299):
1. Dashboard lists the demo; the creator opens.
2. Demo project full playthrough → finale; progress persists after reload; **no non-loopback requests**.
3. FR-019: an unapproved greeting is hidden in play and shown in preview.
4. DEV-014: a portrait is uploaded and replaced through the Characters UI and persists after reload.
5. **Jany project: 28 characters, 0 validation errors, all 7 worlds → finale, 7/7 keys saved, no non-loopback requests** (≈1 min).
6. Creator editors save and persist: Settings, DNA, Story line, World title + catch target, Finale message.
7. Export from the dashboard (`.giftquest.zip` download) → Import → a separate copy with the same worlds, characters and assets.
8. Backup via the UI → change data → Restore via the UI → change undone; a `before-restore` safety backup exists.

**Test-method limits:** the playthroughs use the **QA autopilot** (`?qa=1`), which steers the hero and selects cards through the real mechanics. It proves every world is completable and that state saves. It does **not** judge fun, difficulty, readability or pacing; that is the owner's playtest. Offline is checked by inspecting requests, not by unplugging the network.

### 2026-12-04 (night, later): owner feedback FIX-01…06, VIS-HERO
Commands run, real results:
- `npm run typecheck` → exit 0
- `npx vitest run` → **32/32** (6 files); the health check now reports `dbMigration: 3`
- `npm run build` → OK
- `E2E_SEED_JANY=1 npx playwright test` → **15/15** passed (1.9 min), including:
  - *FIX-01/02/04 timed collect*: the clock shows; pausing freezes it; at 0 the "Time's up" panel appears; **Try again** shows "try 2" with the count reset
  - *FIX-03/04 river rescue*: with 1 heart and fast drift, a character falls in → "Out of hearts" → Try again restores the heart
  - *Main project, all 7 worlds* with the new clocks and hearts: completed by the autopilot (the loop clicks **Try again** if an attempt fails; at most 3 retries per world are allowed)
- `npm audit` → 0 vulnerabilities
- Live database: migration 003 ran with an automatic `before-migration-003` backup; `private/jany/apply-risk.ts` took a `before-risk-update` backup and then set the risk values on the 7 worlds (merge only; other edits kept).
- Visual check (screenshots at 1366×768, live project): World 1 furniture + clock; World 2 river, hearts, warning rings; World 4 kittens + clock; finale reunion with the full-body celebrant in the centre. Found and fixed: a rescued dog covered the hero's face (followers now keep their distance and stay behind her).

**Not verified:** whether the clocks and heart counts feel right to a human. The autopilot only proves each stage can be completed. This needs the owner's playtest.

### 2026-12-04 (night, latest): FIX-07 realistic look
- `npm run typecheck` → exit 0 · `npx vitest run` → **32/32** · `npm run build` → OK · `E2E_SEED_JANY=1 npx playwright test` → **15/15** (2.9 min) · `npm audit` → 0
- Visual check of the live project (screenshots at 1366×768): Worlds 1–6 with the new scenery and characters; finale reunion. Found and fixed: the "Bugs/Fixes" column titles were unreadable on the dark city (they now have a white label); the emoji crown duplicated the drawn tiara; the market cobbles were too busy; the nose was asymmetric.
- Live data: `private/jany/apply-scenes.ts` set `theme.scene` on the 7 worlds (merge only). The service was restarted first, so the new schema field is stored.
- **Not verified:** how real uploaded photos look on the new bodies (no real photos yet; the head-circle placement is shared code and covered by the build only).

### 2026-12-04 (night, last): FIX-08 storybook detail
- `npm run typecheck` → exit 0 · vitest **32/32** · build OK · `E2E_SEED_JANY=1 npx playwright test` → **15/15** (1.8 min) · npm audit 0
- First full run after the furniture change: **2 failures**, both genuine:
  1. *Main project*: the autopilot failed World 1 four times in a row (1/6 in 40 s). The screenshot showed the hero stuck against the cupboard: the push-away steering stalled. Also, the hero's collision box had grown with her size.
  2. *Practice and demo*: after moving pickups to the feet, the autopilot still aimed the hero's middle, so it never reached the star.

  Fixed with a feet-level collision box, feet-based pickup and rescue, and grid route-planning. Re-run: 15/15.
- Visual check (live World 1): fixed a character hidden behind the wardrobe and tall furniture under the top bar.
- **Not verified by a human:** whether the 40 s World 1 clock is still fair with the new collision.

### 2026-12-05: FIX-11 realistic, symmetrical, vivid, smaller characters
- typecheck 0 · vitest **32/32** · build OK · `E2E_SEED_JANY=1 npx playwright test` → **15/15** (1.8 min; all 7 worlds still completable with the smaller hero)
- Screenshots: `data/screenshots/realistic-w1.png`, `realistic-w2.png`, `realistic-finale.png`. **Not yet judged by the owner.**

### 2026-12-04 (late night): FIX-10 glossy characters + Appearance
- Migration 004 applied on the live DB (automatic backup `before-migration-004`); health `dbMigration: 4`.
- `npm run typecheck` → exit 0 · vitest **32/32** · `E2E_SEED_JANY=1 npx playwright test` → **15/15** (2.1 min)
- Visual check (rendered sheet): the hero, both parents, two siblings and one dog match the owner's description of the photos (colours, hair, jewellery). **Resemblance not yet judged by the owner.**
- Fixed during the check: a gap between the dog/cat head and body (neck added).
- 2026-12-05: all 29 characters have a look (one pet added by the owner; the dog rescue now has 13 dogs). Size option: vitest 32/32, Playwright 15/15 (E2E_SEED_JANY=1), dogs world screenshot shows 0/13.

### 2026-12-04 (night, final): FIX-09 painted look
- `npm run typecheck` → exit 0 · vitest **32/32** · build OK · `E2E_SEED_JANY=1 npx playwright test` → **15/15** (1.8 min) · npm audit 0
- Visual iterations at 1366×768 on the live project:
  1. Bloom made the scene foggy → removed.
  2. Rays and warm light over the characters washed them out → moved behind them and reduced.
  3. The meadow was pale → repainted.
  4. Close-up (760 px): the rim light was too hard and the hair cap too thin → softened and given volume.
- **Not verified by a human:** whether the owner finds this close enough to the reference.

### Defects found and fixed this session
| ID | Defect | Found by | Fix |
|---|---|---|---|
| D-1 | Creator editors copied the selected item into a draft inside `useEffect`. An input event between the click and that effect edited the **previous** item's draft (for example, renaming World 2 changed World 1's draft). | E2E test 6 | `useDraft` hook re-syncs drafts during render (all editors). Test 6 now passes. |
| D-2 | Title screen layout broken; map path misaligned; label and key-card overflow | Visual review | CSS fixes |

## Acceptance criteria (owner's 18): status 2026-12-04

| # | Criterion | Status | Evidence / what is left |
|---|---|---|---|
| 1 | Launcher starts the app | **PASS (dev PC)** | Launcher runs above; repeat on the presentation device |
| 2 | Frontend ↔ backend communicate | **PASS** | All E2E |
| 3 | SQLite persists records | **PASS** | API tests |
| 4 | Data survives restart | **PASS** | API restart test; launcher stop/start |
| 5 | Media stored and retrieved | **PASS** | API upload/serve; E2E 4 |
| 6 | Character assets replaceable without code changes | **PASS** | E2E 4 |
| 7 | Creator supports personalisation | **PASS (automated)** | E2E 4 and 6 cover characters, settings, DNA, story, worlds and finale. Greetings, rewards and the asset library were built but are not yet exercised in E2E. **OWNER** to try. |
| 8 | All 7 worlds playable | **PASS (autopilot)** | E2E 5; **OWNER** human playtest pending |
| 9 | All 28 records present | **PASS** | E2E 5 (9 humans, 12 dogs, 7 cats) |
| 10 | Progress and rewards saved | **PASS** | API; E2E 5 |
| 11 | Finale reachable | **PASS** | E2E 2 and 5 reach the credits |
| 12 | Greetings presented | **PARTIAL** | Mechanism works: approved greetings shown, unapproved hidden. 9 **sample** greetings are labelled in the Creator and preview and hidden from the player (CNT-06, E2E 9). **No authentic greetings yet.** |
| 13 | Export and import work | **PASS** | API round trip with media; tamper and traversal rejected; E2E 7 via the UI |
| 14 | Backups restore | **PASS (test data)** | API + E2E 8 via the UI. Rehearse on the real data on Dec 8. |
| 15 | Works offline during gameplay | **PASS (request inspection)** | E2E 2 and 5: zero external requests. Unplugged run: Dec 8. |
| 16 | Engine runs a second project without core changes | **PASS** | The demo project plays start → finale on the same build |
| 17 | Intended device tested | **NOT DONE** | Presentation device = separate Windows laptop (DEV-016). Clean-clone install, transfer and USB kit rehearsed on the desktop only. **Owner:** run `CHECK_PREREQUISITES`, install and the rehearsal checklist in `docs/INSTALL_AND_TRANSFER.md` §E on the laptop by Dec 8. |
| 18 | No private assets in git or sent externally | **PASS** | `privacy.test.ts`; no git remote; loopback binding; E2E no external requests |

## Open limitations
| ID | Item | Severity | Plan |
|---|---|---|---|
| L-1 | All characters use generated cartoon placeholders (no photos or art yet) | Content | Owner uploads via Characters (no rebuild needed) |
| L-2 | No authentic greetings yet (9 labelled samples in place) | Content | Replace each sample's text, untick “sample”, tick approved |
| L-3 | No music supplied; sound effects are synthesised; sound is muted by default | Content | Optional |
| L-4 | The Story section uses a browser `confirm()` to delete a scene | Minor UX | Replace with a modal |
| L-5 | Running the launcher with its output piped (e.g. `… \| Select-String`) waits on the server's inherited handle | Dev-only | A normal double-click is unaffected (verified) |
| L-6 | First install needs internet for `npm ci` | Deployment | Install on the laptop while online (guide step A); play is offline |
| L-7 | Touch controls not tested on a real touch device | Minor | Desktop Chrome is the target |
| L-8 | Transfer import replaces everything (no merge); editing on two PCs in parallel would lose changes | Process | Edit on one PC at a time (guide §B) |
| L-9 | ~~GitHub push not done~~ Done (GH-01): private `egx77/GIFTQUEST`, audited before each push | — | — |
| L-10 | ~~Phaser graphics soft on large screens~~ Fixed (FIX-06): rendered at 2× (1920×1080) | — | — |
| L-12 | Clock/heart values are first guesses (autopilot timing only), not tuned by a human | Gameplay | Owner playtest → adjust in Creator → ⚠️ Risk |
| L-13 | Generated characters are now semi-realistic (FIX-07); real faces need the owner's photos | Content | Owner uploads any time |
| L-11 | Real full screen on an external display and actual audio output could not be verified automatically | Rehearsal | Guide §E checklist on the laptop and projector |

## 2026-12-05 — World 1 first-person block presentation trial

The live first world uses its original timed collect-and-deliver challenge with an opt-in first-person camera. A local backup preceded the revision-checked world update. The readback matched the previous world except for its view setting; the other six world records matched exactly.

Typecheck and production build passed. The 32 unit/backend tests passed. The existing 15-test Chrome suite passed with the private seed. A separate focused run passed both timed-room variants (overhead and first-person), including pause, failure, and retry. A Chrome check of the live first-person preview exercised turn, forward input, and pause/resume; QA steering completed all six deliveries with progress writes blocked. Owner evaluation of first-person controls, aesthetics and 40-second difficulty remains open.

## 2026-12-05 — World 1 third-person block presentation trial

The local World 1 preview uses a raised follow camera and a visible walking avatar. After backup, a revision-checked update selected the new view. World data readback confirmed only the first world's view changed. Chrome checks exercised walking, turning and pause/resume. Automated steering completed six deliveries with progress writes blocked. All 32 unit/backend tests and all 17 isolated Chrome tests passed, including the seven-world route to the finale. Owner evaluation of character proportions, camera comfort and delivery difficulty is pending.

## 2026-12-05 — World 1 seaside visual trial

32 unit/backend and 17 isolated Chrome tests passed during this iteration, including third-person retry and the private seven-world route. Typecheck and production build passed. Captured the live preview after the final terrace edge correction. Human visual acceptance is pending.

## 2026-12-05 — World 1 harbor refinement

Typecheck and production build passed. All 32 unit/backend tests and 17 isolated Chrome tests passed during this iteration, including private seven-world completion and third-person retry. Checked the expandable instructions in Chrome and captured the revised scene after steering and sidestepping. Owner visual review is pending.

## 2026-12-05 — World 1 human faces

Typecheck and production build passed. The 32 unit/backend tests and 17 isolated Chrome tests passed during this iteration. Captured front and side views by walking the avatar in the live preview, then inspected a crop of the final face. Owner likeness review is pending.

## 2026-12-05 — Curved World 1 avatar and harbor palette

Typecheck, build and 32 unit/backend tests passed. All 17 Chrome tests passed during the iteration. Backed up the local project before saving the hero appearance, verified the settings through the live API, and captured a front-facing gameplay frame in Chrome. Owner likeness and color review is pending.

## 2026-12-08 — Checkpoint: World 1 third-person trial + dormant chapter foundation

Combined working tree (World 1 visual trial, chapter schema/rules, migration 005, chapter progress endpoint; no world has a chapter configured, so play is unchanged). Updated the health test to expect migration 5. Typecheck clean · build passed · 32/32 unit+API · 17/17 Chrome E2E with `E2E_SEED_JANY=1` (incl. private seven-world route to the finale). Chapter player UI, chapter content and chapter tests are not built; no human playtest claimed.

## 2026-12-08 — ARC-01 Dog Dash (arcade bonus game)

Endless one-button game unlocked on the map after the finale has been seen (always in Preview). Best score kept server-side per player (`POST …/progress/:player/arcade`, keeps the max; PATCH cannot set it). Typecheck clean · build passed · 33/33 unit+API (new ARC-01 test: best kept, bad game/score rejected, preview separate) · 18/18 Chrome E2E with `E2E_SEED_JANY=1` (new ARC-01 test: locked in Play before the finale, start, game over, score saved, instant retry, back to map). Screenshots of ready/run inspected. Difficulty and fun are **not** human-tested yet.

## 2026-12-08 — ARC-00 Arcade screen + ARC-02 Yarn Grid

The map's 🕹️ Arcade button (after the finale; always in Preview) opens one screen listing every game with its best score. Yarn Grid: 8×8 block-placement puzzle, row/column clears, combos, cats cheer big clears, ends when nothing fits; mouse/touch drag or keyboard (1-3, arrows, Enter). Typecheck clean · build passed · 36/36 unit+API (new Yarn Grid rule tests) · 18/18 Chrome E2E with `E2E_SEED_JANY=1` (ARC-01 test now also opens the Arcade and places a Yarn Grid shape by keyboard). Screenshots inspected. Fun and difficulty not human-tested.

## 2026-12-08 — UX-01 usability pass (owner: "not understandable, not easy to use")

Plain-language labels (dashboard: ▶ Play the game / ✏️ Edit / 🧪 Test play; sidebar names without jargon; no "rev"/"Draft"; checklist without code paths). Dialogue has a visible Next ▶ button. Every world entered from the map opens a "How to play" card (goal, controls, clock/hearts, retry is safe) and the engine stays paused until Start; ❓ reopens it. Arcade button moved off the key bar. Softer cartoon shadow edge on portraits (no hard strip). Typecheck clean · build passed · 36/36 unit+API · 18/18 Chrome E2E (`E2E_SEED_JANY=1`). Screenshots of dashboard, map and How-to-play inspected. Owner has not yet confirmed which specific spots were confusing.

## 2026-12-08 — UX-02 editor and player wording (round 2)

No internal IDs in the editor (character lists, dropdowns, keys); page headings match the menu; Play/Test play links at the top of the sidebar; clicking a character scrolls to its editor; clearer greeting approval ("Real message …", guidance until it will appear, green confirmation when it will); "Preview" renamed "Test play" everywhere a person reads it; title screen has a visible sound on/off button (sound is off by default); dash renamed "Run faster with Shift". Checked in the owner's Chrome on the live app (characters, finale & greetings, settings, test tools, finale). 36/36 unit+API · 18/18 Chrome E2E (`E2E_SEED_JANY=1`).

## 2026-12-08 — ARC-03…07 five more arcade games

Food Rush (catch), Garden Merge (2048-style), Bug Squash (whack-a-mole), Tidy Up (sorting), Shop Stack (stacker), built on a shared arcade kit; every game has a start card, best score, game-over panel and keyboard + mouse/touch controls. Found and fixed in the owner's Chrome: the start key also dropped the first Shop Stack box (now ignored for 250 ms), colour emoji drawn faded (now always opaque), duplicate hearts. Typecheck clean · 40/40 unit+API (new rules tests for Garden Merge, Shop Stack, difficulty curves) · 19/19 Chrome E2E (`E2E_SEED_JANY=1`, new test opens and starts every game). Fun and difficulty not human-tested.

## 2026-12-08 — DAY-01…04 everyday features

Daily surprise (one message a day from a start date, written under Creator → Daily surprises; only messages ticked Ready reach the real player, and future ones are blanked by the server), daily challenge (one featured game a day with a target score), trophies (bronze/silver/gold per game plus collection trophies) and a sticker album of the cast (one sticker per round, extra for daily wins). No streaks and no penalty for missed days. Typecheck clean · 46/46 unit+API (new `daily.test.ts`: daily rotation, challenge completion, stickers, trophies, surprise dates/approval, snapshot hides future and unapproved surprises) · 20/20 Chrome E2E (`E2E_SEED_JANY=1`; new test writes a surprise in the editor, opens it on the map, and opens the challenge banner, trophies and album). Arcade tests now click the game cards, because the featured game appears twice. Not checked by hand in the owner's Chrome this round; fun and pacing not human-tested.

## 2026-12-08 — PLAY-01 presentation-ready: the game only

`START_JANY_GAME` now opens `#/game`, which goes straight to the chosen game in play mode (the most-edited game unless one is marked ⭐ on the dashboard); `OPEN_EDITOR` opens the editor. Editor → Start here has a "Get ready for the presentation" card that shows the real save and can start it fresh (keeps sound/text size/dash settings). Full play-mode walkthrough of a copy of the live Jany game (new dev tool `scripts/walkthrough.mjs`, separate data folder, autopilot): title → prologue → practice → all 7 worlds → finale → Arcade, 58 screens, 0 page errors. Fixed from the screenshots: World 2 intro said "Twelve dogs" while the world has 13 (live content corrected via the editor API, rev 419), arcade footer hidden under the cards, title buttons cut off at the bottom when a save exists. Play mode showed no test badges or tools; sample greetings stay hidden (0 of 9 approved), so the finale currently has no greetings. Typecheck clean · 47/47 unit+API (new start-game test) · 21/21 Chrome E2E (`E2E_SEED_JANY=1`; new test: fresh start from the editor, `#/game` opens play mode with no test labels). Not yet: install and rehearsal on the presentation laptop; human playtest.

## 2026-12-08 — PLAY-01b the plain address is the game

Owner opened http://127.0.0.1:4222 and got the editor dashboard (with the test and demo games): "still not ready". Now `/` and `#/game` open the game in play mode; the editor moved to `#/editor` (OPEN_EDITOR, editor links). Typecheck clean · 47/47 unit+API · 21/21 Chrome E2E (`E2E_SEED_JANY=1`; PLAY-01 test now opens `/`).
