# GIFTQUEST / THE JANY GAME — Development Readiness Assessment

**Prepared:** 4 December 2026 (evening) • **Author:** lead developer (Claude Code) • **Status:** submitted for owner approval. No code written.
**Delivery gate:** working local app on the intended device, **9 Dec 2026** (private presentation). Birthday 10 Dec 2026.

---

## 1. What was inspected

Reference directory (read-only, untouched):
`C:\Users\user\Documents\EGX\APP PDFs\THE JANY GAME\1_PDFRAMEWORK_TJG\1_FINAL\GIFTQUEST_DEVELOPMENT_STARTER_KIT_v1.0\GIFTQUEST`

| Area | Files | Result |
|---|---|---|
| Package integrity | `SHA256SUMS.txt` (84 entries) | **All 84 checksums verify OK** |
| Governance | CLAUDE.md, AGENTS.md, MASTER_DEVELOPMENT_PROMPT.md, README.md, PROJECT_STATE.md, DECISION_LOG.md, TASK_TRACKER.md, CHANGELOG.md, PACKAGE_MANIFEST.md, .gitignore | Read in full |
| PDFramework (Markdown) | Intake v0.4, 01 Brief v0.3, 02 PRD v0.3, 03 UX/UI v0.4, 04 Data v0.2, 05 Architecture v0.2, 06 AI v0.2, 07 QA v0.1, 08 Implementation v0.2, 09 Rulebook v0.1, Annex A/B/C v0.1, Pilot Guide, Review Guide | Read in full |
| PDFramework (Word) | 15 .docx | Text extracted; vocabulary parity with Markdown checked — **no substantive drift** |
| EGAS standards | 00–05 .docx (v0.1 working drafts, 24 Nov) | Read; 106-row register matches the Intake/PRD mapping |
| UI/UX mockups | 13 PNGs + 13 embedded images | Reviewed representative screens |
| Original directive | `06_Development_Management/Original_Planning_Directive.txt` (§§1–27) | Read in full |
| Assets | `05_Assets/**` | **Empty** (only .gitkeep) — no photos, audio, video, art |

Working directory (`C:\Users\user\Documents\EGX\IT PROJECTS\THE JANY GAME`) was empty; not a git repository.

### Local environment (this PC)

| Item | Found |
|---|---|
| OS | Windows 11 Pro (10.0.26300) |
| Hardware | Ramsta RS-H610MP, 16 GB RAM, NVIDIA RTX 3050, display 1600×900 |
| Node / npm / pnpm | Node **24.15.0**, npm 11.12.1, pnpm 11.25.0 (Vite 8 requires ≥22.12 ✔) |
| Git | 2.47.1 (no repo initialised yet) |
| Python | 3.13.15 |
| Browsers | **Chrome** and **Edge** installed; Firefox not installed |

**Not yet known:** whether this PC *is* the intended device (DEV-006 requires confirmation on day one).

---

## 2. Approved requirements (closed owner decisions)

| ID | Approved direction | Implementation consequence |
|---|---|---|
| D01 | 7 short worlds, 28 character records, private finale; simplify mechanics if needed | Hard scope floor: **never drop a world**; simplify mechanics instead |
| D02 | Family reunion + authentic messages; optional 22 reasons + gift reveal | Finale needs real greetings from owner; never fabricate |
| DEV-001 | React / TypeScript / Phaser / Vite / versioned JSON / IndexedDB | Stack fixed (versions to confirm — see DEV-010 below) |
| DEV-002 | Standalone offline distribution deferred | No PWA / service worker / Tauri for Dec 9 |
| DEV-003 | Manual AI-assisted personalisation; no runtime AI | Zero AI calls, keys or network services in the app |
| DEV-004 | Dec 9 = local-device delivery only; GitHub/publishing not authorised | No remote, no hosting |
| DEV-005 | IndexedDB layout + private JSON/asset transfer; verify quota & restore | `giftquest` DB v1: projects / assets / releases / progress stores |
| DEV-006 | Loopback browser runtime; confirm OS/browser/Node | Bind `127.0.0.1` only |
| DEV-007 | AI provider & budget deferred | Nothing to do for B |
| DEV-008 | Assign implementer + independent reviewer; reserve Dec 8 for QA | **Reviewer not yet named** |
| UX-001 | Plum/gold creator (#29213F / #E9DDF7 / #FFDC96), cute cartoon player | Design tokens fixed |
| UI-01/03/05/09 | Canva (template entry), GDevelop (simple mechanics + preview), Twine (scene sequence), Typeform (one-question DNA flow) | Interaction patterns for creator screens |

**Birthday-release (B) functional scope** — FR-001…FR-020, FR-023, FR-024, FR-025, FR-026 (local launch only), FR-036. Deferred (C): FR-021, 022, 027–035.
The Intake explicitly allows one screen to cover several modules ("no requirement for 36 separate birthday screens").

**Engine contract (Annex A):** mechanic enum `collect | rescue | catch | match | order | dialogue`; logical canvas 960×540 scaled to fit; keyboard (arrows/WASD, space, Esc) + touch; no timed failure; retry resets the challenge only; keys awarded once (set insertion); finale requires all 7 key IDs.

---

## 3. Status of approval gates

| Gate | Status | Blocking? |
|---|---|---|
| Exact package/digest approval (PACKAGE_MANIFEST, PROJECT_STATE) | Pending | **Yes — needed with coding authorisation** |
| Coding authorisation (MASTER prompt, CLAUDE.md, Doc 09) | Not given (you instructed: do not code yet) | **Yes** |
| Target device confirmation (DEV-006/008) | Pending | **Yes, day one** |
| Independent reviewer (DEV-008, EGAS-QA-004) | Unassigned | No for start; yes for Dec 8 QA |
| Personal assets, greetings, food choices, gift reveal | None supplied | Not for engine; **yes for final release** |
| EGAS global decisions (EGAS doc 02, D01–D08) | Open, v0.1 drafts | No — project dispositions in PRD apply |

---

## 4. Inconsistencies found

None of these block coding; each has a proposed resolution that I will log in `DECISION_LOG.md` on approval.

| # | Inconsistency | Where | Proposed resolution |
|---|---|---|---|
| I-1 | Release date: Directive says **Dec 10** birthday release; later owner amendment sets **Dec 9** local presentation gate | Directive §4.2, §20 vs DEV-004 | Newer owner decision prevails: **Dec 9** gate (as you instructed) |
| I-2 | Review Guide lists Docs 04–08 as **v0.1**; delivered files are **v0.2** | README_Framework_Review_Guide | Treat v0.2 files as the baseline (checksummed) |
| I-3 | Docs 01–03 headers say "Owner approval pending" while body/decision log say approved | 01/02/03 headers | Treat approved decisions as closed; full-package approval still requested (gate above) |
| I-4 | EGAS-ARCH-002 requires `/frontend` + `/backend`, but Doc 05 says B has **no remote privileged operations** | EGAS vs Doc 05 | Create `/backend` as a documented contract boundary (typed interfaces + README) with **no running server** in B; record as EGAS-ARCH-012 exception |
| I-5 | World 1 objective "collect 5 objects; **return to marked spots**" is a two-step mechanic not in the Annex A enum | Annex B vs Annex A | Implement as `collect` with optional `dropZones` config; fallback to plain collect if time is short (D01 allows) |
| I-6 | World 4 "cats appear as fictional mischief" — no NPC/hazard behaviour defined in Annex A | Annex B vs Annex A | Add cosmetic `wanderers` config (non-blocking, never causes failure) |
| I-7 | FR-015 Abilities is B scope but Annex A defines no abilities | PRD vs Annex A | Minimal: one optional, disable-able ability (e.g. dash). QA-015 = disabling it keeps game completable |
| I-8 | Annex B lists **H07 (Jany, the hero)** as the only cast for Worlds 6 and 7 | Annex B | Owner to confirm or assign supporting family members (non-blocking) |
| I-9 | FR-028 Backup/Restore is **C-deferred**, yet DEV-005 requires transfer/restore verification and IndexedDB data does not travel with Git | PRD vs DEV-005 | See **DEV-009** proposal (minimal export/import) |
| I-10 | Mockup world names (Homebase, Tech Realm, Paw Haven…) and counts differ from approved worlds; mockup **file numbers ≠ VIS numbers** (e.g. `screen_04.png` = World Builder, VIS-04 = Character Studio) | 04_UI_UX_Design | Docs already state written spec prevails; I use the approved world list and VIS IDs |
| I-11 | Directive §6.3/§20 asks for mobile + offline playback; DEV-002/004 defer them | Directive vs decisions | Defer; responsive layout + touch controls only |
| I-12 | Directive §11 lists walking/running/**jumping**/platformer; Annex A says simple sprites, no complex physics | Directive vs Annex A | Top-down movement, no jumping/gravity (lower risk) |

---

## 5. Missing dependencies and development blockers

### Blockers (need your input)
1. **Coding authorisation + package approval.**
2. **Intended device.** If it is this PC (Chrome/Edge), plan is unchanged. If it is a phone/tablet, DEV-006 requires a re-plan (LAN serving needs a network/privacy review). If it is a different laptop, add a transfer rehearsal on Dec 8.
3. **Content cut-off for personal material** (proposed **Dec 7, 18:00**): photos of the 28 characters (any subset — placeholders cover the rest), authentic family greetings (D02 — required for the finale's core meaning), food list (World 3), crochet products (World 7), optional 22 reasons / gift reveal / audio / video.

### Dependencies to install after authorisation (free, from the public npm registry; no accounts, no costs)
`react`, `react-dom`, `phaser`, `vite`, `@vitejs/plugin-react`, `typescript`, `zod` (schema validation), `idb` (IndexedDB wrapper), `vitest` (unit tests), `@playwright/test` (E2E against the **already-installed Chrome**, so no browser download). Exact versions pinned in a lockfile (EGAS-DEP-001).

### Gaps I will fill with clearly marked placeholders (non-blocking)
- **All art**: I will draw original, procedurally generated cute placeholder characters (species-based body shape + colour + name label), world backgrounds, key icons and HUD, all marked `placeholder`. No third-party or copyrighted art.
- **Audio**: optional; simple synthesised effects, muted by default (no auto-play, per Doc 03).
- **Fictional dialogue**: the Annex B prompts, marked `fiction: true` and shown as fiction in the editor.

---

## 6. Technical decisions proposed for approval

| ID | Proposal | Rationale |
|---|---|---|
| **DEV-009** | **Minimal project export/import for B**: export one `.giftquest.json` bundle (project + embedded assets + SHA-256 manifest); import always creates a new copy (never overwrites). This is a narrow slice of FR-028/FR-027; the full backup UI, sync and standalone export stay deferred. | IndexedDB is per-browser and per-origin and does not travel with Git. Without this, a browser-data clear or a device move loses the Jany project. It also gives us the Dec 8 backup DEV-005 asks for. |
| **DEV-010** | Pin **Phaser 3.90.0** (mature, stable API) rather than Phaser 4.2.1, and **TypeScript 5.9.3** rather than 7.0. Vite 8, React 19. | Five-day window. Phaser 3 has the most reliable documentation and examples. TS 7 is a recent native-compiler release; 5.9 avoids tool-compatibility surprises. Upgrade path recorded for the commercial track. |
| **DEV-011** | **Local git repository**, no remote. Commits only after a slice passes its tests. Private content excluded by `.gitignore`. | EGAS-ARCH-010 (version control) and rollback to the last tested build (Doc 08 §2). Push remains unauthorised. |
| **DEV-012** | **Fixed origin `http://127.0.0.1:5173`** (strict port) for both development and the Dec 9 runtime. The Dec 9 runtime is a production build served locally, started by a one-click `START_JANY_GAME.cmd`. | IndexedDB data is tied to the exact origin. A port change makes the saved project "disappear". A production build is more stable than the dev server for a presentation. |
| **DEV-013** | Plain CSS with design-token variables instead of Tailwind | One less build dependency. The directive allows "Tailwind or equivalent". |
| **DEV-014** | Owner photos used as **photo portraits inside cartoon frames** by default. Illustrated versions replace them if you produce them (outside the app, your choice of tool) by the cut-off. | Turning photos into cartoons needs external AI services. Sending private family photos to them is your decision (DEV-003/DEV-007), not mine. The asset pipeline treats both identically (same character ID, new asset version). |

---

## 7. Architecture (preserves the GIFTQUEST platform)

```
THE JANY GAME/                 (local git, no remote)
├─ frontend/                   React + TS (Vite root)
│  ├─ creator/                 Dashboard, DNA, Characters, Assets, Story/Dialogue,
│  │                           Worlds/Challenges, Finale, Preview, Release checklist
│  ├─ player/                  Title, World map, HUD, pause/mute, finale, credits (React shell)
│  └─ persistence/             IndexedDB ProjectRepository / AssetStore / ProgressStore adapters
├─ engine/                     Phaser scenes + mechanic modules (collect, rescue, catch,
│                              match, order, dialogue). No names and no personal data.
├─ shared/                     Versioned project schema (zod), validateProject → {path,code,message}[],
│                              contracts, migrations, ID namespacing
├─ backend/                    Contract boundary + README only (no server in B; EGAS-ARCH-012 exception)
├─ fixtures/                   Synthetic projects: "Rosa's 60th" gardener + invalid/corrupt fixtures
├─ private/                    GITIGNORED — jany/project.json and owner assets
├─ tests/                      unit (vitest) + e2e (Playwright, installed Chrome)
├─ docs/                       readiness, traceability matrix, QA evidence, launch guide
└─ PROJECT_STATE.md · DECISION_LOG.md · TASK_TRACKER.md · CHANGELOG.md · CLAUDE.md
```

**Reuse proof (Product Brief "Reuse" measure, NFR-01, QA-014):** the synthetic gardener project must play on the same engine with **zero source changes**. THE JANY GAME lives only in `private/jany/project.json` plus assets, loaded through the creator's import or editors. A grep check in the test suite fails the build if any roster name appears under `engine/`, `shared/` or `frontend/`.

**Commercial seams kept open, not built:** a `ProjectRepository` interface (IndexedDB now, HTTP API later), `ownerId`/`tenantId` nullable fields, immutable `Release` snapshot + manifest, a mechanic registry open to extension, the AI-proposal patch format from Doc 06 as an import contract, and `backend/` contracts mirroring the `/api/v1` routes in Doc 05.

---

## 8. Player experience (THE JANY GAME, configured — not coded)

| Stage | Mechanic | Config (Annex B) | Reward |
|---|---|---|---|
| Title (VIS-10) | — | Play / Continue / Settings / About | — |
| Prologue — Level 22 Unlocked | dialogue + collect(1) | Tutorial: move, interact, pause; dog messenger | Start |
| W1 House of Never-Ending Chores | collect + dropZones | 5 objects → marked spots; cast H01–H04 | Key of Kindness |
| W2 Kingdom of Adorable Dogs | rescue | 12 unique dogs D01–D12, named on contact | Key of Compassion |
| W3 Unlimited Food Festival | catch | 8 food tokens, misses respawn; cast H05, H06 | Key of Happiness |
| W4 Magical Yarn Village | collect + wanderers | 7 yarn balls; cats C01–C07 cause harmless mischief | Key of Creativity |
| W5 Digital City | match | 3 bug/fix pairs; cast H08, H09 | Key of Intelligence |
| W6 PLANTWAIS Adventure | order | KNOW → PLAN → GROW → IMPROVE | Key of Innovation |
| W7 Entrepreneur's Dream | match | 3 yarn products → fictional orders | Key of Determination |
| Finale — Castle of Extraordinary Dreams | dialogue/montage | All 28 characters, 7 qualities revealed, approved greetings, optional 22 reasons / gift reveal, "Happy 22nd Birthday, Jany!" | Treasure |

World map (VIS-11) shows locked/unlocked worlds and collected keys. Every world has pause, retry (keys kept), mute, reduced motion, skippable optional media and on-screen touch controls.

---

## 9. Recommended implementation sequence

Critical path (Doc 08): **device → schema → first playable slice → 7 worlds → finale → full run on device.**

| # | When | Slice | Exit evidence | FR / QA |
|---|---|---|---|---|
| **P0** | Dec 4 night – Dec 5 AM | Approvals logged; git init; scaffold `frontend/engine/shared/backend`; pinned deps + lockfile; schema v1 + validator; IndexedDB repository; fixtures; vitest + Playwright wired; `.gitignore` for `private/` | `npm run dev` on 127.0.0.1:5173; validator unit tests pass; create/save/reopen 2 projects | FR-001, 002, NFR-01, 03, 05 |
| **P1** | Dec 5 | Creator core: Dashboard (New/Continue), project duplicate, DNA interview (12 categories, skippable, fact/fiction + source), Character roster (28 IDs, species, relationship, permission, replace image), Asset library (validate type/size/MIME, status, placeholder fallback), **DEV-009** export/import. Author the private Jany project file | QA-001…008 pass; Jany project imports with 0 validation errors | FR-001…008, 036 |
| **P2** | Dec 5 – 6 | **Vertical slice:** player shell + Phaser engine + Prologue + **World 2 rescue** (uses all 12 dog records) + key award + progress persistence + world map; preview isolation | Replay gives no duplicate key; reload keeps key; **gardener fixture plays the same mechanic unchanged** | FR-012, 013, 014, 016, 023, 024, 025; QA-014 |
| **P3** | Dec 6 – 7 | Remaining mechanics (collect+dropZones, catch, match, order, wanderers); configure all 7 worlds; Story/Dialogue editor (ordered scenes, approvals); World/Challenge editor; optional ability; audio + mute; touch controls | All 7 keys obtainable; no unreachable scene (validator); unsupported mechanic rejected | FR-004, 009…016, 018; QA-004, 009…016, 018 |
| **P4** | Dec 7 | Finale builder + finale scene; memories/media (photo/video with captions, skip, fallback); release checklist (blocks unapproved quotes / missing permissions); **content cut-off 18:00** → integrate your photos and greetings | Finale reachable only with 7 keys; unapproved quote blocked | FR-010, 017, 019, 020, 026, 036; QA-010, 017, 019, 020, 036 |
| **P5** | Dec 8 (QA day) | Full Doc 07 pass by implementer **and** independent reviewer: E2E-01, NFR-01…08, failure fixtures (missing image, invalid ID, duplicate key, unapproved quote, corrupt JSON, stale revision, quota). Fix blockers. Freeze: git tag, production build, `.giftquest.json` backup, private asset copy. Rehearse on the intended device | Evidence log with build hash, browser, expected/actual, screenshots; owner content review | QA-001…026, 036; E2E-01/02 |
| **P6** | Dec 9 | Cold start via `START_JANY_GAME.cmd`; final smoke playthrough; private presentation | Owner acceptance | FR-024, 026 |

**Contingency ladder** (applied in this order, keeping all 7 worlds and all 28 characters):
1. W1 drop-zones become plain collect.
2. W4 wanderers become static cameo cats.
3. W7 reuses the W5 match engine with different content (already planned).
4. Story/Dialogue editors become read-only views plus JSON import.
5. The finale montage becomes a static reunion gallery with greeting cards.
6. Characters without photos stay as cartoon placeholders and appear as finale cameos.

**Daily rhythm:** at the end of each slice I run the tests, record the real results, update PROJECT_STATE / TASK_TRACKER / CHANGELOG, and make a local commit. Escalate on the same day if a slice slips by more than half a day.

---

## 10. Risks

| Risk | Likelihood / impact | Mitigation |
|---|---|---|
| Authentic greetings not supplied in time | Medium / **High** (core of D02) | Ask today; cut-off Dec 7; finale still works with the approved narrator line and birthday text — never invented quotes |
| Intended device differs (phone/other PC) | Unknown / High | Confirm now; DEV-009 bundle + Dec 8 rehearsal |
| Browser data cleared / origin changed | Low / High | DEV-012 fixed origin; DEV-009 backups; launcher script |
| Schedule (≈4.5 days for a creator plus 7 worlds) | Medium / High | Vertical slice first; contingency ladder; mechanics reused across worlds |
| Personal data leaking into the engine or git | Low / High | `private/` gitignored; name-grep test; no network calls; no remote |
| No independent reviewer | Medium / Medium | Name one by Dec 7; otherwise owner does the Dec 8 playthrough as reviewer |

---

## 11. Decisions requested from you

1. **Approve the package and authorise coding**: Yes / No / Amend
2. **Intended device**: this PC (Windows 11, Chrome or Edge)? If not, which device/OS/browser, and does it need touch?
3. **Independent reviewer**: name (or "owner acts as reviewer on Dec 8")
4. **DEV-009 … DEV-014**: Yes / No / Amend for each (or "accept all")
5. **Content cut-off**: Dec 7 18:00 OK? Who is the prologue **dog messenger** (fictional or one of D01–D12)? Supporting cast for Worlds 6–7 (I-8)?
6. **Annex B fictional prompts and narrator line** ("The treasure was never the keys. It was the person you have always been."): approve for use as labelled fiction?
