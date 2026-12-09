# GIFTQUEST — personalised adventure-game creator

> *Don't just give a gift. Give an adventure.*

GIFTQUEST turns someone's story into a small, cute, cartoon video game. A **Creator Dashboard** holds the profile, characters, story, worlds, challenges, rewards, greetings and finale. A **Game Player** plays the result. Everything runs privately on one Windows computer.

## For the owner: start the game
1. Double-click **`START_JANY_GAME.cmd`**.
2. Wait for five green `OK` lines. Chrome then opens **straight into the game**: the title screen, without the editor. This is what the birthday person uses.
3. To change the game, double-click **`OPEN_EDITOR.cmd`** instead. It opens the editor at http://127.0.0.1:4222/#/editor. The plain address http://127.0.0.1:4222 always opens the game.

**Before the presentation:** open the editor → **Start here: checklist** → **🎁 Get ready for the presentation** → *Start Jany's game fresh*. Her progress goes back to the beginning; your content is not changed. If there is more than one game, press **⭐ Open this one at start** on the dashboard card of the game START should open.

| Need | Do |
|---|---|
| Stop the game service | double-click `STOP_JANY_GAME.cmd` |
| Play from a phone, tablet or TV on the same Wi-Fi | double-click `START_JANY_GAME_LAN.cmd` (stop the game first if it is running); the window lists the address to open. Only on a network you trust. |
| Make a backup now | double-click `BACKUP_JANY_GAME.cmd` (also automatic once a day on start) |
| Restore a backup | Creator → **Export & Backup** → *Restore…* (a safety backup is taken first) |
| **Test the game (jump to worlds, finale, reset)** | Creator → **🧪 Preview** → click **PREVIEW · 🧪 Test tools** (see `docs/OWNER_TESTING_GUIDE.md`) |
| **Check a PC before installing** | double-click `CHECK_PREREQUISITES.cmd` (changes nothing; tells you what to install) |
| **Plan B on a USB stick** | double-click `MAKE_USB_KIT.cmd` (program + encrypted content + instructions; works offline) |
| **Projector / TV** | Windows + P → Duplicate, then F in the game; Settings → Text size and 🔊 Sound test |
| **Rebrand the platform** | edit `shared/brand.json` (name, logo, tagline, colours) |
| **Set up the presentation laptop** | Follow **`docs/INSTALL_AND_TRANSFER.md`**: clone the program, double-click START, then move your content with `EXPORT_PERSONAL_CONTENT.cmd` (desktop) → USB → `IMPORT_PERSONAL_CONTENT.cmd` (laptop) |
| Move one game to another PC | Creator → **Export & Backup** → *Export* (a `.giftquest.zip`), then *Import* on the other PC (import always creates a copy) |
| Full screen | **Full Screen** on the title screen, the ⛶ button bottom-right, or press `F` (Esc leaves) |
| Replace a photo or cartoon | Creator → **Characters** → choose the person or pet → *Upload / Replace* in a slot |

**Recovery:** if the launcher shows a red PROBLEM, follow its instructions. The usual fix is to run `STOP_JANY_GAME`, then `START_JANY_GAME` again, or restart the PC. The address must stay `127.0.0.1:4222`. Your data stays in `data\` and `data\backups\`. Logs are in `data\logs\`.

**Controls:** arrow keys or WASD to move, Space to talk, Shift to dash (optional), Esc to pause, F for full screen. Touch screens get on-screen controls.

## For developers
See **AGENTS.md** for the rules, the code map and the commands. Key documents:
- `docs/IMPLEMENTATION_AMENDMENTS.md`: the DEV-015 local backend and its impact on the framework documents
- `docs/DATABASE.md`: SQLite schema, migrations, media storage, packages and backups
- `docs/TRACEABILITY.md`: FR/QA requirements mapped to code and tests
- `docs/QA_RECORD.md`: real test results and the 18 acceptance criteria

Stack: Node 24 (TypeScript, Fastify 5, built-in SQLite), React 19, Vite 8, Phaser 3.90, TypeScript 5.9, plain CSS. Tests: Vitest and Playwright (installed Chrome).

**Privacy:** personal projects, photos, recordings, databases, exports and backups live only in `private/` and `data/`. Git ignores both, and nothing is ever uploaded.
