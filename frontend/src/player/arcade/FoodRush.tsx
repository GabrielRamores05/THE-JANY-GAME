/**
 * ARC-03 Food Rush (Food Festival): slide the tray to catch falling dishes, dodge the germs.
 * Catching builds a combo; a dropped dish or a caught germ costs a heart; three hearts per round.
 * Mouse/touch: the tray follows the pointer. Keyboard: ← → (or A / D).
 */
import { useEffect, useRef, useState } from 'react';
import { ArcadeHud, Fx, GameOver, H, PausePanel, StartCard, W, emoji, outlined, panel, pickOne, portrait, rand, sfx, toLocal, useBest, useCast, useLoop, useMuted, type ArcadeProps } from './kit.tsx';

const GOOD = ['🍕', '🍔', '🍩', '🍰', '🍜', '🍣', '🍦', '🧁', '🍓', '🌮', '🍪', '🥟'];
const BAD = '🦠';
const TRAY_Y = 560, TRAY_W = 190, HEARTS = 3;

export const fallSpeed = (score: number) => Math.min(640, 230 + score * 4);
export const spawnEvery = (score: number) => Math.max(0.36, 0.95 - score * 0.011);
export const germChance = (score: number) => Math.min(0.3, 0.14 + score * 0.002);

type Item = { x: number; y: number; e: string; good: boolean; spin: number; rot: number };

export function FoodRush({ project, best, muted, reducedMotion, onScore, onExit }: ArcadeProps) {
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
  const keys = useRef({ l: false, r: false });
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

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.current.l = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.current.r = true;
      if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && live.current.phase === 'run') setPaused((p) => !p);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.current.l = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.current.r = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const loseHeart = (why: string, x: number) => {
    const st = s.current;
    if (st.over) return;
    st.hearts -= 1;
    st.combo = 0;
    setHearts(st.hearts);
    fx.pop(x, TRAY_Y - 80, why);
    fx.jolt();
    sfx.wrong();
    if (st.hearts <= 0) {
      st.over = true;
      setNewBest(bestK.finish(st.score));
      setPhase('over');
      void scoreCb.current(st.score);
    }
  };

  useLoop(
    canvas,
    (dt) => {
      fx.step(dt);
      const st = s.current;
      const L = live.current;
      if (L.paused || L.phase !== 'run' || st.over) return;
      st.time += dt;
      const kv = (keys.current.r ? 1 : 0) - (keys.current.l ? 1 : 0);
      if (kv) st.target = st.x + kv * 900 * dt;
      st.x += (Math.max(TRAY_W / 2, Math.min(W - TRAY_W / 2, st.target)) - st.x) * Math.min(1, dt * 18);
      st.spawn -= dt;
      if (st.spawn <= 0) {
        st.spawn = spawnEvery(st.score);
        const good = Math.random() > germChance(st.score);
        st.items.push({ x: rand(70, W - 70), y: -40, e: good ? pickOne(GOOD) : BAD, good, spin: rand(-2, 2), rot: 0 });
      }
      const v = fallSpeed(st.score);
      for (const it of st.items) {
        it.y += v * dt;
        it.rot += it.spin * dt;
      }
      for (const it of [...st.items]) {
        if (it.y > TRAY_Y - 40 && it.y < TRAY_Y + 10 && Math.abs(it.x - st.x) < TRAY_W / 2 + 10) {
          st.items.splice(st.items.indexOf(it), 1);
          if (it.good) {
            st.combo += 1;
            const pts = 1 + Math.floor(st.combo / 5);
            st.score += pts;
            setScore(st.score);
            fx.burst(it.x, TRAY_Y - 30, '#FFC93C', 8);
            fx.pop(it.x, TRAY_Y - 70, pts > 1 ? `+${pts}` : '+1');
            if (st.combo % 10 === 0) {
              fx.pop(W / 2, 200, `Delicious ×${st.combo}!`, true);
              sfx.rescue();
            } else sfx.pickup();
          } else loseHeart('Yuck, a germ!', it.x);
          if (st.over) return;
        } else if (it.y > H + 40) {
          st.items.splice(st.items.indexOf(it), 1);
          if (it.good) loseHeart('Dropped it!', it.x);
          if (st.over) return;
        }
      }
    },
    (ctx, t) => {
      const st = s.current;
      fx.begin(ctx);
      // festival backdrop
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#FFB36B');
      g.addColorStop(0.55, '#FFE3A3');
      g.addColorStop(1, '#FFF4D6');
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // bunting
      const flags = ['#FF5C8A', '#4FC3F7', '#FFC93C', '#36C98B', '#9C6BFF'];
      for (let row = 0; row < 2; row++) {
        const y0 = 70 + row * 70;
        ctx.strokeStyle = '#7A4E2D';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, y0);
        ctx.quadraticCurveTo(W / 2, y0 + 40, W + 10, y0);
        ctx.stroke();
        for (let i = 0; i < 16; i++) {
          const x = (i + 0.5 + row * 0.5) * (W / 16), y = y0 + 40 * 4 * (x / W) * (1 - x / W) * 0.5;
          ctx.fillStyle = flags[(i + row) % flags.length];
          ctx.beginPath();
          ctx.moveTo(x - 18, y);
          ctx.lineTo(x + 18, y);
          ctx.lineTo(x, y + 34);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      // stalls
      for (let i = 0; i < 6; i++) {
        const x = i * 230 - 20;
        panel(ctx, x, 470, 200, 260, 14, i % 2 ? '#FFF1E0' : '#FFE6F0');
        for (let j = 0; j < 5; j++) {
          ctx.fillStyle = j % 2 ? '#fff' : i % 2 ? '#FF7A45' : '#FF5C8A';
          ctx.fillRect(x + j * 40, 470, 40, 34);
        }
        ctx.strokeStyle = '#29213F';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, 470, 200, 34);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, 470, W, 260);
      // items
      for (const it of st.items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        if (!it.good) {
          ctx.fillStyle = 'rgba(54,201,139,0.35)';
          ctx.beginPath();
          ctx.arc(0, 0, 40, 0, Math.PI * 2);
          ctx.fill();
        }
        emoji(ctx, it.e, 0, 0, 62);
        ctx.restore();
      }
      // chef + tray
      portrait(ctx, hero ? imgs.get(hero.id) : undefined, st.x, TRAY_Y + 80, 52);
      ctx.fillStyle = '#C0C6D6';
      ctx.strokeStyle = '#29213F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(st.x, TRAY_Y + 6, TRAY_W / 2, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(st.x - 30, TRAY_Y, TRAY_W / 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // hearts + combo
      if (st.combo >= 3 && live.current.phase === 'run') outlined(ctx, `Combo ${st.combo}`, W - 115, 180, 30, '#FFC93C');
      fx.draw(ctx);
      if (live.current.phase === 'run' && st.time < 2.5) outlined(ctx, '← → or move the mouse', W / 2, 330, 34, '#fff');
      void t;
    },
  );

  return (
    <div className="fill">
      <canvas
        ref={canvas}
        width={1920}
        height={1080}
        className="dogdash-canvas"
        aria-label="Food Rush. Move the tray with the mouse or the arrow keys. Catch dishes, avoid germs."
        onPointerMove={(e) => (s.current.target = toLocal(canvas.current!, e).x)}
        onPointerDown={(e) => (s.current.target = toLocal(canvas.current!, e).x)}
      />
      <ArcadeHud title="Food Rush" score={score} best={bestK.value} testId="fr" onExit={onExit} onPause={() => phase === 'run' && setPaused(true)} extra={<div className="hud-box">{'❤️'.repeat(Math.max(0, hearts))}</div>} />
      {phase === 'ready' && <StartCard title="Food Rush" how="Move the tray with the mouse (or ← →). Catch the dishes, but not the green germs. Drop a dish or catch a germ and you lose a heart." onStart={start} />}
      {phase === 'over' && <GameOver title="The festival is closing!" newBest={newBest} score={score} best={bestK.value} testId="fr" onAgain={start} onExit={onExit} />}
      {paused && <PausePanel onResume={() => setPaused(false)} onExit={onExit} />}
    </div>
  );
}

function fresh() {
  return { x: W / 2, target: W / 2, items: [] as Item[], spawn: 0.6, score: 0, combo: 0, hearts: HEARTS, time: 0, over: false };
}
