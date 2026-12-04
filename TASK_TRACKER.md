# Task tracker

Legend: [ ] pending · [~] in progress · [x] done (with evidence in CHANGELOG / docs)

## Gate 0 — readiness
- [x] Inspect Starter Kit; verify checksums; environment check — 2026-12-04
- [x] Readiness assessment and implementation sequence — `docs/DEVELOPMENT_READINESS_ASSESSMENT.md`
- [ ] Owner: approve package and authorise coding
- [ ] Owner: confirm intended device / browser; name independent reviewer
- [ ] Owner: decide DEV-009…DEV-014; content cut-off; fictional dialogue approval

## P0 — foundation (Dec 4–5) · FR-001, FR-002, NFR-01/03/05
- [ ] git init (local); .gitignore (private/, node_modules, dist)
- [ ] Scaffold frontend/ engine/ shared/ backend/ fixtures/ tests/; pinned deps + lockfile
- [ ] shared: project schema v1 (zod), validateProject, ID namespacing, migrations stub
- [ ] persistence: IndexedDB giftquest v1 (projects, assets, releases, progress); revision check; quota error handling
- [ ] fixtures: synthetic gardener project + invalid fixtures
- [ ] vitest + Playwright (installed Chrome); name-leak grep test

## P1 — creator core (Dec 5) · FR-001…008, FR-036
- [ ] Dashboard: New / Continue, last saved, missing content
- [ ] Projects: save, duplicate (source untouched), version check
- [ ] DNA interview: 12 categories, skip, source/approval, fact vs fiction
- [ ] Characters: 28-record roster, species/relationship/permission, replace image
- [ ] Asset library: upload validation, status, placeholder fallback
- [ ] DEV-009 export/import (if approved)
- [ ] Private Jany project file authored and imported (0 validation errors)

## P2 — vertical slice (Dec 5–6) · FR-012…014, 016, 023…025
- [ ] Player shell (title, map, HUD, pause, mute) + Phaser engine host
- [ ] Prologue tutorial + World 2 rescue
- [ ] Key award (once), checkpoint persistence, replay without duplication
- [ ] Preview isolated from player progress
- [ ] Reuse proof: gardener fixture runs the same mechanic unchanged

## P3 — seven worlds (Dec 6–7) · FR-004, 009…016, 018
- [ ] Mechanics: collect(+dropZones), catch, match, order, wanderers; optional ability
- [ ] Configure W1–W7; validator detects unreachable or cyclic levels
- [ ] Story/Dialogue editor; World/Challenge editor; audio and mute; touch controls

## P4 — finale and personalisation (Dec 7) · FR-010, 017, 019, 020, 026, 036
- [ ] Finale builder and scene; memories and media with captions, skip and fallback
- [ ] Release checklist (blocks unapproved quotes and missing permissions)
- [ ] Content cut-off 18:00: integrate owner photos and greetings

## P5 — QA and freeze (Dec 8)
- [ ] Doc 07 full pass (implementer + independent reviewer); E2E-01; NFR-01…08; failure fixtures
- [ ] Fix blockers; git tag; production build; .giftquest.json backup; private asset copy
- [ ] Rehearsal on the intended device

## P6 — delivery (Dec 9)
- [ ] Cold start via launcher; smoke playthrough; private presentation

## Later (C)
- [ ] Integrated AI, billing, accounts, offline/PWA/desktop export, sync, contribution portal, templates
