/**
 * Game Player console (FR-024, FR-025, VIS-10..13). Plays a project snapshot loaded from the local
 * backend. Progress is stored server-side per project/player; preview uses a separate player record.
 */
import { useCallback, useEffect, useState } from "react";
import { soundTest } from "../../../engine/src/sfx.ts";
import { BRAND, brandText } from "../../../shared/brand.ts";
import {
  PLAYER_IDS,
  type ArcadeGame,
  type Progress,
  type Project,
  type World,
} from "../../../shared/schema.ts";
import { isFinaleUnlocked } from "../../../shared/progress.ts";
import { orderedWorlds } from "../../../shared/validate.ts";
import { api, assetUrl, ApiError } from "../api/client.ts";
import { charById, portraitUrl } from "../lib/art.ts";
import { DialogueScene } from "./DialogueScene.tsx";
import { WorldStage } from "./WorldStage.tsx";
import { MapScreen } from "./MapScreen.tsx";
import { FinaleScreen } from "./FinaleScreen.tsx";
import { DogDash } from "./DogDash.tsx";
import { YarnGrid } from "./YarnGrid.tsx";
import { ArcadeHub } from "./ArcadeHub.tsx";
import { SurpriseModal } from "./SurpriseModal.tsx";
import {
  localDate,
  unlockedStickers,
  unlockedSurprises,
} from "../../../shared/daily.ts";
import { FoodRush } from "./arcade/FoodRush.tsx";
import { GardenMerge } from "./arcade/GardenMerge.tsx";
import { BugSquash } from "./arcade/BugSquash.tsx";
import { TidyUp } from "./arcade/TidyUp.tsx";
import { ShopStack } from "./arcade/ShopStack.tsx";
import "../styles/player.css";

type Screen =
  | { s: "loading" }
  | { s: "error"; message: string }
  | { s: "title" }
  | { s: "prologue" }
  | { s: "tutorial" }
  | { s: "intro"; world: World }
  | { s: "play"; world: World; howTo?: boolean }
  | { s: "reward"; world: World }
  | { s: "outro"; world: World }
  | { s: "map" }
  | { s: "finale" }
  | { s: "arcade" }
  | { s: "arcade-game"; game: ArcadeGame };

/** jump (preview only): ['world', worldId] | ['finale'] | ['map'] — deep links for testing, e.g. #/preview/<id>/world/<worldId> */
export function PlayerApp({
  projectId,
  mode,
  jump = [],
}: {
  projectId: string;
  mode: "play" | "preview";
  jump?: string[];
}) {
  const player = mode === "preview" ? PLAYER_IDS.preview : PLAYER_IDS.play;
  const [project, setProject] = useState<Project | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [screen, setScreen] = useState<Screen>({ s: "loading" });
  const [menu, setMenu] = useState<
    null | "settings" | "reset" | "about" | "tools"
  >(null);
  const [nonce, setNonce] = useState(0); // remounts scenes when Test tools jump to the same kind of screen
  const [toolMsg, setToolMsg] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<string | null>(null);
  const [surprise, setSurprise] = useState(false);

  const load = useCallback(async () => {
    try {
      const [snap, prog] = await Promise.all([
        api.snapshot(projectId, mode),
        api.progress(projectId, player),
      ]);
      setProject(snap.project);
      setProgress(prog);
      const jw =
        mode === "preview" && jump[0] === "world"
          ? snap.project.worlds.find((w) => w.id === jump[1])
          : undefined;
      setScreen(
        jw
          ? { s: "play", world: jw }
          : mode === "preview" && jump[0] === "finale"
            ? { s: "finale" }
            : mode === "preview" && jump[0] === "map"
              ? { s: "map" }
              : { s: "title" },
      );
      document.title = snap.project.title;
    } catch (e) {
      setScreen({
        s: "error",
        message: e instanceof ApiError ? e.message : "Could not load the game.",
      });
    }
  }, [projectId, mode, player]);
  useEffect(() => {
    load();
  }, [load]);

  const patch = async (p: Partial<Progress>) => {
    setProgress((cur) => (cur ? { ...cur, ...p } : cur));
    try {
      setProgress(await api.patchProgress(projectId, player, p));
      setSaveError(null);
    } catch (e) {
      setSaveError(
        e instanceof ApiError ? e.message : "Progress could not be saved.",
      );
    }
  };

  // title / world music
  const musicId =
    screen.s === "title" || screen.s === "map"
      ? project?.settings.titleMusicAssetId
      : screen.s === "play" || screen.s === "intro"
        ? screen.world.musicAssetId
        : null;
  useEffect(() => {
    if (!project || !musicId || progress?.muted) return;
    const a = new Audio(assetUrl(project.id)(musicId)!);
    a.loop = true;
    a.volume = 0.35;
    a.play().catch(() => {});
    return () => a.pause();
  }, [musicId, progress?.muted, project]);

  if (screen.s === "loading")
    return (
      <Shell mode={mode}>
        <div
          className="fill"
          style={{
            display: "grid",
            placeItems: "center",
            color: "#29213F",
            fontSize: "3cqw",
          }}
        >
          Loading…
        </div>
      </Shell>
    );
  if (screen.s === "error" || !project || !progress)
    return (
      <Shell mode={mode}>
        <div className="overlay">
          <div className="panel">
            <h2>Oops!</h2>
            <p>
              {screen.s === "error" ? screen.message : "Something went wrong."}
            </p>
            <button className="p-btn gold" onClick={load}>
              Try again
            </button>
          </div>
        </div>
      </Shell>
    );

  const settings = {
    muted: progress.muted,
    reducedMotion: progress.reducedMotion,
    dashEnabled: progress.dashEnabled,
  };
  const scenesFor = (placement: string, worldId?: string) =>
    project.scenes
      .filter(
        (s) =>
          s.placement === placement && (worldId ? s.worldId === worldId : true),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  const themeBg = (w: World) =>
    `linear-gradient(180deg, ${w.theme.sky} 0%, #ffffff 45%, ${w.theme.ground} 100%)`;
  const reward = (w: World) =>
    project.rewards.find((r) => r.id === w.challenge.rewardId);

  const start = () => {
    if (project.settings.prologue.enabled && !progress.prologueDone)
      setScreen({ s: "prologue" });
    else setScreen({ s: "map" });
  };
  const finishPrologue = async () => {
    await patch({ prologueDone: true });
    setScreen({ s: "map" });
  };
  const enterWorld = (id: string) => {
    const w = project.worlds.find((x) => x.id === id)!;
    patch({ lastWorldId: id });
    setScreen(
      scenesFor("world-intro", w.id).length
        ? { s: "intro", world: w }
        : { s: "play", world: w, howTo: true },
    );
  };
  const completeWorld = async (w: World) => {
    try {
      setProgress(await api.completeWorld(projectId, player, w.id));
      setSaveError(null);
    } catch (e) {
      setSaveError(
        e instanceof ApiError ? e.message : "Progress could not be saved.",
      );
    }
    setScreen({ s: "reward", world: w });
  };
  const afterReward = (w: World) =>
    setScreen(
      scenesFor("world-outro", w.id).length
        ? { s: "outro", world: w }
        : { s: "map" },
    );
  const hero = charById(project, project.settings.heroCharacterId);
  const tutorialWorld: World = {
    id: "__practice",
    sortOrder: 0,
    title: "Practice",
    subtitle: "",
    dnaLink: "",
    theme: {
      sky: "#E9DDF7",
      ground: "#B8E6A8",
      accent: "#FFDC96",
      scene: "meadow",
      decor: ["🎈", "🎁", "🌼"],
    },
    backgroundAssetId: project.settings.titleBackgroundAssetId,
    musicAssetId: null,
    cast: project.settings.messengerCharacterId
      ? [
          {
            characterId: project.settings.messengerCharacterId,
            line: "You can talk to friends by walking close and pressing Space! Now grab that star!",
          },
        ]
      : [],
    challenge: {
      id: "__practice-ch",
      title: "Practice",
      objective: `Walk to the ${project.settings.prologue.practiceItem.label} and pick it up.`,
      config: {
        mechanic: "collect",
        items: [project.settings.prologue.practiceItem],
        dropZones: [],
        wanderers: null,
        itemsPerRound: null,
        solidSpots: true,
      },
      risk: { timeLimitSec: null, lives: null },
      rewardId: null,
    },
  };
  const hasProgress =
    progress.prologueDone || progress.completedWorldIds.length > 0;
  const allDone = orderedWorlds(project).every((w) =>
    progress.completedWorldIds.includes(w.id),
  );

  return (
    <Shell
      mode={mode}
      textSize={progress.textSize}
      onTools={() => (setToolMsg(""), setMenu("tools"))}
    >
      {celebrate && (
        <div className="toast celebrate" role="status">
          {celebrate}
        </div>
      )}
      {surprise && (
        <SurpriseModal
          project={project}
          preview={mode === "preview"}
          onClose={() => {
            setSurprise(false);
            patch({ surpriseSeenDate: localDate() });
          }}
        />
      )}
      {saveError && (
        <div
          className="toast"
          style={{
            top: "1cqw",
            bottom: "auto",
            background: "#B3261E",
            color: "#fff",
          }}
          role="alert"
        >
          {saveError}
        </div>
      )}

      {screen.s === "title" && (
        <div className="fill title-screen">
          <div className="sparkles" aria-hidden>
            {["✨", "⭐", "💛", "✨", "🎈", "⭐"].map((e, i) => (
              <span
                key={i}
                style={{
                  left: `${8 + i * 15}%`,
                  top: `${10 + ((i * 37) % 70)}%`,
                  animationDelay: `${i * 0.4}s`,
                }}
              >
                {e}
              </span>
            ))}
          </div>
          {hero ? (
            <img className="portrait" src={portraitUrl(project, hero)} alt="" />
          ) : (
            <div />
          )}
          <div>
            <h1 className="p-title">{project.title}</h1>
            {project.edition && (
              <div className="p-edition">{project.edition}</div>
            )}
            {project.subtitle && <p className="p-sub">{project.subtitle}</p>}
            <button className="p-btn gold" onClick={start} autoFocus>
              {hasProgress ? "Continue Adventure" : "Play Adventure"}
            </button>
            {hasProgress && (
              <button className="p-btn" onClick={() => setMenu("reset")}>
                New Game
              </button>
            )}
            <div className="title-more">
              <button className="p-btn" onClick={toggleFullscreen}>
                Full Screen
              </button>
              <button
                className="p-btn"
                onClick={() => patch({ muted: !progress.muted })}
                aria-pressed={!progress.muted}
              >
                {progress.muted ? "🔇 Turn sound on" : "🔊 Turn sound off"}
              </button>
              <button className="p-btn" onClick={() => setMenu("settings")}>
                Settings
              </button>
              <button className="p-btn" onClick={() => setMenu("about")}>
                About
              </button>
            </div>
          </div>
        </div>
      )}

      {screen.s === "prologue" && (
        <DialogueScene
          project={project}
          scenes={scenesFor("prologue")}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === "preview"}
          onDone={() => setScreen({ s: "tutorial" })}
        />
      )}
      {screen.s === "tutorial" && (
        <WorldStage
          key={"t" + nonce}
          project={project}
          world={tutorialWorld}
          settings={settings}
          tutorial
          onComplete={finishPrologue}
          onExit={finishPrologue}
          onSettings={patch}
        />
      )}
      {screen.s === "map" && (
        <MapScreen
          project={project}
          progress={progress}
          onWorld={enterWorld}
          onFinale={() => setScreen({ s: "finale" })}
          onArcade={
            progress.finaleSeen || mode === "preview"
              ? () => setScreen({ s: "arcade" })
              : undefined
          }
          onSurprise={
            (progress.finaleSeen || mode === "preview") &&
            unlockedSurprises(project, localDate(), mode === "preview").length
              ? () => setSurprise(true)
              : undefined
          }
          surpriseNew={progress.surpriseSeenDate !== localDate()}
          onMenu={() => setScreen({ s: "title" })}
          onToggleMute={() => patch({ muted: !progress.muted })}
        />
      )}
      {screen.s === "arcade" && (
        <ArcadeHub
          project={project}
          progress={progress}
          onPlay={(game) => setScreen({ s: "arcade-game", game })}
          onExit={() => setScreen({ s: "map" })}
        />
      )}
      {screen.s === "arcade-game" &&
        (() => {
          const game = screen.game;
          const common = {
            key: game + nonce,
            project,
            best: progress.arcadeBest[game] ?? 0,
            muted: settings.muted,
            reducedMotion: settings.reducedMotion,
            onScore: async (score: number) => {
              try {
                const before = progress;
                const next = await api.arcadeScore(
                  projectId,
                  player,
                  game,
                  score,
                );
                setProgress(next);
                // DAY-02/03: celebrate today's challenge and the new album sticker
                const had = unlockedStickers(project, before).length;
                const now = unlockedStickers(project, next);
                const msgs: string[] = [];
                if (
                  next.daily.done &&
                  !(before.daily.date === next.daily.date && before.daily.done)
                )
                  msgs.push("⭐ Today's challenge complete!");
                if (now.length > had)
                  msgs.push(
                    `📒 New sticker: ${now
                      .slice(had)
                      .map((c) => c.name)
                      .join(", ")}!`,
                  );
                if (msgs.length) {
                  setCelebrate(msgs.join("  "));
                  setTimeout(() => setCelebrate(null), 3500);
                }
              } catch (e) {
                setSaveError(
                  e instanceof ApiError
                    ? e.message
                    : "Score could not be saved.",
                );
              }
            },
            onExit: () => setScreen({ s: "arcade" }),
          };
          const Game = {
            "dog-dash": DogDash,
            "yarn-grid": YarnGrid,
            "food-rush": FoodRush,
            "garden-merge": GardenMerge,
            "bug-squash": BugSquash,
            "tidy-up": TidyUp,
            "shop-stack": ShopStack,
          }[game];
          return <Game {...common} />;
        })()}
      {screen.s === "intro" && (
        <DialogueScene
          project={project}
          scenes={scenesFor("world-intro", screen.world.id)}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === "preview"}
          background={themeBg(screen.world)}
          onDone={() =>
            setScreen({ s: "play", world: screen.world, howTo: true })
          }
        />
      )}
      {screen.s === "play" && (
        <WorldStage
          key={screen.world.id + nonce}
          project={project}
          world={screen.world}
          settings={settings}
          howTo={screen.howTo}
          onComplete={() => completeWorld(screen.world)}
          onExit={() => setScreen({ s: "map" })}
          onSettings={patch}
        />
      )}
      {screen.s === "reward" && (
        <div className="fill" style={{ background: themeBg(screen.world) }}>
          <div className="overlay">
            <div className="panel">
              <div
                className="reward-key"
                style={{
                  filter: `drop-shadow(0 0 2cqw ${reward(screen.world)?.color ?? "#FFDC96"})`,
                }}
              >
                🔑
              </div>
              <h2>
                {reward(screen.world)
                  ? `You earned the ${reward(screen.world)!.label}!`
                  : `${screen.world.title} complete!`}
              </h2>
              <p>
                {
                  progress.rewardIds.filter(
                    (r) => project.rewards.find((x) => x.id === r)?.isKey,
                  ).length
                }{" "}
                of {project.rewards.filter((r) => r.isKey).length} keys
                collected
              </p>
              {allDone && isFinaleUnlocked(progress, project) && (
                <p>✨ Every key is yours. The castle gates are opening… ✨</p>
              )}
              <button
                className="p-btn gold"
                onClick={() => afterReward(screen.world)}
                autoFocus
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
      {screen.s === "outro" && (
        <DialogueScene
          project={project}
          scenes={scenesFor("world-outro", screen.world.id)}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === "preview"}
          background={themeBg(screen.world)}
          onDone={() => setScreen({ s: "map" })}
        />
      )}
      {screen.s === "finale" && (
        <FinaleScreen
          key={"f" + nonce}
          project={project}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === "preview"}
          onReplay={() => {
            setScreen({ s: "map" });
            setTimeout(() => setScreen({ s: "finale" }), 0);
          }}
          onExit={() => {
            patch({ finaleSeen: true });
            setScreen({ s: "map" });
          }}
        />
      )}

      {menu && (
        <div className="overlay" onClick={() => setMenu(null)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            {menu === "settings" && (
              <>
                <h2>Settings</h2>
                <label>
                  <input
                    type="checkbox"
                    checked={progress.muted}
                    onChange={(e) => patch({ muted: e.target.checked })}
                  />{" "}
                  Mute sound
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={progress.reducedMotion}
                    onChange={(e) => patch({ reducedMotion: e.target.checked })}
                  />{" "}
                  Reduce motion
                </label>
                {project.settings.abilities.dash && (
                  <label>
                    <input
                      type="checkbox"
                      checked={progress.dashEnabled}
                      onChange={(e) => patch({ dashEnabled: e.target.checked })}
                    />{" "}
                    Run faster with Shift (dash)
                  </label>
                )}
                <label>
                  Text size{" "}
                  <select
                    value={progress.textSize}
                    onChange={(e) =>
                      patch({
                        textSize: e.target.value as
                          "normal" | "large" | "xlarge",
                      })
                    }
                    aria-label="Text size"
                  >
                    <option value="normal">Normal</option>
                    <option value="large">Large (TV)</option>
                    <option value="xlarge">Extra large (projector)</option>
                  </select>
                </label>
                <div
                  className="row"
                  style={{ display: "flex", gap: "1cqw", alignItems: "center" }}
                >
                  <button className="p-btn small" onClick={soundTest}>
                    🔊 Sound test
                  </button>
                  <span className="small">
                    No sound? Check the volume and the output device (speaker
                    icon → Sound settings).
                  </span>
                </div>
                <button className="p-btn small" onClick={toggleFullscreen}>
                  ⛶ Full screen on / off (F)
                </button>
                <p className="small">
                  Controls: arrow keys or WASD to move · Space to talk · Shift
                  to dash · Esc to pause · F for full screen
                </p>
              </>
            )}
            {menu === "tools" && mode === "preview" && (
              <TestTools
                project={project}
                progress={progress}
                message={toolMsg}
                go={(sc) => {
                  setNonce((n) => n + 1);
                  setScreen(sc);
                  setMenu(null);
                }}
                world={(w) => {
                  setNonce((n) => n + 1);
                  setScreen({ s: "play", world: w });
                  setMenu(null);
                }}
                giveAllKeys={async () => {
                  // same order a player would follow: prologue first, then each world (progression rules stay enforced)
                  let p = await api.patchProgress(projectId, player, {
                    prologueDone: true,
                  });
                  for (const w of orderedWorlds(project))
                    if (!p.completedWorldIds.includes(w.id))
                      p = await api.completeWorld(projectId, player, w.id);
                  setProgress(p);
                  setToolMsg(
                    "All worlds marked complete and all keys given (test progress only).",
                  );
                }}
                reset={async () => {
                  setProgress(await api.resetProgress(projectId, player));
                  setNonce((n) => n + 1);
                  setScreen({ s: "title" });
                  setToolMsg(
                    "Test progress reset. Your game content was not changed.",
                  );
                }}
                reload={async () => {
                  await load();
                  setMenu("tools");
                  setToolMsg("Reloaded the latest content from the Creator.");
                }}
              />
            )}
            {menu === "about" && (
              <>
                <h2>{project.title}</h2>
                <p>{project.tagline || "A personalized adventure."}</p>
                <p className="small">{brandText(BRAND.aboutLine)}</p>
              </>
            )}
            {menu === "reset" && (
              <>
                <h2>Start a new game?</h2>
                <p>
                  This clears the keys and progress for this game only. The game
                  itself is not changed.
                </p>
                <button
                  className="p-btn gold"
                  onClick={async () => {
                    const p = await api.resetProgress(projectId, player);
                    setProgress(p);
                    setMenu(null);
                  }}
                >
                  Yes, start over
                </button>
              </>
            )}
            <button className="p-btn" onClick={() => setMenu(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </Shell>
  );
}

/** Full-screen toggle (owner requirement 2026-12-04). Works on any screen; F key toggles; Esc leaves (browser default). */
export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else
    document.documentElement
      .requestFullscreen({ navigationUI: "hide" })
      .catch(() => {});
}

/** True when the 16:9 letterbox leaves room for a corner button OUTSIDE the game picture. */
const letterboxRoom = () => {
  const w = innerWidth,
    h = innerHeight;
  const sw = Math.min(w, (h * 16) / 9),
    sh = Math.min(h, (w * 9) / 16);
  return (w - sw) / 2 >= 48 || (h - sh) / 2 >= 48;
};

function FullscreenButton() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  const [room, setRoom] = useState(letterboxRoom());
  useEffect(() => {
    const fit = () => setRoom(letterboxRoom());
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    const key = (e: KeyboardEvent) => {
      if (
        (e.key === "f" || e.key === "F") &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        )
      )
        toggleFullscreen();
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", key);
    };
  }, []);
  // Never drawn over the game picture; in full screen use F / Esc, the title menu or Settings (DEV-018).
  if (on || !room) return null;
  return (
    <button
      className="fs-btn"
      onClick={toggleFullscreen}
      title={on ? "Exit full screen (F)" : "Full screen (F)"}
      aria-label={on ? "Exit full screen" : "Full screen"}
    >
      {on ? "🗗" : "⛶"}
    </button>
  );
}

function Shell({
  children,
  mode,
  textSize = "normal",
  onTools,
}: {
  children: React.ReactNode;
  mode: "play" | "preview";
  textSize?: string;
  onTools?: () => void;
}) {
  return (
    <div className={`player-root ts-${textSize}`}>
      <FullscreenButton />
      <div className="stage">
        {mode === "preview" &&
          (onTools ? (
            <button
              className="preview-badge tools"
              onClick={onTools}
              title="Test tools: jump to any world, preview the finale, reset test progress"
            >
              PREVIEW · 🧪 Test tools
            </button>
          ) : (
            <div className="preview-badge">TEST PLAY — practice save</div>
          ))}
        {children}
      </div>
    </div>
  );
}

/** Preview-only tester panel (owner request 2026-12-04, TST-01). Changes TEST progress only — never game content. */
function TestTools(props: {
  project: Project;
  progress: Progress;
  message: string;
  go: (s: Screen) => void;
  world: (w: World) => void;
  giveAllKeys: () => Promise<void>;
  reset: () => Promise<void>;
  reload: () => Promise<void>;
}) {
  const { project, progress } = props;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = (f: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      setErr(
        e instanceof ApiError
          ? e.message
          : "That did not work. Try Reload content.",
      );
    } finally {
      setBusy(false);
    }
  };
  const keys = project.rewards.filter((r) => r.isKey);
  return (
    <div className="test-tools">
      <h2>🧪 Test tools</h2>
      <p className="small">
        Test play only. These change the <b>practice save</b> only — your game,
        characters, greetings and media are never changed.
      </p>
      <div className="tt-label">Play a world directly</div>
      <div className="tt-grid">
        {orderedWorlds(project).map((w, i) => (
          <button
            key={w.id}
            className="p-btn small"
            onClick={() => props.world(w)}
          >
            {progress.completedWorldIds.includes(w.id) ? "✓ " : ""}
            {i + 1}. {w.title}
          </button>
        ))}
      </div>
      <div className="tt-row">
        <button
          className="p-btn small gold"
          onClick={() => props.go({ s: "finale" })}
        >
          🏰 Test the finale
        </button>
        <button
          className="p-btn small"
          onClick={() => props.go({ s: "prologue" })}
        >
          📜 Prologue
        </button>
        <button
          className="p-btn small"
          onClick={() => props.go({ s: "arcade" })}
        >
          🕹️ Arcade
        </button>
        <button className="p-btn small" onClick={() => props.go({ s: "map" })}>
          🗺️ Map
        </button>
        <button
          className="p-btn small"
          onClick={() => props.go({ s: "title" })}
        >
          🏠 Title
        </button>
      </div>
      <div className="tt-row">
        <button
          className="p-btn small"
          disabled={busy}
          onClick={run(props.giveAllKeys)}
        >
          🔑 Give all keys (
          {
            progress.rewardIds.filter((r) => keys.some((k) => k.id === r))
              .length
          }
          /{keys.length})
        </button>
        <button
          className="p-btn small"
          disabled={busy}
          onClick={run(props.reset)}
        >
          ↺ Reset test progress
        </button>
        <button
          className="p-btn small"
          disabled={busy}
          onClick={run(props.reload)}
        >
          ⟳ Reload content
        </button>
        <a className="p-btn small" href={`#/project/${project.id}/characters`}>
          ✎ Open the Creator
        </a>
      </div>
      {props.message && <p className="tt-msg">{props.message}</p>}
      {err && (
        <p
          className="tt-msg"
          style={{ background: "#fde4e2", color: "#b3261e" }}
        >
          {err}
        </p>
      )}
      <p className="small">
        Sample and unapproved greetings appear in the preview finale with a
        label; the real player never shows them unless approved.
      </p>
    </div>
  );
}
