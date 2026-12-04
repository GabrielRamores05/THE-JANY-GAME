# Owner testing guide (desktop PC)

## Open the app
- **Launcher:** double-click **`START_JANY_GAME.cmd`** in `Documents\EGX\IT PROJECTS\THE JANY GAME`.
  - If the app is already running, it simply opens Chrome.
  - If the program was updated since it started, it restarts the game service first. Your content is kept.
- **Address:** **http://127.0.0.1:4222/** (bookmark it in Chrome). It works only on this PC.
- **Stop:** `STOP_JANY_GAME.cmd`. You don't need to stop it between sessions.

| What | Where |
|---|---|
| Creator Dashboard (all games) | http://127.0.0.1:4222/ |
| THE JANY GAME in the Creator | Dashboard → **Continue** on THE JANY GAME |
| **Preview** (your test playthrough, with test tools) | Creator → **🧪 Preview** (top right), or the sidebar *Preview (test progress)* |
| **Play** (exactly what Jany will see) | Dashboard → **▶ Play**, or the sidebar *Play the game* |

**Preview vs Play.** They keep **separate progress**.
- **Preview** shows sample and unapproved greetings with a label, and has the test tools.
- **Play** is the real thing: no test tools, only approved greetings, and the worlds unlock in order.

## Test tools (Preview only)
Click the red **PREVIEW · 🧪 Test tools** label in the bottom-left corner of the game, at any time.

| Button | What it does |
|---|---|
| **1. … 7. (world names)** | Jump straight into any world, even if it is still locked |
| **🏰 Preview the finale** | Play the whole finale now, with sample greetings labelled *SAMPLE GREETING* |
| **📜 Prologue · 🗺️ Map · 🏠 Title** | Jump to those screens |
| **🔑 Give all keys** | Mark all worlds complete, so the map shows the open castle |
| **↺ Reset test progress** | Start the preview from zero |
| **⟳ Reload content** | Load your latest Creator edits without leaving the game |
| **✎ Open the Creator** | Go to Characters to replace a photo, portrait or sprite |

These buttons change **test progress only**. They never change your game, characters, greetings, photos or media.

**Shortcuts in the Creator**
- **Worlds & Challenges → ▶ Test this world:** plays the selected world in Preview. Save your edits first.
- **Finale & Greetings → 🏰 Preview finale:** plays the finale in Preview.

**Starting over or resuming**
- **Continue Adventure** on the title screen resumes where you left off.
- **New Game** clears that mode's progress only (Preview or Play), after asking first.

## Difficulty: clocks, hearts and "try again"
Every world can have **risk**: Creator → **Worlds & Challenges** → choose a world → **⚠️ Risk**.
- **⏱ Time limit in seconds:** leave it empty for no clock.
- **❤️ Hearts:** a heart is lost for a wrong match or step, a missed treat, or a dog falling into the river.
- When the clock runs out or the hearts are gone, the stage **starts over with a new arrangement** (Try again). Keys already earned are kept.
- World 1: **Items per try** (more items than this means new things each try) and **Spots are solid furniture**.
- World 2: **In danger** (river or cliff) and the **drift speed**.
- World 4: **Mischief** (kittens kick yarn away) and **Hide-and-seek** (kittens hide it).

Save, then use **▶ Test this world**. Tell me if a stage feels too easy or too hard.

## Testing character and media replacements
1. Creator → **Characters** → choose someone → **Upload / Replace** in a slot: photo, cartoon portrait, in-game sprite, voice or video. Record the permission in the same card.
2. Open Preview. If it is already open, use **Test tools → ⟳ Reload content**.
3. Jump to a world where that character appears, or **Preview the finale** (the reunion shows everyone).
4. **Remove** in the slot brings back the cartoon placeholder.

## Your content is safe across updates
- All content lives in `data\` (the database and `data\media`). Program updates never touch it, and it is never sent to GitHub.
- A backup is made automatically on the first start of each day.
- A backup is also made **before any database update** (`before-migration-…`).
- You can make one any time with `BACKUP_JANY_GAME.cmd`, or Creator → **Export & Backup**.
- Restore: Creator → **Export & Backup** → *Restore*. The current state is saved first.

## Giving feedback
Note anything you notice, ideally with the world name and what you expected:
- fun and pacing; difficulty (too easy or too hard)
- visuals and animation; character looks
- story and dialogue wording
- controls and navigation
- the finale's emotional impact
- how easy the Creator is to use

Screenshots help: press **Windows + Shift + S**.

**Controls:** arrow keys or WASD to move, Space to talk or advance dialogue, Shift to dash, Esc to pause, F for full screen.
