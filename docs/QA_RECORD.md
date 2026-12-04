# QA record

Results are **actual** runs on the development PC: Windows 11 Pro, Node 24.15.0, Google Chrome (installed), with a 1366×768 E2E viewport. Nothing here counts as human gameplay acceptance unless marked **OWNER**.

## Run log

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
| 12 | Greetings presented | **PARTIAL** | Mechanism works (demo greeting shown; unapproved hidden). **No authentic Jany greetings supplied yet**; the seed has one hidden placeholder. |
| 13 | Export and import work | **PASS** | API round trip with media; tamper and traversal rejected; E2E 7 via the UI |
| 14 | Backups restore | **PASS (test data)** | API + E2E 8 via the UI. Rehearse on the real data on Dec 8. |
| 15 | Works offline during gameplay | **PASS (request inspection)** | E2E 2 and 5: zero external requests. Unplugged run: Dec 8. |
| 16 | Engine runs a second project without core changes | **PASS** | The demo project plays start → finale on the same build |
| 17 | Intended device tested | **NOT DONE** | Only the development PC so far. Owner to confirm whether this PC is the presentation device; otherwise run the launcher and a playthrough there. |
| 18 | No private assets in git or sent externally | **PASS** | `privacy.test.ts`; no git remote; loopback binding; E2E no external requests |

## Open limitations
| ID | Item | Severity | Plan |
|---|---|---|---|
| L-1 | All characters use generated cartoon placeholders (no photos or art yet) | Content | Owner uploads via Characters (no rebuild needed) |
| L-2 | No authentic greetings yet | Content | Enter them in Finale & Greetings and tick approved |
| L-3 | No music supplied; sound effects are synthesised; sound is muted by default | Content | Optional |
| L-4 | The Story section uses a browser `confirm()` to delete a scene | Minor UX | Replace with a modal |
| L-5 | Running the launcher with its output piped (e.g. `… \| Select-String`) waits on the server's inherited handle | Dev-only | A normal double-click is unaffected (verified) |
| L-6 | First install needs internet for `npm ci` (already done on this PC) | Deployment | Copy the whole folder incl. `node_modules`, or install once online |
| L-7 | Touch controls not tested on a real touch device | Minor | Desktop Chrome is the target |
