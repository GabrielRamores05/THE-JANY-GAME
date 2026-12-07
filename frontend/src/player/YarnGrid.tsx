/**
 * ARC-02 Yarn Grid — an endless block-placement puzzle (Yarn Village).
 * Drag yarn shapes onto an 8×8 loom; fill a whole row or column to weave it away.
 * Back-to-back clears build a combo; the round ends when no remaining shape fits.
 * Mouse/touch drag, or keyboard: 1-3 pick a shape, arrows move it, Enter/Space places it.
 * Generic engine code: cats in the celebrations come from the project's characters.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx, setSfxMuted } from '../../../engine/src/sfx.ts';
import type { Character, Project } from '../../../shared/schema.ts';
import { portraitUrl } from '../lib/art.ts';

const W = 1280, H = 720, N = 8, CELL = 64, GX = 150, GY = 110, TRAY_X = 990, TRAY_SCALE = 0.55;
const SLOT_Y = [190, 380, 570];
const COLORS = ['#FF5C8A', '#FFB020', '#4FC3F7', '#9C6BFF', '#36C98B', '#FF7A45'];

type Cell = [number, number]; // [row, col]
export type Shape = Cell[];
type Piece = { shape: Shape; color: string } | null;
type Board = (string | null)[][];

/** Shapes as [row, col] cells. */
export const SHAPES: Shape[] = [
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 1], [1, 1], [2, 1], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
];

export const emptyBoard = (): Board => Array.from({ length: N }, () => Array<string | null>(N).fill(null));
const dims = (s: Shape) => ({ h: Math.max(...s.map((c) => c[0])) + 1, w: Math.max(...s.map((c) => c[1])) + 1 });

export function fits(b: Board, s: Shape, r: number, c: number) {
  return s.every(([dr, dc]) => r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N && !b[r + dr][c + dc]);
}
export function fitsAnywhere(b: Board, s: Shape) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(b, s, r, c)) return true;
  return false;
}
/** Place a shape; returns the new board and the full rows/columns that were cleared. */
export function place(b: Board, s: Shape, r: number, c: number, color: string) {
  const nb = b.map((row) => [...row]);
  for (const [dr, dc] of s) nb[r + dr][c + dc] = color;
  const rows = [...Array(N).keys()].filter((i) => nb[i].every(Boolean));
  const cols = [...Array(N).keys()].filter((j) => nb.every((row) => row[j]));
  const cleared: Cell[] = [];
  for (const i of rows) for (let j = 0; j < N; j++) cleared.push([i, j]);
  for (const j of cols) for (let i = 0; i < N; i++) if (!rows.includes(i)) cleared.push([i, j]);
  for (const [i, j] of cleared) nb[i][j] = null;
  return { board: nb, lines: rows.length + cols.length, cleared };
}
/** Points: 1 per cell placed + 10 per line, ×lines for multi-clears, ×combo for back-to-back clears. */
export const pointsFor = (cells: number, lines: number, combo: number) => cells + (lines ? 10 * lines * lines * Math.max(1, combo) : 0);

const randomPiece = (): Piece => ({ shape: SHAPES[Math.floor(Math.random() * SHAPES.length)], color: COLORS[Math.floor(Math.random() * COLORS.length)] });
const newTray = (): Piece[] => [randomPiece(), randomPiece(), randomPiece()];

type Props = {
  project: Project;
  best: number;
  muted: boolean;
  reducedMotion: boolean;
  onScore: (score: number) => Promise<void> | void;
  onExit: () => void;
};

export function YarnGrid({ project, best, muted, reducedMotion, onScore, onExit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cats = useMemo(() => catRoster(project), [project]);
  const imgs = useRef<Map<string, HTMLImageElement>>(new Map());
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const bestRef = useRef(best);
  const scoreCb = useRef(onScore);
  scoreCb.current = onScore;
  const s = useRef(freshState());
  const live = useRef({ over, reducedMotion });
  live.current = { over, reducedMotion };

  useEffect(() => setSfxMuted(muted), [muted]);
  useEffect(() => {
    bestRef.current = Math.max(bestRef.current, best);
  }, [best]);
  useEffect(() => {
    for (const c of cats) {
      if (imgs.current.has(c.id)) continue;
      const im = new Image();
      im.src = portraitUrl(project, c);
      imgs.current.set(c.id, im);
    }
  }, [cats, project]);

  const restart = () => {
    s.current = freshState();
    setScore(0);
    setOver(false);
    setNewBest(false);
  };

  /** Try to place the selected/dragged piece at (r, c). */
  function tryPlace(idx: number, r: number, c: number) {
    const st = s.current;
    const p = st.tray[idx];
    if (!p || !fits(st.board, p.shape, r, c)) {
      sfx.wrong();
      return false;
    }
    const res = place(st.board, p.shape, r, c, p.color);
    st.board = res.board;
    st.tray[idx] = null;
    st.combo = res.lines ? st.combo + 1 : 0;
    const pts = pointsFor(p.shape.length, res.lines, st.combo);
    st.score += pts;
    setScore(st.score);
    st.selected = null;
    for (const [i, j] of res.cleared) burst(st, GX + j * CELL + CELL / 2, GY + i * CELL + CELL / 2, p.color, live.current.reducedMotion ? 2 : 5);
    if (res.lines) {
      const big = res.lines >= 2 || st.combo >= 2;
      st.popups.push({ x: GX + (N * CELL) / 2, y: GY + (N * CELL) / 2, text: `+${pts}`, life: 1.1, big: false });
      if (st.combo >= 2) st.popups.push({ x: GX + (N * CELL) / 2, y: GY + (N * CELL) / 2 - 60, text: `Combo ×${st.combo}!`, life: 1.3, big: true });
      if (big && cats.length) st.cat = { who: cats[Math.floor(Math.random() * cats.length)], life: 2, text: res.lines >= 3 ? 'Purr-fect weave!' : res.lines >= 2 ? 'Double weave!' : 'Keep it going!' };
      if (big) sfx.rescue();
      else sfx.deliver();
      if (!live.current.reducedMotion && res.lines >= 2) st.shake = 0.6;
    } else sfx.tick();
    if (st.tray.every((x) => !x)) st.tray = newTray();
    const left = st.tray.filter((x): x is NonNullable<Piece> => !!x);
    if (!left.some((x) => fitsAnywhere(st.board, x.shape))) {
      const isBest = st.score > bestRef.current;
      if (isBest) {
        bestRef.current = st.score;
        setTimeout(() => sfx.win(), 300);
      } else setTimeout(() => sfx.timeUp(), 300);
      setNewBest(isBest && st.score > 0);
      setTimeout(() => setOver(true), 450);
      void scoreCb.current(st.score);
    }
    return true;
  }

  // keyboard
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (live.current.over || e.target instanceof HTMLButtonElement) return;
      const st = s.current;
      if (['1', '2', '3'].includes(e.key)) {
        const i = Number(e.key) - 1;
        if (st.tray[i]) {
          st.selected = i;
          clampCursor(st);
        }
        e.preventDefault();
        return;
      }
      if (st.selected == null) {
        if (e.key.startsWith('Arrow') || e.key === 'Enter' || e.key === ' ') {
          const first = st.tray.findIndex(Boolean);
          if (first >= 0) st.selected = first;
          clampCursor(st);
          e.preventDefault();
        }
        return;
      }
      const mv: Record<string, Cell> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (mv[e.key]) {
        st.cursor = [st.cursor[0] + mv[e.key][0], st.cursor[1] + mv[e.key][1]];
        clampCursor(st);
        e.preventDefault();
      } else if (e.key === 'Enter' || e.key === ' ') {
        tryPlace(st.selected, st.cursor[0], st.cursor[1]);
        e.preventDefault();
      } else if (e.key === 'Escape') st.selected = null;
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pointer drag
  const toLocal = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const dragOrigin = (st: State) => {
    const d = st.drag!;
    const p = st.tray[d.idx]!;
    const { w, h } = dims(p.shape);
    const x = d.x - (w * CELL) / 2, y = d.y - (h * CELL) / 2 - (d.touch ? CELL * 1.3 : 0);
    return { x, y, r: Math.round((y - GY) / CELL), c: Math.round((x - GX) / CELL) };
  };
  const down = (e: React.PointerEvent) => {
    if (live.current.over) return;
    const { x, y } = toLocal(e);
    const st = s.current;
    const idx = SLOT_Y.findIndex((sy, i) => st.tray[i] && Math.abs(x - TRAY_X) < 150 && Math.abs(y - sy) < 92);
    if (idx < 0) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    st.drag = { idx, x, y, touch: e.pointerType === 'touch' };
    st.selected = null;
    sfx.talk();
  };
  const move = (e: React.PointerEvent) => {
    const st = s.current;
    if (!st.drag) return;
    const { x, y } = toLocal(e);
    st.drag.x = x;
    st.drag.y = y;
  };
  const up = () => {
    const st = s.current;
    if (!st.drag) return;
    const o = dragOrigin(st);
    const idx = st.drag.idx;
    st.drag = null;
    const p = st.tray[idx];
    if (p && fits(st.board, p.shape, o.r, o.c)) tryPlace(idx, o.r, o.c);
  };

  // render loop
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    let raf = 0, last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const st = s.current;
      for (const p of st.sparks) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 700 * dt;
        p.life -= dt;
      }
      st.sparks = st.sparks.filter((p) => p.life > 0);
      st.popups = st.popups.filter((p) => (p.life -= dt) > 0);
      if (st.cat && (st.cat.life -= dt) <= 0) st.cat = null;
      st.shake = Math.max(0, st.shake - dt * 2.5);
      draw(ctx, t / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(ctx: CanvasRenderingContext2D, t: number) {
    const st = s.current;
    const k = ctx.canvas.width / W;
    const sh = st.shake * 8;
    ctx.setTransform(k, 0, 0, k, sh ? (Math.random() - 0.5) * sh * k : 0, sh ? (Math.random() - 0.5) * sh * k : 0);
    // backdrop: warm knitted cottage wall
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#FFE1EC');
    bg.addColorStop(1, '#FFD3A8');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    for (let x = -40; x < W + 40; x += 36) {
      ctx.beginPath();
      for (let y = -10; y < H + 20; y += 24) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + 9, y + 12);
        ctx.lineTo(x + 18, y);
      }
      ctx.stroke();
    }
    // loom frame
    roundRect(ctx, GX - 18, GY - 18, N * CELL + 36, N * CELL + 36, 22);
    ctx.fillStyle = '#B9774A';
    ctx.fill();
    ctx.strokeStyle = '#29213F';
    ctx.lineWidth = 5;
    ctx.stroke();
    roundRect(ctx, GX - 4, GY - 4, N * CELL + 8, N * CELL + 8, 10);
    ctx.fillStyle = '#FFF6EA';
    ctx.fill();

    // ghost (drag or keyboard) + lines it would clear
    let ghost: { p: NonNullable<Piece>; r: number; c: number; ok: boolean } | null = null;
    if (st.drag && st.tray[st.drag.idx]) {
      const o = dragOrigin(st);
      const p = st.tray[st.drag.idx]!;
      ghost = { p, r: o.r, c: o.c, ok: fits(st.board, p.shape, o.r, o.c) };
    } else if (st.selected != null && st.tray[st.selected]) {
      const p = st.tray[st.selected]!;
      ghost = { p, r: st.cursor[0], c: st.cursor[1], ok: fits(st.board, p.shape, st.cursor[0], st.cursor[1]) };
    }
    const hot = new Set<string>();
    if (ghost?.ok) for (const [i, j] of place(st.board, ghost.p.shape, ghost.r, ghost.c, ghost.p.color).cleared) hot.add(`${i},${j}`);

    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x = GX + j * CELL, y = GY + i * CELL;
        const col = st.board[i][j];
        if (col) yarn(ctx, x, y, CELL, col, 1, hot.has(`${i},${j}`) ? 0.5 + 0.5 * Math.sin(t * 10) : 0);
        else {
          roundRect(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 10);
          ctx.fillStyle = (i + j) % 2 ? '#F6E5D3' : '#F1DCC6';
          ctx.fill();
        }
      }
    if (ghost && !st.drag) {
      for (const [dr, dc] of ghost.p.shape) {
        const r = ghost.r + dr, c = ghost.c + dc;
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        if (ghost.ok) yarn(ctx, GX + c * CELL, GY + r * CELL, CELL, ghost.p.color, 0.55, 0);
        else {
          roundRect(ctx, GX + c * CELL + 4, GY + r * CELL + 4, CELL - 8, CELL - 8, 10);
          ctx.fillStyle = 'rgba(179,38,30,0.35)';
          ctx.fill();
        }
      }
    } else if (ghost?.ok) for (const [dr, dc] of ghost.p.shape) yarn(ctx, GX + (ghost.c + dc) * CELL, GY + (ghost.r + dr) * CELL, CELL, ghost.p.color, 0.4, 0);

    // tray
    roundRect(ctx, TRAY_X - 170, 90, 340, 580, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    ctx.strokeStyle = '#29213F';
    ctx.lineWidth = 4;
    ctx.stroke();
    st.tray.forEach((p, i) => {
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(41,33,63,0.45)';
      ctx.fillText(String(i + 1), TRAY_X - 150, SLOT_Y[i] - 62);
      if (!p || st.drag?.idx === i) return;
      const fitsNow = fitsAnywhere(st.board, p.shape);
      const sc = st.selected === i ? TRAY_SCALE * 1.15 : TRAY_SCALE;
      const { w, h } = dims(p.shape);
      const cs = CELL * sc;
      if (st.selected === i) {
        roundRect(ctx, TRAY_X - 150, SLOT_Y[i] - 85, 300, 170, 20);
        ctx.strokeStyle = '#FF5C8A';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      for (const [dr, dc] of p.shape) yarn(ctx, TRAY_X - (w * cs) / 2 + dc * cs, SLOT_Y[i] - (h * cs) / 2 + dr * cs, cs, fitsNow ? p.color : '#B8B0C8', 1, 0);
    });
    // dragged piece on top
    if (st.drag && st.tray[st.drag.idx]) {
      const o = dragOrigin(st);
      const p = st.tray[st.drag.idx]!;
      for (const [dr, dc] of p.shape) yarn(ctx, o.x + dc * CELL, o.y + dr * CELL, CELL, p.color, 0.95, 0);
    }

    ctx.font = '700 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(41,33,63,0.75)';
    ctx.fillText('Drag a shape onto the loom  ·  or press 1/2/3, move with arrows, Enter to place', GX + (N * CELL) / 2, 703);
    for (const p of st.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of st.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.font = `900 ${p.big ? 52 : 40}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#29213F';
      const y = p.y - (1.3 - p.life) * 40;
      ctx.strokeText(p.text, p.x, y);
      ctx.fillStyle = p.big ? '#FFC93C' : '#fff';
      ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
    // a cat pops up to cheer big weaves
    if (st.cat) {
      const a = Math.min(1, st.cat.life * 2, (2 - st.cat.life) * 5);
      ctx.globalAlpha = a;
      const cx = GX + N * CELL + 10, cy = 640;
      const im = imgs.current.get(st.cat.who.id);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.clip();
      if (im?.complete && im.naturalWidth) {
        const sc = Math.max(96 / im.naturalWidth, 96 / im.naturalHeight);
        ctx.drawImage(im, cx - (im.naturalWidth * sc) / 2, cy - (im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
      }
      ctx.restore();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#29213F';
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.lineWidth = 6;
      ctx.strokeText(`${st.cat.who.name}: ${st.cat.text}`, cx + 58, cy + 9);
      ctx.fillStyle = '#fff';
      ctx.fillText(`${st.cat.who.name}: ${st.cat.text}`, cx + 58, cy + 9);
      ctx.globalAlpha = 1;
    }
  }

  return (
    <div className="fill yarngrid">
      <canvas
        ref={canvas}
        width={1920}
        height={1080}
        className="dogdash-canvas"
        aria-label="Yarn Grid. Drag a yarn shape onto the loom, or press 1, 2 or 3, move with the arrow keys and press Enter."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (s.current.drag = null)}
      />
      <div className="hud">
        <div className="hud-box">
          <b>Yarn Grid</b>
        </div>
        <div className="hud-box" aria-live="polite" data-testid="yg-score">
          Score {score}
        </div>
        <div className="hud-box" title="Your best score">🏆 {Math.max(bestRef.current, best)}</div>
        <div className="spacer" />
        <button className="icon-btn" title="Back to the arcade" aria-label="Back to the arcade" onClick={onExit}>
          🕹️
        </button>
      </div>
      {over && (
        <div className="overlay">
          <div className="panel" role="alertdialog" aria-label="Game over">
            {newBest ? <h2 className="dd-best">🏆 NEW BEST!</h2> : <h2>The loom is full!</h2>}
            <p className="dd-final">
              Score <b data-testid="yg-final">{score}</b> · Best <b>{Math.max(bestRef.current, best)}</b>
            </p>
            <div className="opts">
              <button className="p-btn gold" onClick={restart}>
                Play again
              </button>
              <button className="p-btn" onClick={onExit}>
                Back to the arcade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type State = ReturnType<typeof freshState>;
function freshState() {
  return {
    board: emptyBoard(),
    tray: newTray(),
    score: 0,
    combo: 0,
    selected: null as number | null,
    cursor: [3, 3] as Cell,
    drag: null as null | { idx: number; x: number; y: number; touch: boolean },
    sparks: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
    popups: [] as { x: number; y: number; text: string; life: number; big: boolean }[],
    cat: null as null | { who: Character; life: number; text: string },
    shake: 0,
  };
}

function clampCursor(st: State) {
  const p = st.selected != null ? st.tray[st.selected] : null;
  if (!p) return;
  const { w, h } = dims(p.shape);
  st.cursor = [Math.max(0, Math.min(N - h, st.cursor[0])), Math.max(0, Math.min(N - w, st.cursor[1]))];
}

function catRoster(project: Project): Character[] {
  const all = [...project.characters].sort((a, b) => a.sortOrder - b.sortOrder);
  const c = all.filter((x) => x.species === 'cat');
  return c.length ? c : all;
}

function burst(st: State, x: number, y: number, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 200;
    st.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100, life: 0.4 + Math.random() * 0.4, color });
  }
}

/** One yarn-ball cell: rounded tile, ball with wound strands and a highlight. */
function yarn(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha: number, glow: number) {
  ctx.globalAlpha = alpha;
  roundRect(ctx, x + 2, y + 2, s - 4, s - 4, s * 0.18);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.strokeStyle = '#29213F';
  ctx.stroke();
  const cx = x + s / 2, cy = y + s / 2, r = s * 0.32;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(41,33,63,0.35)';
  ctx.lineWidth = Math.max(1.5, s * 0.035);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + i * r * 0.35, cy, r * 0.35, r * 0.95, 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.28, y + s * 0.24, s * 0.1, s * 0.06, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (glow) {
    roundRect(ctx, x + 2, y + 2, s - 4, s - 4, s * 0.18);
    ctx.fillStyle = `rgba(255,255,255,${0.45 * glow})`;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
