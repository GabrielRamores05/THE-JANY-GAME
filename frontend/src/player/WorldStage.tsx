import { useEffect, useRef, useState } from 'react';
import { startWorld, type EngineHandle } from '../../../engine/src/index.ts';
import type { RiskState } from '../../../engine/src/types.ts';
import type { Project, World } from '../../../shared/schema.ts';
import { assetUrl } from '../api/client.ts';

type Settings = { muted: boolean; reducedMotion: boolean; dashEnabled: boolean };
type Props = {
  project: Project;
  world: World;
  settings: Settings;
  tutorial?: boolean;
  /** Show a "How to play" card before the challenge starts (normal entry from the map). */
  howTo?: boolean;
  onComplete: () => void;
  onExit: () => void;
  onSettings: (s: Partial<Settings>) => void;
};

const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export function WorldStage({ project, world, settings, tutorial, howTo, onComplete, onExit, onSettings }: Props) {
  const qa = new URLSearchParams(location.search).get('qa') === '1';
  const [ready, setReady] = useState(!howTo || qa);
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<EngineHandle | null>(null);
  const [count, setCount] = useState({ done: 0, target: 1 });
  const [risk, setRisk] = useState<RiskState | null>(null);
  const [failed, setFailed] = useState<null | 'time' | 'lives'>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [touch, setTouch] = useState(isTouch());
  const toastTimer = useRef<number>(0);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  useEffect(() => {
    if (!host.current) return;
    const h = startWorld(host.current, {
      project,
      world,
      assetUrl: assetUrl(project.id),
      reducedMotion: settings.reducedMotion,
      muted: settings.muted,
      dashEnabled: settings.dashEnabled,
      tutorial,
      qaAutopilot: qa,
      callbacks: {
        onProgress: (done, target) => setCount({ done, target }),
        onRisk: (r) => setRisk(r),
        onFail: (reason) => setFailed(reason),
        onComplete: () => completeRef.current(),
        onToast: (t) => {
          setToast(t);
          clearTimeout(toastTimer.current);
          toastTimer.current = window.setTimeout(() => setToast(null), 2600);
        },
      },
    });
    engine.current = h;
    return () => {
      clearTimeout(toastTimer.current);
      h.destroy();
      engine.current = null;
    };
    // restart only when the world changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.id, project.id]);

  useEffect(() => engine.current?.setMuted(settings.muted), [settings.muted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!readyRef.current) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const readyRef = useRef(ready);
  readyRef.current = ready;
  useEffect(() => {
    if (paused || !ready) engine.current?.pause();
    else engine.current?.resume();
  }, [paused, ready]);

  const mech = world.challenge.config.mechanic;
  const needsMove = mech === 'collect' || mech === 'rescue' || mech === 'catch';

  return (
    <div className="fill">
      <div className="phaser-host" ref={host} />
      <div className={world.theme.view === 'third-person-blocks' ? 'hud terrace-hud' : 'hud'}>
        {world.theme.view === 'third-person-blocks' ? <details className="hud-box objective">
          <summary><b>{tutorial ? 'Practice' : world.title}</b></summary>
          <div>{world.challenge.objective || world.challenge.title}</div>
          <small>{touch ? 'Stick up/down to walk · left/right to turn' : '↑↓ or W/S walk · ←→ turn · A/D sidestep'}</small>
        </details> : <div className="hud-box objective">
          <b>{tutorial ? 'Practice' : world.title}</b>
          <div>{world.challenge.objective || world.challenge.title}</div>
          {world.theme.view && <small>{touch ? 'Stick up/down to walk · left/right to turn' : '↑↓ or W/S walk · ←→ turn · A/D sidestep'}</small>}
        </div>}
        <div className="hud-box count" aria-live="polite">
          {count.done}/{count.target}
        </div>
        {risk?.secondsLeft != null && (
          <div className={`hud-box clock${risk.secondsLeft <= 10 ? ' hurry' : ''}`} aria-live="off" title="Finish before the clock runs out">
            ⏱ {Math.floor(risk.secondsLeft / 60)}:{String(risk.secondsLeft % 60).padStart(2, '0')}
            {risk.attempt > 1 && <small> · try {risk.attempt}</small>}
          </div>
        )}
        {risk?.lives != null && (
          <div className="hud-box hearts" title={`${risk.livesLeft} of ${risk.lives} hearts left`} aria-label={`${risk.livesLeft} of ${risk.lives} hearts left`}>
            {Array.from({ length: risk.lives }, (_, i) => (i < (risk.livesLeft ?? 0) ? '❤️' : '🤍')).join('')}
            {risk.secondsLeft == null && risk.attempt > 1 && <small> · try {risk.attempt}</small>}
          </div>
        )}
        <div className="spacer" />
        <button className="icon-btn" title={settings.muted ? 'Sound on' : 'Mute'} onClick={() => onSettings({ muted: !settings.muted })}>
          {settings.muted ? '🔇' : '🔊'}
        </button>
        <button className="icon-btn" title="How to play" aria-label="How to play" onClick={() => setReady(false)}>
          ❓
        </button>
        <button className="icon-btn" title="Pause (Esc)" onClick={() => setPaused(true)}>
          ⏸️
        </button>
      </div>
      {toast && <div className="toast">{toast}</div>}
      {touch && needsMove && !paused && <TouchControls engine={engine} horizontal={mech === 'catch'} dash={settings.dashEnabled && project.settings.abilities.dash} />}
      {!ready && <HowToPlay world={world} touch={touch} onStart={() => setReady(true)} onExit={onExit} />}
      {failed && (
        <div className="overlay">
          <div className="panel fail-panel" role="alertdialog" aria-label="Stage failed">
            <div className="fail-icon">{failed === 'time' ? '⏰' : '💔'}</div>
            <h2>{failed === 'time' ? "Time's up!" : 'Out of hearts!'}</h2>
            <p>Every hero stumbles sometimes. This stage starts over — with a brand-new challenge.</p>
            <div className="opts">
              <button
                className="p-btn gold"
                autoFocus
                onClick={() => {
                  setFailed(null);
                  setCount({ done: 0, target: count.target });
                  engine.current?.retry();
                }}
              >
                Try again
              </button>
              <button className="p-btn" onClick={onExit}>
                Back to map
              </button>
            </div>
          </div>
        </div>
      )}
      {paused && (
        <div className="overlay">
          <div className="panel">
            <h2>Paused</h2>
            <div className="opts">
              <button className="p-btn gold" onClick={() => setPaused(false)}>
                Resume
              </button>
              <button
                className="p-btn"
                onClick={() => {
                  setPaused(false);
                  setCount({ done: 0, target: count.target });
                  engine.current?.retry();
                }}
              >
                Retry challenge
              </button>
              <button className="p-btn" onClick={onExit}>
                {tutorial ? 'Skip practice' : 'Back to map'}
              </button>
            </div>
            <label>
              <input type="checkbox" checked={settings.muted} onChange={(e) => onSettings({ muted: e.target.checked })} /> Mute sound
            </label>
            <label>
              <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => onSettings({ reducedMotion: e.target.checked })} /> Reduce motion
            </label>
            {project.settings.abilities.dash && (
              <label>
                <input type="checkbox" checked={settings.dashEnabled} onChange={(e) => onSettings({ dashEnabled: e.target.checked })} /> Run faster with Shift (dash)
              </label>
            )}
            <label>
              <input type="checkbox" checked={touch} onChange={(e) => setTouch(e.target.checked)} /> On-screen controls
            </label>
            <p className="small">Retry keeps every key you have already earned.</p>
          </div>
        </div>
      )}
    </div>
  );
}

const CONTROLS: Record<string, { key: string; touch: string }> = {
  collect: { key: 'Walk with the arrow keys (or W A S D). Walk into an item to pick it up, then take it where it belongs.', touch: 'Walk with the stick. Walk into an item to pick it up, then take it where it belongs.' },
  rescue: { key: 'Walk with the arrow keys (or W A S D). Walk up to each friend to bring them along.', touch: 'Walk with the stick. Walk up to each friend to bring them along.' },
  catch: { key: 'Move left and right with the arrow keys (or A / D) to catch what falls.', touch: 'Slide the stick left and right to catch what falls.' },
  match: { key: 'Click a card on the left, then its partner on the right.', touch: 'Tap a card on the left, then its partner on the right.' },
  order: { key: 'Click the steps in the right order.', touch: 'Tap the steps in the right order.' },
  dialogue: { key: 'Press Space or click to read on.', touch: 'Tap to read on.' },
};

/** "How to play" card shown before a world starts and from the ❓ button. */
function HowToPlay({ world, touch, onStart, onExit }: { world: World; touch: boolean; onStart: () => void; onExit: () => void }) {
  const mech = world.challenge.config.mechanic;
  const c = CONTROLS[mech] ?? CONTROLS.collect;
  const r = world.challenge.risk;
  const turnView = !!world.theme.view && (mech === 'collect' || mech === 'rescue');
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onStart]);
  return (
    <div className="overlay">
      <div className="panel howto" role="dialog" aria-label="How to play">
        <h2>{world.title}</h2>
        <p className="howto-goal">🎯 {world.challenge.objective || world.challenge.title}</p>
        <ul>
          <li>🎮 {turnView ? (touch ? 'Push the stick up to walk, left and right to turn.' : 'Up / down (W / S) to walk, left / right to turn, A / D to step sideways.') : touch ? c.touch : c.key}</li>
          {r.timeLimitSec != null && <li>⏱ You have {r.timeLimitSec >= 60 ? `${Math.floor(r.timeLimitSec / 60)} min ${r.timeLimitSec % 60 ? `${r.timeLimitSec % 60} s` : ''}` : `${r.timeLimitSec} seconds`}. Watch the clock at the top.</li>}
          {r.lives != null && <li>❤️ You have {r.lives} heart{r.lives > 1 ? 's' : ''}. Mistakes cost a heart.</li>}
          {(r.timeLimitSec != null || r.lives != null) && <li>🔄 If you run out, the stage simply starts again. Keys you already have are safe.</li>}
          <li>⏸ Esc pauses. The ❓ button shows this card again.</li>
        </ul>
        <div className="opts">
          <button className="p-btn gold" autoFocus onClick={onStart}>
            Start ▶
          </button>
          <button className="p-btn" onClick={onExit}>
            Back to map
          </button>
        </div>
      </div>
    </div>
  );
}

function TouchControls({ engine, horizontal, dash }: { engine: React.RefObject<EngineHandle | null>; horizontal: boolean; dash: boolean }) {
  const joy = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const input = useRef({ x: 0, y: 0, action: false, dash: false });
  const push = () => engine.current?.setVirtualInput(input.current);

  const move = (e: React.PointerEvent) => {
    const r = joy.current!.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = horizontal ? 0 : (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    input.current.x = Math.abs(x) < 0.15 ? 0 : x;
    input.current.y = Math.abs(y) < 0.15 ? 0 : y;
    setKnob({ x, y });
    push();
  };
  const end = () => {
    input.current.x = input.current.y = 0;
    setKnob({ x: 0, y: 0 });
    push();
  };
  const btn = (k: 'action' | 'dash', v: boolean) => {
    input.current[k] = v;
    push();
  };
  return (
    <div className="touch">
      <div
        className="joy"
        ref={joy}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => e.buttons && move(e)}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="knob" style={{ left: `${50 + knob.x * 35}%`, top: `${50 + knob.y * 35}%` }} />
      </div>
      <div className="btns">
        {dash && (
          <button onPointerDown={() => btn('dash', true)} onPointerUp={() => btn('dash', false)} onPointerLeave={() => btn('dash', false)}>
            DASH
          </button>
        )}
        {!horizontal && (
          <button onPointerDown={() => btn('action', true)} onPointerUp={() => btn('action', false)} onPointerLeave={() => btn('action', false)}>
            TALK
          </button>
        )}
      </div>
    </div>
  );
}
