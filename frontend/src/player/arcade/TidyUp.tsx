/**
 * ARC-06 Tidy Up (House of Chores): things drop one by one; send each to the right place before it lands.
 * Clothes → laundry basket, dishes → sink, toys → toy box. A wrong place or a landed item costs a heart.
 * Keyboard: ← ↓ → (or A S D). Mouse/touch: tap the basket.
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeHud, Fx, GameOver, H, PausePanel, StartCard, W, emoji, outlined, panel, pickOne, portrait, sfx, toLocal, useBest, useCast, useLoop, useMuted, type ArcadeProps } from './kit.tsx';

export const BINS = [
  { name: 'Laundry', icon: '🧺', color: '#4FC3F7', items: ['👕', '👗', '🧦', '🧢', '👖', '🧣'] },
  { name: 'Sink', icon: '🚰', color: '#36C98B', items: ['🍽️', '🥄', '🍴', '☕', '🥣', '🍳'] },
  { name: 'Toy box', icon: '🧸', color: '#FF7A45', items: ['⚽', '🪀', '🎲', '🧩', '🪁', '🎈'] },
] as const;
const BIN_Y = 560, BIN_W = 280, HEARTS = 3, DROP_TOP = 120;
const binX = (b: number) => W / 2 + (b - 1) * 360;

export const fallTime = (score: number) => Math.max(1.05, 3.1 - score * 0.06);

type Thing = { e: string; bin: number; y: number; x: number };
type Fly = { e: string; x0: number; y0: number; x1: number; y1: number; t: number };

export function TidyUp({ project, best, muted, reducedMotion, onScore, onExit }: ArcadeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { cast, imgs } = useCast(project, 'human');
  const helpers = cast.filter((c) => !c.isHero).slice(0, 3);
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [newBest, setNewBest] = useState(false);
  const bestK = useBest(best);
  const live = useRef({ phase, paused, reducedMotion });
  live.current = { phase, paused, reducedMotion };
  const fx = useRef(new Fx(() => live.current.reducedMotion)).current;
  const s = useRef(fresh());
  const scoreCb = useRef(onScore);
  scoreCb.current = onScore;
  useMuted(muted);

  const start = () => {
    s.current = fresh();
    setScore(0);
    setHearts(HEARTS);
    setNewBest(false);
    setPhase('run');
  };

  function loseHeart(why: string) {
    const st = s.current;
    if (st.over) return;
    st.hearts -= 1;
    st.streak = 0;
    setHearts(st.hearts);
    fx.pop(W / 2, 300, why);
    fx.jolt();
    sfx.wrong();
    if (st.hearts <= 0) {
      st.over = true;
      setNewBest(bestK.finish(st.score));
      setPhase('over');
      void scoreCb.current(st.score);
    }
  }

  function send(b: number) {
    const st = s.current;
    if (live.current.phase !== 'run' || live.current.paused || st.over || !st.cur) return;
    const th = st.cur;
    st.fly.push({ e: th.e, x0: th.x, y0: th.y, x1: binX(b), y1: BIN_Y + 20, t: 0 });
    st.cur = next(st);
    if (th.bin === b) {
      st.streak += 1;
      const pts = 1 + Math.floor(st.streak / 8);
      st.score += pts;
      setScore(st.score);
      fx.burst(binX(b), BIN_Y, BINS[b].color, 10);
      if (st.streak % 10 === 0) {
        fx.pop(W / 2, 240, `Spotless ×${st.streak}!`, true);
        sfx.rescue();
      } else sfx.deliver();
    } else loseHeart(`${th.e} doesn't go in the ${BINS[b].name.toLowerCase()}!`);
  }
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && live.current.phase === 'run') return setPaused((x) => !x);
      const m: Record<string, number> = { ArrowLeft: 0, a: 0, A: 0, ArrowDown: 1, s: 1, S: 1, ArrowUp: 1, ArrowRight: 2, d: 2, D: 2 };
      if (m[e.key] != null && live.current.phase === 'run') {
        e.preventDefault();
        sendRef.current(m[e.key]);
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
      for (const f of st.fly) f.t += dt * 4;
      st.fly = st.fly.filter((f) => f.t < 1);
      const L = live.current;
      if (L.paused || L.phase !== 'run' || st.over || !st.cur) return;
      st.time += dt;
      st.cur.y += ((BIN_Y - 60 - DROP_TOP) / fallTime(st.score)) * dt;
      if (st.cur.y >= BIN_Y - 60) {
        fx.burst(st.cur.x, st.cur.y, '#B8B0C8', 8);
        st.cur = next(st);
        loseHeart('Oops, it hit the floor!');
      }
    },
    (ctx, t) => {
      const st = s.current;
      fx.begin(ctx);
      // room
      ctx.fillStyle = '#FFE9D6';
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.fillStyle = '#FFD9BD';
      for (let x = 0; x < W; x += 80) ctx.fillRect(x, 0, 40, 470);
      ctx.fillStyle = '#C98F5E';
      ctx.fillRect(-20, 470, W + 40, 260);
      ctx.strokeStyle = '#A8723F';
      ctx.lineWidth = 3;
      for (let x = 0; x < W; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, 470);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      // chute
      panel(ctx, W / 2 - 70, 60, 140, 60, 14, '#9C6BFF');
      outlined(ctx, 'Next', W / 2 - 160, 100, 24, '#fff');
      if (st.queue[0]) emoji(ctx, st.queue[0].e, W / 2 - 230, 92, 44);
      // bins
      BINS.forEach((b, i) => {
        const x = binX(i);
        panel(ctx, x - BIN_W / 2, BIN_Y - 30, BIN_W, 150, 22, b.color);
        emoji(ctx, b.icon, x, BIN_Y + 20, 64);
        outlined(ctx, b.name, x, BIN_Y + 100, 30, '#fff');
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.fillStyle = 'rgba(41,33,63,0.6)';
        ctx.textAlign = 'center';
        ctx.fillText(['← or A', '↓ or S', '→ or D'][i], x, BIN_Y - 44);
        emoji(ctx, b.items.slice(0, 3).join(''), x, BIN_Y - 80, 26);
      });
      // falling thing
      if (st.cur && live.current.phase === 'run') {
        const wob = live.current.reducedMotion ? 0 : Math.sin(t * 6) * 0.15;
        ctx.save();
        ctx.translate(st.cur.x, st.cur.y);
        ctx.rotate(wob);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#29213F';
        ctx.stroke();
        emoji(ctx, st.cur.e, 0, 2, 66);
        ctx.restore();
      }
      for (const f of st.fly) {
        const k = f.t, x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 80;
        emoji(ctx, f.e, x, y, 60 * (1 - k * 0.5));
      }
      helpers.forEach((c, i) => portrait(ctx, imgs.get(c.id), 80, 170 + i * 110, 42));
      if (st.streak >= 3 && live.current.phase === 'run') outlined(ctx, `Streak ${st.streak}`, W - 115, 180, 30, '#FFC93C');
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
        aria-label="Tidy Up. Send each falling thing to the laundry, the sink or the toy box with the left, down or right arrow, or tap the basket."
        onPointerDown={(e) => {
          const p = toLocal(canvas.current!, e);
          if (p.y < BIN_Y - 120) return;
          const b = BINS.findIndex((_, i) => Math.abs(p.x - binX(i)) < BIN_W / 2 + 20);
          if (b >= 0) send(b);
        }}
      />
      <ArcadeHud title="Tidy Up" score={score} best={bestK.value} testId="tu" onExit={onExit} onPause={() => phase === 'run' && setPaused(true)} extra={<div className="hud-box">{'❤️'.repeat(Math.max(0, hearts))}</div>} />
      {phase === 'ready' && <StartCard title="Tidy Up" how="Things drop from the top. Send each one to the right place before it lands: clothes → Laundry (←), dishes → Sink (↓), toys → Toy box (→). Or tap the basket." onStart={start} />}
      {phase === 'over' && <GameOver title="What a mess!" newBest={newBest} score={score} best={bestK.value} testId="tu" onAgain={start} onExit={onExit} />}
      {paused && <PausePanel onResume={() => setPaused(false)} onExit={onExit} />}
    </div>
  );
}

const randomThing = (): Thing => {
  const bin = Math.floor(Math.random() * BINS.length);
  return { e: pickOne(BINS[bin].items), bin, y: DROP_TOP, x: W / 2 };
};

function next(st: ReturnType<typeof fresh>) {
  const n = st.queue.shift() ?? randomThing();
  st.queue.push(randomThing());
  return { ...n, y: DROP_TOP };
}

function fresh() {
  const st = { cur: null as Thing | null, queue: [randomThing()], fly: [] as Fly[], score: 0, streak: 0, hearts: HEARTS, time: 0, over: false };
  st.cur = next(st);
  return st;
}
