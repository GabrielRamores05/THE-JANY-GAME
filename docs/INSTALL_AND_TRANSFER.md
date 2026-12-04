# Installing on the presentation laptop, and moving personal content

There are two separate channels (DEV-016):

| What | How it travels | Contains private data? |
|---|---|---|
| **Program** (source code, launchers, docs, demo fixture) | Private GitHub repository → `git clone` on the laptop | **No.** `private/`, `data/`, exports, backups and transfer files are excluded by `.gitignore`. `tests/unit/privacy.test.ts` checks this. |
| **Personal content** (the Jany game database, photos, recordings, greetings, `private/` files) | **One transfer file** (`*.gqtransfer`, encrypted with your passphrase) on a **USB stick** | **Yes.** Never upload it to GitHub, email, cloud storage or chat. |

Once installed, the laptop runs entirely on its own. During play it needs no internet, no GitHub and no connection to the desktop PC.

---

## A. One-time setup on the laptop (needs internet once)

1. **Install Node.js 24 LTS**: download the Windows installer from nodejs.org and keep the default options. Then open a new Command Prompt and check that `node -v` shows `v24.…`.
2. **Install Google Chrome** if it is not already installed.
3. **Install Git for Windows** (git-scm.com), or download the repository as a ZIP from the private GitHub page.
4. **Get the program**, for example into `Documents\JANY GAME`:
   ```
   git clone <your private repository URL> "%USERPROFILE%\Documents\JANY GAME"
   ```
   Any folder works, including paths with spaces. Nothing depends on the desktop's paths.
5. **Double-click `START_JANY_GAME.cmd`.** The first run installs components (about 30–60 s, needs internet) and builds the game screens. You should see five green `OK` lines, then Chrome opens. The dashboard is empty until you import your content (step B).
   - If Windows shows "Windows protected your PC", click *More info → Run anyway*. It is a local script from your own repository.

## B. Moving the personal content (desktop → laptop)

**On the desktop PC**
1. Double-click **`EXPORT_PERSONAL_CONTENT.cmd`**.
2. Type a passphrase twice. Write it down on paper; without it the file cannot be opened.
3. A folder opens containing `giftquest-transfer-YYYYMMDD-HHMMSS.gqtransfer`. Copy it to a USB stick.

**On the laptop**
1. Copy the `.gqtransfer` file into the game folder (next to `START_JANY_GAME.cmd`).
2. Double-click **`IMPORT_PERSONAL_CONTENT.cmd`**, type `YES`, then enter the passphrase.
   - The import checks every file's checksum before changing anything. A wrong passphrase or a damaged file changes nothing.
   - The laptop's previous state is saved first as a `before-restore` backup in `data\backups`.
   - The import **replaces** the laptop's games with the desktop's. It does not merge them.
3. Double-click **`START_JANY_GAME.cmd`**. Your game, characters, photos and greetings are there.
4. Delete the transfer file from the USB stick once everything works.

> **Rule of thumb:** edit on **one** computer at a time. If you change content on the laptop, make sure the desktop gets those changes back before editing there (export on the laptop, import on the desktop). Otherwise the next import overwrites them.

**Moving just one game (optional):** Creator → *Export & Backup* → **Export package** makes a `.giftquest.zip` of one project with its media. **Import** on the other computer always creates a *copy*. Use this to share a single project. Use the transfer file to move everything.

## C. Before the party: rehearsal checklist (target Dec 8)

- [ ] Laptop: `START_JANY_GAME.cmd` shows five green `OK` lines.
- [ ] Dashboard shows THE JANY GAME — LEVEL 22 with 28 characters and 7 worlds.
- [ ] **Turn Wi-Fi off** (airplane mode), restart the laptop, start the game again. It must work fully offline.
- [ ] Press **Full Screen** on the title screen (or press `F`). Check the picture fills the screen on the laptop *and* on any projector or TV you will connect.
- [ ] Play all 7 worlds to the finale. Check sound (unmute in Settings), readability and difficulty.
- [ ] Finale: in **Preview**, sample greetings show a yellow `SAMPLE GREETING` badge. In **Play**, only approved greetings appear.
- [ ] `BACKUP_JANY_GAME.cmd` once the content is final. Keep the USB transfer file until after the party.
- [ ] Laptop power settings: plugged in, sleep set to *Never* during the event.

## D. Recovery

| Problem | Fix |
|---|---|
| "Port 4222 is being used by another program" | Close that program or restart the laptop. Do **not** change the port. |
| "Node.js is not installed / too old" | Install Node.js 24 LTS (step A1). |
| "Installing components failed" | Connect to the internet once and run START again (first run only). |
| Game does not start after an error | `STOP_JANY_GAME.cmd`, then `START_JANY_GAME.cmd`. Logs are in `data\logs`. |
| Content looks wrong after editing | Creator → *Export & Backup* → **Restore** a backup from `data\backups`. A safety backup of the current state is made first. |
| Transfer import says "passphrase is wrong" | Re-type it carefully (it is case-sensitive). If it is lost, export a new transfer file on the desktop. |
| Laptop fails completely on the day | Plan B: use the desktop PC, which holds the same content, or install on another Windows PC with steps A + B (about 10 minutes with internet). |

## E. What is where (portable layout)

All paths are relative to the game folder; you can move the folder.

```
JANY GAME\
  START_JANY_GAME.cmd / STOP_ / BACKUP_ / EXPORT_PERSONAL_CONTENT / IMPORT_PERSONAL_CONTENT
  data\                ← live content (gitignored)
    giftquest.sqlite   ← the database (source of truth)
    media\<project>\   ← uploaded photos, voice clips, videos
    backups\           ← daily + manual + safety backups
    logs\
  private\             ← private seed files (gitignored; travels in the transfer file)
  transfer\            ← transfer files you created (gitignored)
```
