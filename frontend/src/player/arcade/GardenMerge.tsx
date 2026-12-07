/**
 * ARC-04 Garden Merge (PLANTWAIS): slide the garden; two equal plants merge into the next stage.
 * seed → sprout → herb → clover → tulip → sunflower → bush → tree → fruit tree → palm → golden tree.
 * Keyboard: arrows or W A S D. Mouse/touch: swipe. The round ends when no move is left.
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeHud, Fx, GameOver, H, W, emoji, outlined, panel, roundRect, sfx, toLocal, useBest, useLoop, useMuted, type ArcadeProps } from './kit.tsx';

export const STAGES = ['', '🌰', '🌱', '🌿', '☘️', '🌷', '🌻', '🌳', '🍎', '🌴', '🌟', '👑'];
const NAMES = ['', 'Seed', 'Sprout', 'Herb', 'Clover', 'Tulip', 'Sunflower', 'Tree', 'Apple tree', 'Palm', 'Golden tree', 'Crown garden'];
const TINT = ['#F1DCC6', '#E8D3B0', '#C9F0B0', '#A8E6A1', '#7FDCA0', '#FFB3C7', '#FFE066', '#7FCB7A', '#FF9C8A', '#6FD3C7', '#FFD54F', '#D9A6FF'];
const N = 4, CELL = 132, GX = (W - N * CELL) / 2 - 150, GY = 108;

export type Grid = number[][];
export type Dir = 'up' | 'down' | 'left' | 'right';

export const emptyGrid = (): Grid => Array.from({ length: N }, () => Array(N).fill(0));

/** Slide one row to the left: returns the new row, points gained and merged indexes. */
export function slideRow(row: number[]) {
  const vals = row.filter(Boolean);
  const out: number[] = [];
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] === vals[i + 1] && vals[i] < STAGES.length - 1) {
      out.push(vals[i] + 1);
      merged.push(out.length - 1);
      gained += 2 ** (vals[i] + 1);
      i++;
    } else out.push(vals[i]);
  }
  while (out.length < row.length) out.push(0);
  return { row: out, gained, merged };
}

export function slide(g: Grid, dir: Dir) {
  const ng = emptyGrid();
  let gained = 0;
  const merged: [number, number][] = [];
  for (let k = 0; k < N; k++) {
    const idx = [...Array(N).keys()];
    const cells: [number, number][] = idx.map((i) => (dir === 'left' ? [k, i] : dir === 'right' ? [k, N - 1 - i] : dir === 'up' ? [i, k] : [N - 1 - i, k]));
    const r = slideRow(cells.map(([a, b]) => g[a][b]));
    gained += r.gained;
    cells.forEach(([a, b], i) => (ng[a][b] = r.row[i]));
    for (const m of r.merged) merged.push(cells[m]);
  }
  const moved = ng.some((row, i) => row.some((v, j) => v !== g[i][j]));
  return { grid: ng, gained, moved, merged };
}

export const canMove = (g: Grid) => (['up', 'down', 'left', 'right'] as Dir[]).some((d) => slide(g, d).moved);

function addSeed(g: Grid) {
  const free: [number, number][] = [];
  g.forEach((row, i) => row.forEach((v, j) => !v && free.push([i, j])));
  if (!free.length) return null;
  const [i, j] = free[Math.floor(Math.random() * free.length)];
  g[i][j] = Math.random() < 0.88 ? 1 : 2;
  return [i, j] as [number, number];
}

export function GardenMerge({ best, muted, reducedMotion, onScore, onExit }: ArcadeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const [top, setTop] = useState(1);
  const bestK = useBest(best);
  const live = useRef({ over, reducedMotion });
  live.current = { over, reducedMotion };
  const fx = useRef(new Fx(() => live.current.reducedMotion)).current;
  const s = useRef(fresh());
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const scoreCb = useRef(onScore);
  scoreCb.current = onScore;
  useMuted(muted);

  const restart = () => {
    s.current = fresh();
    setScore(0);
    setOver(false);
    setNewBest(false);
    setTop(1);
  };

  function move(dir: Dir) {
    const st = s.current;
    if (live.current.over || st.ended) return;
    const r = slide(st.grid, dir);
    if (!r.moved) {
      st.nudge = { dir, t: 0.18 };
      return;
    }
    st.grid = r.grid;
    st.score += r.gained;
    setScore(st.score);
    st.pops = r.merged.map(([i, j]) => ({ i, j, t: 0.25 }));
    const seed = addSeed(st.grid);
    if (seed) st.pops.push({ i: seed[0], j: seed[1], t: 0.25 });
    const hi = Math.max(...st.grid.flat());
    if (hi > st.top) {
      st.top = hi;
      setTop(hi);
      if (hi >= 5) {
        fx.pop(GX + (N * CELL) / 2, GY + (N * CELL) / 2, `New: ${NAMES[hi]}!`, true);
        sfx.rescue();
      }
    }
    for (const [i, j] of r.merged) fx.burst(GX + j * CELL + CELL / 2, GY + i * CELL + CELL / 2, TINT[st.grid[i][j]], 8);
    if (r.merged.length) sfx.pickup();
    else sfx.tick();
    if (!canMove(st.grid)) {
      st.ended = true;
      setNewBest(bestK.finish(st.score));
      setTimeout(() => setOver(true), 500);
      void scoreCb.current(st.score);
    }
  }
  const moveRef = useRef(move);
  moveRef.current = move;

  useEffect(() => {
    const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement) return;
      const d = map[e.key];
      if (d) {
        e.preventDefault();
        moveRef.current(d);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useLoop(
    canvas,
    (dt) => {
      fx.step(dt);
      const st = s.current;
      for (const p of st.pops) p.t -= dt;
      st.pops = st.pops.filter((p) => p.t > 0);
      if (st.nudge && (st.nudge.t -= dt) <= 0) st.nudge = null;
    },
    (ctx) => {
      const st = s.current;
      fx.begin(ctx);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9BE7FF');
      g.addColorStop(0.6, '#D8F7C2');
      g.addColorStop(1, '#A6E08A');
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // field rows
      ctx.strokeStyle = 'rgba(90,160,70,0.25)';
      ctx.lineWidth = 6;
      for (let y = 520; y < H + 40; y += 34) {
        ctx.beginPath();
        ctx.moveTo(-10, y);
        ctx.lineTo(W + 10, y);
        ctx.stroke();
      }
      let ox = 0, oy = 0;
      if (st.nudge && !live.current.reducedMotion) {
        const a = Math.sin(st.nudge.t * 60) * 6;
        if (st.nudge.dir === 'left' || st.nudge.dir === 'right') ox = a;
        else oy = a;
      }
      panel(ctx, GX - 16 + ox, GY - 16 + oy, N * CELL + 32, N * CELL + 32, 26, '#8B5A3C');
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++) {
          const x = GX + j * CELL + ox, y = GY + i * CELL + oy, v = st.grid[i][j];
          const pop = st.pops.find((p) => p.i === i && p.j === j);
          const sc = pop && !live.current.reducedMotion ? 1 + Math.sin((pop.t / 0.25) * Math.PI) * 0.12 : 1;
          const cx = x + CELL / 2, cy = y + CELL / 2, sz = (CELL - 14) * sc;
          roundRect(ctx, cx - sz / 2, cy - sz / 2, sz, sz, 18);
          ctx.fillStyle = v ? TINT[v] : '#6E4630';
          ctx.fill();
          if (v) {
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#29213F';
            ctx.stroke();
            emoji(ctx, STAGES[v], cx, cy - 8, 60 * sc);
            ctx.font = '800 16px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#29213F';
            ctx.fillText(NAMES[v], cx, cy + 46);
          }
        }
      // ladder of stages
      const lx = GX + N * CELL + 80;
      panel(ctx, lx, GY - 16, 330, N * CELL + 32, 22, 'rgba(255,255,255,0.85)');
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillStyle = '#29213F';
      ctx.textAlign = 'left';
      ctx.fillText('Grow your garden', lx + 22, GY + 22);
      for (let v = 1; v < STAGES.length; v++) {
        const y = GY + 50 + (v - 1) * 44;
        ctx.globalAlpha = v <= st.top ? 1 : 0.35;
        emoji(ctx, v <= st.top + 1 ? STAGES[v] : '❔', lx + 42, y + 4, 30);
        ctx.font = '700 19px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#29213F';
        ctx.fillText(v <= st.top + 1 ? NAMES[v] : '???', lx + 72, y + 11);
        ctx.globalAlpha = 1;
      }
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(41,33,63,0.8)';
      ctx.fillText('Arrow keys (or swipe) slide everything. Two of the same grow into the next plant.', W / 2, 700);
      fx.draw(ctx);
      void outlined;
    },
  );

  return (
    <div className="fill">
      <canvas
        ref={canvas}
        width={1920}
        height={1080}
        className="dogdash-canvas"
        aria-label="Garden Merge. Use the arrow keys or swipe to slide the plants. Two of the same merge."
        onPointerDown={(e) => (swipe.current = toLocal(canvas.current!, e))}
        onPointerUp={(e) => {
          if (!swipe.current) return;
          const p = toLocal(canvas.current!, e), dx = p.x - swipe.current.x, dy = p.y - swipe.current.y;
          swipe.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
          move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
        }}
      />
      <ArcadeHud title="Garden Merge" score={score} best={bestK.value} testId="gm" onExit={onExit} extra={<div className="hud-box">Biggest: {STAGES[top]}</div>} />
      {over && <GameOver title="The garden is full!" newBest={newBest} score={score} best={bestK.value} note={`Your biggest plant: ${STAGES[top]} ${NAMES[top]}`} testId="gm" onAgain={restart} onExit={onExit} />}
    </div>
  );
}

function fresh() {
  const grid = emptyGrid();
  addSeed(grid);
  addSeed(grid);
  return { grid, score: 0, top: 1, ended: false, pops: [] as { i: number; j: number; t: number }[], nudge: null as null | { dir: Dir; t: number } };
}
