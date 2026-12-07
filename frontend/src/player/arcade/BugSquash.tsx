/**
 * ARC-05 Bug Squash (Digital City): bugs pop up on nine screens; squash them before they escape,
 * but leave the green "working code" alone. An escaped bug or a squashed good file costs a heart.
 * Mouse/touch: tap a screen. Keyboard: Q W E / A S D / Z X C (or the number pad 7-9 / 4-6 / 1-3).
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeHud, Fx, GameOver, H, PausePanel, StartCard, W, emoji, outlined, panel, portrait, rand, roundRect, sfx, toLocal, useBest, useCast, useLoop, useMuted, type ArcadeProps } from './kit.tsx';

const N = 3, SW = 250, SH = 165, GAPX = 40, GAPY = 30, GX = 260, GY = 120, HEARTS = 3;
const KEYS = ['qwe', 'asd', 'zxc'];
const PAD = ['789', '456', '123'];
const BUGS = ['🐛', '🪲', '🐞', '🦗', '👾'];

export const showFor = (score: number) => Math.max(0.62, 1.5 - score * 0.018);
export const spawnGap = (score: number) => Math.max(0.28, 0.85 - score * 0.012);

type Pop = { cell: number; bug: boolean; e: string; t: number; life: number };

export function BugSquash({ project, best, muted, reducedMotion, onScore, onExit }: ArcadeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { cast, imgs } = useCast(project, 'human');
  const hero = cast.find((c) => c.isHero) ?? cast[0];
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
  const cellXY = (c: number) => ({ x: GX + (c % N) * (SW + GAPX), y: GY + Math.floor(c / N) * (SH + GAPY) });

  function loseHeart(why: string, c: number) {
    const st = s.current;
    if (st.over) return;
    st.hearts -= 1;
    st.combo = 0;
    setHearts(st.hearts);
    const { x, y } = cellXY(c);
    fx.pop(x + SW / 2, y + 20, why);
    fx.jolt();
    sfx.wrong();
    if (st.hearts <= 0) {
      st.over = true;
      setNewBest(bestK.finish(st.score));
      setPhase('over');
      void scoreCb.current(st.score);
    }
  }

  function hit(c: number) {
    const st = s.current;
    if (live.current.phase !== 'run' || live.current.paused || st.over) return;
    const p = st.pops.find((q) => q.cell === c);
    const { x, y } = cellXY(c);
    if (!p) {
      st.flash = { cell: c, t: 0.15 };
      return;
    }
    st.pops.splice(st.pops.indexOf(p), 1);
    if (p.bug) {
      st.combo += 1;
      const pts = 1 + Math.floor(st.combo / 6);
      st.score += pts;
      setScore(st.score);
      fx.burst(x + SW / 2, y + SH / 2, '#36C98B', 10);
      fx.pop(x + SW / 2, y + 30, pts > 1 ? `Squashed! +${pts}` : 'Squashed!');
      if (st.combo % 10 === 0) {
        fx.pop(W / 2 - 140, 90, `Bug-free streak ×${st.combo}!`, true);
        sfx.rescue();
      } else sfx.pickup();
    } else loseHeart('That was working code!', c);
  }
  const hitRef = useRef(hit);
  hitRef.current = hit;

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && live.current.phase === 'run') return setPaused((x) => !x);
      const ch = e.key.toLowerCase();
      for (let r = 0; r < N; r++) {
        const i = KEYS[r].indexOf(ch), j = PAD[r].indexOf(ch);
        if (i >= 0 || j >= 0) {
          hitRef.current(r * N + (i >= 0 ? i : j));
          e.preventDefault();
        }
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
      if (st.flash && (st.flash.t -= dt) <= 0) st.flash = null;
      const L = live.current;
      if (L.paused || L.phase !== 'run' || st.over) return;
      st.time += dt;
      st.spawn -= dt;
      if (st.spawn <= 0) {
        st.spawn = spawnGap(st.score);
        const free = [...Array(N * N).keys()].filter((c) => !st.pops.some((p) => p.cell === c));
        if (free.length) {
          const bug = Math.random() > 0.22;
          const life = showFor(st.score) * (bug ? 1 : 1.3);
          st.pops.push({ cell: free[Math.floor(Math.random() * free.length)], bug, e: bug ? BUGS[Math.floor(Math.random() * BUGS.length)] : '✅', t: life, life });
        }
      }
      for (const p of [...st.pops]) {
        p.t -= dt;
        if (p.t <= 0) {
          st.pops.splice(st.pops.indexOf(p), 1);
          if (p.bug) loseHeart('A bug got away!', p.cell);
          if (st.over) return;
        }
      }
    },
    (ctx, t) => {
      const st = s.current;
      fx.begin(ctx);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1B1F4B');
      g.addColorStop(1, '#3B2E7E');
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // city skyline
      ctx.fillStyle = '#2A2F66';
      for (let i = 0; i < 18; i++) {
        const bw = 60 + ((i * 37) % 50), bh = 120 + ((i * 73) % 200);
        ctx.fillRect(i * 75 - 10, H - bh, bw, bh);
      }
      ctx.fillStyle = 'rgba(255,224,102,0.5)';
      for (let i = 0; i < 70; i++) ctx.fillRect((i * 97) % W, H - 40 - ((i * 53) % 260), 6, 8);
      for (let c = 0; c < N * N; c++) {
        const { x, y } = cellXY(c);
        panel(ctx, x - 8, y - 8, SW + 16, SH + 16, 16, '#C9CEE0');
        roundRect(ctx, x + 6, y + 6, SW - 12, SH - 12, 10);
        ctx.fillStyle = st.flash?.cell === c ? '#4A2340' : '#0E2236';
        ctx.fill();
        // code lines
        ctx.globalAlpha = 0.35;
        for (let l = 0; l < 6; l++) {
          ctx.fillStyle = ['#4FC3F7', '#9C6BFF', '#36C98B'][(l + c) % 3];
          ctx.fillRect(x + 20 + (l % 3) * 12, y + 22 + l * 20, 60 + ((l * 31 + c * 17) % 120), 7);
        }
        ctx.globalAlpha = 1;
        const p = st.pops.find((q) => q.cell === c);
        if (p) {
          const rise = Math.min(1, (p.life - p.t) * 8, p.t * 8);
          const bob = live.current.reducedMotion ? 0 : Math.sin(t * 12 + c) * 4;
          if (!p.bug) {
            ctx.fillStyle = 'rgba(54,201,139,0.3)';
            roundRect(ctx, x + 6, y + 6, SW - 12, SH - 12, 10);
            ctx.fill();
          }
          emoji(ctx, p.e, x + SW / 2, y + SH / 2 + 40 * (1 - rise) + bob, 84 * rise);
          // timer bar
          ctx.fillStyle = p.bug ? '#FF5C8A' : '#36C98B';
          ctx.fillRect(x + 12, y + SH - 18, (SW - 24) * (p.t / p.life), 6);
        }
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillText(KEYS[Math.floor(c / N)][c % N].toUpperCase(), x + SW - 30, y + 28);
      }
      // the developer
      portrait(ctx, hero ? imgs.get(hero.id) : undefined, 140, 600, 60);
      if (st.combo >= 3 && live.current.phase === 'run') outlined(ctx, `Streak ${st.combo}`, 1140, 420, 30, '#FFC93C');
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
        aria-label="Bug Squash. Tap a screen to squash its bug, or press the letter shown on it. Do not squash the green working code."
        onPointerDown={(e) => {
          const p = toLocal(canvas.current!, e);
          for (let c = 0; c < N * N; c++) {
            const { x, y } = cellXY(c);
            if (p.x >= x - 8 && p.x <= x + SW + 8 && p.y >= y - 8 && p.y <= y + SH + 8) hit(c);
          }
        }}
      />
      <ArcadeHud title="Bug Squash" score={score} best={bestK.value} testId="bs" onExit={onExit} onPause={() => phase === 'run' && setPaused(true)} extra={<div className="hud-box">{'💚'.repeat(Math.max(0, hearts))}</div>} />
      {phase === 'ready' && (
        <StartCard
          title="Bug Squash"
          how="Bugs pop up on the screens: tap them (or press the letter on the screen) before they escape. Leave the green ✅ working code alone!"
          onStart={start}
        />
      )}
      {phase === 'over' && <GameOver title="System crash!" newBest={newBest} score={score} best={bestK.value} testId="bs" onAgain={start} onExit={onExit} />}
      {paused && <PausePanel onResume={() => setPaused(false)} onExit={onExit} />}
    </div>
  );
}

function fresh() {
  return { pops: [] as Pop[], spawn: 0.5, score: 0, combo: 0, hearts: HEARTS, time: 0, over: false, flash: null as null | { cell: number; t: number } };
}

void rand;
