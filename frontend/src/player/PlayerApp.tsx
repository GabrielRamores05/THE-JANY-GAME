/**
 * Game Player console (FR-024, FR-025, VIS-10..13). Plays a project snapshot loaded from the local
 * backend. Progress is stored server-side per project/player; preview uses a separate player record.
 */
import { useCallback, useEffect, useState } from 'react';
import { PLAYER_IDS, type Progress, type Project, type World } from '../../../shared/schema.ts';
import { isFinaleUnlocked } from '../../../shared/progress.ts';
import { orderedWorlds } from '../../../shared/validate.ts';
import { api, assetUrl, ApiError } from '../api/client.ts';
import { charById, portraitUrl } from '../lib/art.ts';
import { DialogueScene } from './DialogueScene.tsx';
import { WorldStage } from './WorldStage.tsx';
import { MapScreen } from './MapScreen.tsx';
import { FinaleScreen } from './FinaleScreen.tsx';
import '../styles/player.css';

type Screen =
  | { s: 'loading' }
  | { s: 'error'; message: string }
  | { s: 'title' }
  | { s: 'prologue' }
  | { s: 'tutorial' }
  | { s: 'intro'; world: World }
  | { s: 'play'; world: World }
  | { s: 'reward'; world: World }
  | { s: 'outro'; world: World }
  | { s: 'map' }
  | { s: 'finale' };

export function PlayerApp({ projectId, mode }: { projectId: string; mode: 'play' | 'preview' }) {
  const player = mode === 'preview' ? PLAYER_IDS.preview : PLAYER_IDS.play;
  const [project, setProject] = useState<Project | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [screen, setScreen] = useState<Screen>({ s: 'loading' });
  const [menu, setMenu] = useState<null | 'settings' | 'reset' | 'about'>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [snap, prog] = await Promise.all([api.snapshot(projectId, mode), api.progress(projectId, player)]);
      setProject(snap.project);
      setProgress(prog);
      setScreen({ s: 'title' });
      document.title = snap.project.title;
    } catch (e) {
      setScreen({ s: 'error', message: e instanceof ApiError ? e.message : 'Could not load the game.' });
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
      setSaveError(e instanceof ApiError ? e.message : 'Progress could not be saved.');
    }
  };

  // title / world music
  const musicId =
    screen.s === 'title' || screen.s === 'map' ? project?.settings.titleMusicAssetId : screen.s === 'play' || screen.s === 'intro' ? screen.world.musicAssetId : null;
  useEffect(() => {
    if (!project || !musicId || progress?.muted) return;
    const a = new Audio(assetUrl(project.id)(musicId)!);
    a.loop = true;
    a.volume = 0.35;
    a.play().catch(() => {});
    return () => a.pause();
  }, [musicId, progress?.muted, project]);

  if (screen.s === 'loading') return <Shell mode={mode}><div className="fill" style={{ display: 'grid', placeItems: 'center', color: '#29213F', fontSize: '3cqw' }}>Loading…</div></Shell>;
  if (screen.s === 'error' || !project || !progress)
    return (
      <Shell mode={mode}>
        <div className="overlay">
          <div className="panel">
            <h2>Oops!</h2>
            <p>{screen.s === 'error' ? screen.message : 'Something went wrong.'}</p>
            <button className="p-btn gold" onClick={load}>
              Try again
            </button>
          </div>
        </div>
      </Shell>
    );

  const settings = { muted: progress.muted, reducedMotion: progress.reducedMotion, dashEnabled: progress.dashEnabled };
  const scenesFor = (placement: string, worldId?: string) =>
    project.scenes.filter((s) => s.placement === placement && (worldId ? s.worldId === worldId : true)).sort((a, b) => a.sortOrder - b.sortOrder);
  const themeBg = (w: World) => `linear-gradient(180deg, ${w.theme.sky} 0%, #ffffff 45%, ${w.theme.ground} 100%)`;
  const reward = (w: World) => project.rewards.find((r) => r.id === w.challenge.rewardId);

  const start = () => {
    if (project.settings.prologue.enabled && !progress.prologueDone) setScreen({ s: 'prologue' });
    else setScreen({ s: 'map' });
  };
  const finishPrologue = async () => {
    await patch({ prologueDone: true });
    setScreen({ s: 'map' });
  };
  const enterWorld = (id: string) => {
    const w = project.worlds.find((x) => x.id === id)!;
    patch({ lastWorldId: id });
    setScreen(scenesFor('world-intro', w.id).length ? { s: 'intro', world: w } : { s: 'play', world: w });
  };
  const completeWorld = async (w: World) => {
    try {
      setProgress(await api.completeWorld(projectId, player, w.id));
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : 'Progress could not be saved.');
    }
    setScreen({ s: 'reward', world: w });
  };
  const afterReward = (w: World) => setScreen(scenesFor('world-outro', w.id).length ? { s: 'outro', world: w } : { s: 'map' });
  const hero = charById(project, project.settings.heroCharacterId);
  const tutorialWorld: World = {
    id: '__practice',
    sortOrder: 0,
    title: 'Practice',
    subtitle: '',
    dnaLink: '',
    theme: { sky: '#E9DDF7', ground: '#B8E6A8', accent: '#FFDC96', decor: ['🎈', '🎁', '🌼'] },
    backgroundAssetId: project.settings.titleBackgroundAssetId,
    musicAssetId: null,
    cast: project.settings.messengerCharacterId ? [{ characterId: project.settings.messengerCharacterId, line: 'You can talk to friends by walking close and pressing Space! Now grab that star!' }] : [],
    challenge: {
      id: '__practice-ch',
      title: 'Practice',
      objective: `Walk to the ${project.settings.prologue.practiceItem.label} and pick it up.`,
      config: { mechanic: 'collect', items: [project.settings.prologue.practiceItem], dropZones: [], wanderers: null },
      rewardId: null,
    },
  };
  const hasProgress = progress.prologueDone || progress.completedWorldIds.length > 0;
  const allDone = orderedWorlds(project).every((w) => progress.completedWorldIds.includes(w.id));

  return (
    <Shell mode={mode}>
      {saveError && (
        <div className="toast" style={{ top: '1cqw', bottom: 'auto', background: '#B3261E', color: '#fff' }} role="alert">
          {saveError}
        </div>
      )}

      {screen.s === 'title' && (
        <div className="fill title-screen">
          <div className="sparkles" aria-hidden>
            {['✨', '⭐', '💛', '✨', '🎈', '⭐'].map((e, i) => (
              <span key={i} style={{ left: `${8 + i * 15}%`, top: `${10 + ((i * 37) % 70)}%`, animationDelay: `${i * 0.4}s` }}>
                {e}
              </span>
            ))}
          </div>
          {hero ? <img className="portrait" src={portraitUrl(project, hero)} alt="" /> : <div />}
          <div>
            <h1 className="p-title">{project.title}</h1>
            {project.edition && <div className="p-edition">{project.edition}</div>}
            {project.subtitle && <p className="p-sub">{project.subtitle}</p>}
            <button className="p-btn gold" onClick={start} autoFocus>
              {hasProgress ? 'Continue Adventure' : 'Play Adventure'}
            </button>
            {hasProgress && (
              <button className="p-btn" onClick={() => setMenu('reset')}>
                New Game
              </button>
            )}
            <button className="p-btn" onClick={toggleFullscreen}>
              Full Screen
            </button>
            <button className="p-btn" onClick={() => setMenu('settings')}>
              Settings
            </button>
            <button className="p-btn" onClick={() => setMenu('about')}>
              About
            </button>
          </div>
        </div>
      )}

      {screen.s === 'prologue' && (
        <DialogueScene
          project={project}
          scenes={scenesFor('prologue')}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === 'preview'}
          onDone={() => setScreen({ s: 'tutorial' })}
        />
      )}
      {screen.s === 'tutorial' && (
        <WorldStage project={project} world={tutorialWorld} settings={settings} tutorial onComplete={finishPrologue} onExit={finishPrologue} onSettings={patch} />
      )}
      {screen.s === 'map' && (
        <MapScreen project={project} progress={progress} onWorld={enterWorld} onFinale={() => setScreen({ s: 'finale' })} onMenu={() => setScreen({ s: 'title' })} onToggleMute={() => patch({ muted: !progress.muted })} />
      )}
      {screen.s === 'intro' && (
        <DialogueScene
          project={project}
          scenes={scenesFor('world-intro', screen.world.id)}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === 'preview'}
          background={themeBg(screen.world)}
          onDone={() => setScreen({ s: 'play', world: screen.world })}
        />
      )}
      {screen.s === 'play' && (
        <WorldStage project={project} world={screen.world} settings={settings} onComplete={() => completeWorld(screen.world)} onExit={() => setScreen({ s: 'map' })} onSettings={patch} />
      )}
      {screen.s === 'reward' && (
        <div className="fill" style={{ background: themeBg(screen.world) }}>
          <div className="overlay">
            <div className="panel">
              <div className="reward-key" style={{ filter: `drop-shadow(0 0 2cqw ${reward(screen.world)?.color ?? '#FFDC96'})` }}>
                🔑
              </div>
              <h2>{reward(screen.world) ? `You earned the ${reward(screen.world)!.label}!` : `${screen.world.title} complete!`}</h2>
              <p>
                {progress.rewardIds.filter((r) => project.rewards.find((x) => x.id === r)?.isKey).length} of {project.rewards.filter((r) => r.isKey).length} keys collected
              </p>
              {allDone && isFinaleUnlocked(progress, project) && <p>✨ Every key is yours. The castle gates are opening… ✨</p>}
              <button className="p-btn gold" onClick={() => afterReward(screen.world)} autoFocus>
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
      {screen.s === 'outro' && (
        <DialogueScene
          project={project}
          scenes={scenesFor('world-outro', screen.world.id)}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === 'preview'}
          background={themeBg(screen.world)}
          onDone={() => setScreen({ s: 'map' })}
        />
      )}
      {screen.s === 'finale' && (
        <FinaleScreen
          project={project}
          muted={settings.muted}
          reducedMotion={settings.reducedMotion}
          preview={mode === 'preview'}
          onReplay={() => {
            setScreen({ s: 'map' });
            setTimeout(() => setScreen({ s: 'finale' }), 0);
          }}
          onExit={() => {
            patch({ finaleSeen: true });
            setScreen({ s: 'map' });
          }}
        />
      )}

      {menu && (
        <div className="overlay" onClick={() => setMenu(null)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            {menu === 'settings' && (
              <>
                <h2>Settings</h2>
                <label>
                  <input type="checkbox" checked={progress.muted} onChange={(e) => patch({ muted: e.target.checked })} /> Mute sound
                </label>
                <label>
                  <input type="checkbox" checked={progress.reducedMotion} onChange={(e) => patch({ reducedMotion: e.target.checked })} /> Reduce motion
                </label>
                {project.settings.abilities.dash && (
                  <label>
                    <input type="checkbox" checked={progress.dashEnabled} onChange={(e) => patch({ dashEnabled: e.target.checked })} /> Dash ability (Shift)
                  </label>
                )}
                <p className="small">Controls: arrow keys or WASD to move · Space to talk · Shift to dash · Esc to pause · F for full screen</p>
              </>
            )}
            {menu === 'about' && (
              <>
                <h2>{project.title}</h2>
                <p>{project.tagline || 'A personalized adventure.'}</p>
                <p className="small">Created with GIFTQUEST · runs privately on this computer.</p>
              </>
            )}
            {menu === 'reset' && (
              <>
                <h2>Start a new game?</h2>
                <p>This clears the keys and progress for this game only. The game itself is not changed.</p>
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
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

function FullscreenButton() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'f' || e.key === 'F') && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) toggleFullscreen();
    };
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('keydown', key);
    };
  }, []);
  return (
    <button className="fs-btn" onClick={toggleFullscreen} title={on ? 'Exit full screen (F)' : 'Full screen (F)'} aria-label={on ? 'Exit full screen' : 'Full screen'}>
      {on ? '🗗' : '⛶'}
    </button>
  );
}

function Shell({ children, mode }: { children: React.ReactNode; mode: 'play' | 'preview' }) {
  return (
    <div className="player-root">
      <FullscreenButton />
      <div className="stage">
        {mode === 'preview' && <div className="preview-badge">PREVIEW — separate test progress</div>}
        {children}
      </div>
    </div>
  );
}
