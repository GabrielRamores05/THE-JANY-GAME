/** Shared pieces for the arcade games (ARC-03…07): loop, effects, HUD, game-over panel, portraits. */
import { useEffect, useMemo, useRef } from 'react';
import { sfx, setSfxMuted } from '../../../../engine/src/sfx.ts';
import type { Character, Project } from '../../../../shared/schema.ts';
import { portraitUrl } from '../../lib/art.ts';

export const W = 1280, H = 720;
export { sfx };

export type ArcadeProps = {
  project: Project;
  best: number;
  muted: boolean;
  reducedMotion: boolean;
  onScore: (score: number) => Promise<void> | void;
  onExit: () => void;
};

/** Runs step(dt) and draw(ctx, t) every frame on a 1280×720 logical canvas (rendered at 1920×1080). */
export function useLoop(canvas: React.RefObject<HTMLCanvasElement | null>, step: (dt: number) => void, draw: (ctx: CanvasRenderingContext2D, t: number) => void) {
  const fns = useRef({ step, draw });
  fns.current = { step, draw };
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    let raf = 0, last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      fns.current.step(dt);
      const k = ctx.canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      fns.current.draw(ctx, t / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [canvas]);
}

export function useMuted(muted: boolean) {
  useEffect(() => setSfxMuted(muted), [muted]);
}

/** Pointer position in logical canvas coordinates. */
export function toLocal(canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}

/** Sparks, floating texts and screen shake. */
export class Fx {
  sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }[] = [];
  popups: { x: number; y: number; text: string; life: number; big: boolean }[] = [];
  shake = 0;
  reduced: () => boolean;
  constructor(reduced: () => boolean) {
    this.reduced = reduced;
  }
  burst(x: number, y: number, color: string, n = 10) {
    if (this.reduced()) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 100 + Math.random() * 240;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.45 + Math.random() * 0.4, color, r: 4 + Math.random() * 3 });
    }
  }
  pop(x: number, y: number, text: string, big = false) {
    this.popups.push({ x, y, text, life: big ? 1.4 : 0.9, big });
  }
  jolt(a = 0.7) {
    if (!this.reduced()) this.shake = Math.max(this.shake, a);
  }
  step(dt: number) {
    for (const p of this.sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 800 * dt;
      p.life -= dt;
    }
    this.sparks = this.sparks.filter((p) => p.life > 0);
    this.popups = this.popups.filter((p) => (p.life -= dt) > 0);
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
  /** Call at the start of draw: applies the shake offset. */
  begin(ctx: CanvasRenderingContext2D) {
    if (!this.shake) return;
    const k = ctx.canvas.width / W, s = this.shake * 10;
    ctx.setTransform(k, 0, 0, k, (Math.random() - 0.5) * s * k, (Math.random() - 0.5) * s * k);
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of this.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      outlined(ctx, p.text, p.x, p.y - (1.4 - p.life) * 36, p.big ? 50 : 34, p.big ? '#FFC93C' : '#fff');
    }
    ctx.globalAlpha = 1;
  }
}

export function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill = '#fff', align: CanvasTextAlign = 'center') {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeStyle = '#29213F';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function emoji(ctx: CanvasRenderingContext2D, e: string, x: number, y: number, size: number) {
  ctx.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000'; // colour emoji take the fill's transparency, so always draw them opaque
  ctx.fillText(e, x, y);
  ctx.textBaseline = 'alphabetic';
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#29213F';
  ctx.stroke();
}

/** Characters of the wanted species (falls back to everyone), with their portraits loaded. */
export function useCast(project: Project, species?: Character['species']) {
  const cast = useMemo(() => {
    const all = [...project.characters].sort((a, b) => a.sortOrder - b.sortOrder);
    const some = species ? all.filter((c) => c.species === species) : all;
    return some.length ? some : all;
  }, [project, species]);
  const imgs = useRef(new Map<string, HTMLImageElement>());
  useEffect(() => {
    for (const c of cast) {
      if (imgs.current.has(c.id)) continue;
      const im = new Image();
      im.src = portraitUrl(project, c);
      imgs.current.set(c.id, im);
    }
  }, [cast, project]);
  return { cast, imgs: imgs.current };
}

export function portrait(ctx: CanvasRenderingContext2D, im: HTMLImageElement | undefined, x: number, y: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  if (im?.complete && im.naturalWidth) {
    ctx.clip();
    const s = Math.max((r * 2) / im.naturalWidth, (r * 2) / im.naturalHeight);
    ctx.drawImage(im, x - (im.naturalWidth * s) / 2, y - (im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
  }
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#29213F';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/** Keeps the best score and plays the right jingle at the end of a round; returns whether it is a new best. */
export function useBest(best: number) {
  const ref = useRef(best);
  useEffect(() => {
    ref.current = Math.max(ref.current, best);
  }, [best]);
  return {
    get value() {
      return Math.max(ref.current, best);
    },
    finish(score: number) {
      const isBest = score > ref.current;
      if (isBest) {
        ref.current = score;
        setTimeout(() => sfx.win(), 250);
      } else setTimeout(() => sfx.timeUp(), 250);
      return isBest && score > 0;
    },
  };
}

export function ArcadeHud({ title, score, best, extra, onExit, onPause, testId }: { title: string; score: number; best: number; extra?: React.ReactNode; onExit: () => void; onPause?: () => void; testId: string }) {
  return (
    <div className="hud">
      <div className="hud-box">
        <b>{title}</b>
      </div>
      <div className="hud-box" aria-live="polite" data-testid={`${testId}-score`}>
        Score {score}
      </div>
      <div className="hud-box" title="Your best score">
        🏆 {best}
      </div>
      {extra}
      <div className="spacer" />
      {onPause && (
        <button className="icon-btn" title="Pause (Esc)" aria-label="Pause" onClick={onPause}>
          ⏸️
        </button>
      )}
      <button className="icon-btn" title="Back to the arcade" aria-label="Back to the arcade" onClick={onExit}>
        🕹️
      </button>
    </div>
  );
}

export function StartCard({ title, how, onStart }: { title: string; how: React.ReactNode; onStart: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onStart]);
  return (
    <div className="dd-card" onPointerDown={(e) => (e.stopPropagation(), onStart())}>
      <h2>{title}</h2>
      <p>{how}</p>
      <p className="dd-go">Tap or press Space to start</p>
    </div>
  );
}

export function GameOver({ title, newBest, score, best, note, onAgain, onExit, testId }: { title: string; newBest: boolean; score: number; best: number; note?: string; onAgain: () => void; onExit: () => void; testId: string }) {
  return (
    <div className="overlay">
      <div className="panel" role="alertdialog" aria-label="Game over">
        {newBest ? <h2 className="dd-best">🏆 NEW BEST!</h2> : <h2>{title}</h2>}
        <p className="dd-final">
          Score <b data-testid={`${testId}-final`}>{score}</b> · Best <b>{best}</b>
        </p>
        {note && <p>{note}</p>}
        <div className="opts">
          <button className="p-btn gold" onClick={onAgain}>
            Play again
          </button>
          <button className="p-btn" onClick={onExit}>
            Back to the arcade
          </button>
        </div>
      </div>
    </div>
  );
}

export function PausePanel({ onResume, onExit }: { onResume: () => void; onExit: () => void }) {
  return (
    <div className="overlay">
      <div className="panel">
        <h2>Paused</h2>
        <div className="opts">
          <button className="p-btn gold" autoFocus onClick={onResume}>
            Resume
          </button>
          <button className="p-btn" onClick={onExit}>
            Back to the arcade
          </button>
        </div>
      </div>
    </div>
  );
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pickOne = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
