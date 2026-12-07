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
  onComplete: () => void;
  onExit: () => void;
  onSettings: (s: Partial<Settings>) => void;
};

const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export function WorldStage({ project, world, settings, tutorial, onComplete, onExit, onSettings }: Props) {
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
      qaAutopilot: new URLSearchParams(location.search).get('qa') === '1',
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
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') setPaused((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (paused) engine.current?.pause();
    else engine.current?.resume();
  }, [paused]);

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
        <button className="icon-btn" title="Pause (Esc)" onClick={() => setPaused(true)}>
          ⏸️
        </button>
      </div>
      {toast && <div className="toast">{toast}</div>}
      {touch && needsMove && !paused && <TouchControls engine={engine} horizontal={mech === 'catch'} dash={settings.dashEnabled && project.settings.abilities.dash} />}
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
                <input type="checkbox" checked={settings.dashEnabled} onChange={(e) => onSettings({ dashEnabled: e.target.checked })} /> Dash ability (Shift)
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
