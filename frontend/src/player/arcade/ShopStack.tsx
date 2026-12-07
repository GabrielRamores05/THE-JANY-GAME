/**
 * ARC-07 Shop Stack (Entrepreneur's Dream): a box slides across the top of the tower; drop it on time.
 * Only the overlapping part stays, so the boxes get narrower; a perfect drop keeps the full width.
 * Tap / click / Space to drop. The round ends when a box misses the tower completely.
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeHud, Fx, GameOver, H, StartCard, W, emoji, outlined, panel, sfx, useBest, useLoop, useMuted, type ArcadeProps } from './kit.tsx';

const BOX_H = 56, BASE_W = 340, FLOOR = 650, PERFECT = 8;
const COLORS = ['#FF5C8A', '#FFB020', '#4FC3F7', '#9C6BFF', '#36C98B', '#FF7A45'];
const LABELS = ['📦', '🎁', '🛍️', '🧁', '💡', '⭐', '🧶', '🍪'];

export const slideSpeed = (height: number) => Math.min(760, 260 + height * 18);

/** Overlap of a dropped box with the one below: the kept part (or null when it missed). */
export function dropOnto(below: { x: number; w: number }, box: { x: number; w: number }) {
  const left = Math.max(below.x, box.x), right = Math.min(below.x + below.w, box.x + box.w);
  if (right <= left) return null;
  if (Math.abs(box.x - below.x) <= PERFECT) return { x: below.x, w: below.w, perfect: true, cut: null as null | { x: number; w: number } };
  const cut = box.x < below.x ? { x: box.x, w: below.x - box.x } : { x: right, w: box.x + box.w - right };
  return { x: left, w: right - left, perfect: false, cut };
}

type Box = { x: number; w: number; color: string; label: string };
type Chunk = { x: number; y: number; w: number; vy: number; color: string; rot: number };

export function ShopStack({ best, muted, reducedMotion, onScore, onExit }: ArcadeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const bestK = useBest(best);
  const live = useRef({ phase, reducedMotion });
  live.current = { phase, reducedMotion };
  const fx = useRef(new Fx(() => live.current.reducedMotion)).current;
  const s = useRef(fresh());
  const scoreCb = useRef(onScore);
  scoreCb.current = onScore;
  const overAt = useRef(0);
  useMuted(muted);

  const startedAt = useRef(0);
  const start = () => {
    startedAt.current = performance.now();
    s.current = fresh();
    setScore(0);
    setNewBest(false);
    setPhase('run');
  };

  function drop() {
    const st = s.current;
    if (live.current.phase === 'over') {
      if (performance.now() - overAt.current > 600) start();
      return;
    }
    // the key/tap that started the round must not also drop the first box
    if (live.current.phase !== 'run' || st.over || performance.now() - startedAt.current < 250) return;
    const below = st.tower[st.tower.length - 1];
    const r = dropOnto(below, st.mover);
    const y = topY(st.tower.length);
    if (!r) {
      st.chunks.push({ x: st.mover.x, y, w: st.mover.w, vy: 0, color: st.mover.color, rot: 0 });
      st.over = true;
      fx.jolt();
      sfx.wrong();
      overAt.current = performance.now();
      setNewBest(bestK.finish(st.score));
      setTimeout(() => setPhase('over'), 700);
      void scoreCb.current(st.score);
      return;
    }
    if (r.cut) st.chunks.push({ x: r.cut.x, y, w: r.cut.w, vy: 0, color: st.mover.color, rot: 0 });
    st.tower.push({ x: r.x, w: r.w, color: st.mover.color, label: st.mover.label });
    if (r.perfect) {
      st.perfect += 1;
      const pts = 1 + Math.min(4, st.perfect);
      st.score += pts;
      fx.pop(r.x + r.w / 2, y - 20 + st.cam, st.perfect >= 3 ? `Perfect ×${st.perfect}! +${pts}` : `Perfect! +${pts}`, st.perfect >= 3);
      fx.burst(r.x + r.w / 2, y + st.cam, '#FFC93C', 14);
      // a streak of perfects grows the box back a little
      if (st.perfect >= 3) st.tower[st.tower.length - 1].w = Math.min(BASE_W, r.w + 12);
      sfx.rescue();
    } else {
      st.perfect = 0;
      st.score += 1;
      sfx.deliver();
    }
    setScore(st.score);
    const h = st.tower.length;
    const top = st.tower[h - 1];
    st.mover = { x: h % 2 ? -top.w : W, w: top.w, color: COLORS[h % COLORS.length], label: LABELS[h % LABELS.length] };
    st.dir = h % 2 ? 1 : -1;
  }
  const dropRef = useRef(drop);
  dropRef.current = drop;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLButtonElement) return;
      if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') && live.current.phase !== 'ready') {
        e.preventDefault();
        dropRef.current();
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
      for (const c of st.chunks) {
        c.vy += 1600 * dt;
        c.y += c.vy * dt;
        c.rot += dt * 2;
      }
      st.chunks = st.chunks.filter((c) => c.y < H + 400);
      // camera keeps the top of the tower in view
      const want = Math.max(0, (st.tower.length - 7) * BOX_H);
      st.cam += (want - st.cam) * Math.min(1, dt * 4);
      if (live.current.phase !== 'run' || st.over) return;
      const v = slideSpeed(st.tower.length);
      st.mover.x += st.dir * v * dt;
      if (st.mover.x > W - st.mover.w - 40) (st.mover.x = W - st.mover.w - 40), (st.dir = -1);
      if (st.mover.x < 40) (st.mover.x = 40), (st.dir = 1);
    },
    (ctx) => {
      const st = s.current;
      fx.begin(ctx);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      const hgt = Math.min(1, st.tower.length / 40);
      sky.addColorStop(0, hgt > 0.5 ? '#3B2E7E' : '#7FD3FF');
      sky.addColorStop(1, '#FFE3C4');
      ctx.fillStyle = sky;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // street
      ctx.fillStyle = '#7A8BA8';
      ctx.fillRect(-20, FLOOR + st.cam, W + 40, 400);
      ctx.fillStyle = '#FFE066';
      for (let x = 0; x < W; x += 120) ctx.fillRect(x, FLOOR + 40 + st.cam, 60, 8);
      // height marks every 10 boxes
      for (let m = 10; m <= st.tower.length + 10; m += 10) {
        const y = topY(m) + st.cam;
        if (y < -40 || y > H) continue;
        ctx.setLineDash([10, 10]);
        ctx.strokeStyle = 'rgba(41,33,63,0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
        ctx.setLineDash([]);
        outlined(ctx, `${m}`, 40, y - 8, 22, '#fff', 'left');
      }
      st.tower.forEach((b, i) => boxAt(ctx, b, topY(i) + st.cam, i === 0));
      if (live.current.phase === 'run' && !st.over) boxAt(ctx, st.mover, topY(st.tower.length) + st.cam, false);
      for (const c of st.chunks) {
        ctx.save();
        ctx.translate(c.x + c.w / 2, c.y + BOX_H / 2 + st.cam);
        ctx.rotate(c.rot * (c.x < W / 2 ? -1 : 1));
        panel(ctx, -c.w / 2, -BOX_H / 2, c.w, BOX_H, 8, c.color);
        ctx.restore();
      }
      outlined(ctx, `${st.tower.length - 1} boxes high`, W - 40, 130, 30, '#fff', 'right');
      fx.draw(ctx);
    },
  );

  return (
    <div className="fill">
      <canvas
        ref={canvas}
        width={1920}
        height={1080}
        className="dogdash-canvas"
        aria-label="Shop Stack. Tap or press Space to drop the sliding box on the tower."
        onPointerDown={(e) => {
          e.preventDefault();
          dropRef.current();
        }}
      />
      <ArcadeHud title="Shop Stack" score={score} best={bestK.value} testId="ss" onExit={onExit} />
      {phase === 'ready' && <StartCard title="Shop Stack" how="A box slides along the top. Tap (or press Space) to drop it on the tower. Only the part that lands stays — drop it exactly on top for a Perfect!" onStart={start} />}
      {phase === 'over' && <GameOver title="The tower is done!" newBest={newBest} score={score} best={bestK.value} note={`${s.current.tower.length - 1} boxes high.`} testId="ss" onAgain={start} onExit={onExit} />}
    </div>
  );
}

const topY = (i: number) => FLOOR - (i + 1) * BOX_H;

function boxAt(ctx: CanvasRenderingContext2D, b: Box, y: number, base: boolean) {
  if (y > H + 10 || y < -BOX_H) return;
  panel(ctx, b.x, y, b.w, BOX_H, 8, base ? '#8B5A3C' : b.color);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(b.x + 6, y + 6, b.w - 12, 8);
  if (b.w > 60) emoji(ctx, base ? '🏪' : b.label, b.x + b.w / 2, y + BOX_H / 2 + 2, 30);
}

function fresh() {
  const base: Box = { x: (W - BASE_W) / 2, w: BASE_W, color: '#8B5A3C', label: '🏪' };
  return { tower: [base], mover: { x: -BASE_W, w: BASE_W, color: COLORS[1], label: LABELS[1] } as Box, dir: 1, chunks: [] as Chunk[], score: 0, perfect: 0, cam: 0, over: false };
}
