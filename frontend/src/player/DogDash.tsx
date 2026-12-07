/**
 * ARC-01 Dog Dash — an endless one-button arcade game unlocked after the finale.
 * A dog floats on birthday balloons; tap / Space to puff upward and slip through the gaps.
 * Every gate scores; treats give a bonus; every 5 gates another pup from the project joins the flight.
 * Generic engine code: the dogs come from the project's own characters, never from source.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx, setSfxMuted } from '../../../engine/src/sfx.ts';
import type { Character, Project } from '../../../shared/schema.ts';
import { portraitUrl } from '../lib/art.ts';

const W = 1280, H = 720, GROUND = 640, DOG_X = 300, R = 34, CEILING = 150;
const GRAVITY = 2100, PUFF = -610, GATE_W = 116, SPACING = 440, PUP_EVERY = 5;
const BALLOONS = ['#FF5C8A', '#FFC93C', '#4FC3F7', '#9C6BFF', '#4CD99B'];
const POLES = [['#FF7AA2', '#FFE3EC'], ['#56B8FF', '#E1F2FF'], ['#B07CFF', '#F0E6FF'], ['#36C98B', '#DDF8EC']];

type Gate = { x: number; gapY: number; gap: number; passed: boolean; treat: { y: number; got: boolean } | null; hue: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type Phase = 'ready' | 'run' | 'over';

export const gapFor = (score: number) => Math.max(188, 275 - score * 2.4);
export const speedFor = (score: number) => Math.min(540, 300 + score * 6);

type Props = {
  project: Project;
  best: number;
  muted: boolean;
  reducedMotion: boolean;
  onScore: (score: number) => Promise<void> | void;
  onExit: () => void;
};

export function DogDash({ project, best, muted, reducedMotion, onScore, onExit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dogs = useMemo(() => dogRoster(project), [project]);
  const scoreCb = useRef(onScore);
  scoreCb.current = onScore;
  const [pick, setPick] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [pups, setPups] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [paused, setPaused] = useState(false);
  const bestRef = useRef(best);
  const g = useRef(fresh());
  const imgs = useRef<Map<string, HTMLImageElement>>(new Map());
  const overAt = useRef(0);
  const live = useRef({ phase, paused, pick, reducedMotion });
  live.current = { phase, paused, pick, reducedMotion };

  useEffect(() => setSfxMuted(muted), [muted]);
  useEffect(() => {
    bestRef.current = Math.max(bestRef.current, best);
  }, [best]);

  // portraits
  useEffect(() => {
    for (const d of dogs) {
      if (imgs.current.has(d.id)) continue;
      const im = new Image();
      im.src = portraitUrl(project, d);
      imgs.current.set(d.id, im);
    }
  }, [project, dogs]);

  const start = () => {
    g.current = fresh();
    g.current.vy = PUFF;
    setScore(0);
    setPups(0);
    setNewBest(false);
    setPhase('run');
    sfx.talk();
  };
  const puff = () => {
    const s = live.current;
    if (s.paused) return;
    if (s.phase === 'ready') return start();
    if (s.phase === 'over') {
      if (performance.now() - overAt.current > 550) start();
      return;
    }
    g.current.vy = PUFF;
    g.current.squish = 1;
    sfx.talk();
  };
  const puffRef = useRef(puff);
  puffRef.current = puff;

  // input
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Enter') {
        if (e.target instanceof HTMLButtonElement) return; // let focused buttons handle their own keys
        e.preventDefault();
        puffRef.current();
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (live.current.phase === 'run') setPaused((p) => !p);
      } else if (live.current.phase === 'ready' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        setPick((i) => (i + (e.key === 'ArrowLeft' ? -1 : 1) + dogs.length) % Math.max(1, dogs.length));
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [dogs.length]);

  // loop
  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      const s = live.current;
      if (!s.paused) step(dt, s.phase);
      draw(ctx, t / 1000, s);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function step(dt: number, ph: Phase) {
    const s = g.current;
    s.time += dt;
    s.squish = Math.max(0, s.squish - dt * 5);
    s.shake = Math.max(0, s.shake - dt * 3);
    for (const p of s.sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
      p.life -= dt;
    }
    s.sparks = s.sparks.filter((p) => p.life > 0);
    s.popups = s.popups.filter((p) => (p.life -= dt) > 0);
    if (ph === 'ready') {
      s.y = 330 + Math.sin(s.time * 2.4) * 18;
      s.scroll += 120 * dt;
      return;
    }
    if (ph === 'over') {
      if (s.y < GROUND - R) {
        s.vy += GRAVITY * dt;
        s.y = Math.min(GROUND - R, s.y + s.vy * dt);
      }
      return;
    }
    const speed = speedFor(s.score);
    s.scroll += speed * dt;
    s.vy = Math.min(900, s.vy + GRAVITY * dt);
    s.y += s.vy * dt;
    if (s.y < CEILING) {
      s.y = CEILING; // keeps the balloons on screen, below the score bar
      s.vy = 0;
    }
    s.trail.unshift(s.y);
    if (s.trail.length > 200) s.trail.pop();

    // spawn
    const lastGate = s.gates[s.gates.length - 1];
    if (!lastGate || lastGate.x < W + 40 - SPACING) {
      const gap = gapFor(s.score);
      const gapY = CEILING + gap / 2 + Math.random() * (GROUND - CEILING - 110 - gap);
      const treat = Math.random() < 0.45 ? { y: gapY + (Math.random() - 0.5) * gap * 0.45, got: false } : null;
      s.gates.push({ x: lastGate ? lastGate.x + SPACING : W + 120, gapY, gap, passed: false, treat, hue: s.gateCount++ % POLES.length });
    }
    for (const gt of s.gates) gt.x -= speed * dt;
    s.gates = s.gates.filter((gt) => gt.x > -GATE_W - 300);

    for (const gt of s.gates) {
      const top = gt.gapY - gt.gap / 2, bot = gt.gapY + gt.gap / 2;
      // treat (it sits a little after the gate's centre)
      if (gt.treat && !gt.treat.got && Math.hypot(DOG_X - (gt.x + GATE_W / 2), s.y - gt.treat.y) < R + 22) {
        gt.treat.got = true;
        s.score += 1;
        setScore(s.score);
        s.popups.push({ x: DOG_X + 40, y: s.y - 40, text: '+1 treat!', life: 0.9 });
        burst(s, gt.x + GATE_W / 2, gt.treat.y, '#FFC93C', 10);
        sfx.pickup();
      }
      // collision
      if (DOG_X + R > gt.x && DOG_X - R < gt.x + GATE_W && (circleHitsRect(DOG_X, s.y, R, gt.x, -100, GATE_W, top + 100) || circleHitsRect(DOG_X, s.y, R, gt.x, bot, GATE_W, GROUND - bot))) {
        return crash();
      }
      if (!gt.passed && gt.x + GATE_W < DOG_X - R) {
        gt.passed = true;
        s.score += 1;
        setScore(s.score);
        const margin = Math.min(Math.abs(s.y - R - top), Math.abs(bot - (s.y + R)));
        if (margin < 16) s.popups.push({ x: DOG_X, y: s.y - 70, text: 'Whoa, close one!', life: 1 });
        burst(s, DOG_X - 20, s.y, BALLOONS[s.score % BALLOONS.length], live.current.reducedMotion ? 4 : 12);
        if (s.passedGates++ % PUP_EVERY === PUP_EVERY - 1 && dogs.length > 1) {
          s.pups += 1;
          setPups(s.pups);
          s.popups.push({ x: W / 2, y: 150, text: `A pup joined the flight! (${s.pups})`, life: 1.6, big: true });
          sfx.rescue();
        } else sfx.tick();
      }
    }
    if (s.y + R >= GROUND) {
      s.y = GROUND - R;
      crash();
    }
  }

  function crash() {
    const s = g.current;
    s.vy = -300;
    if (!live.current.reducedMotion) s.shake = 1;
    burst(s, DOG_X, s.y, '#FF5C8A', 18);
    sfx.wrong();
    overAt.current = performance.now();
    const isBest = s.score > bestRef.current;
    if (isBest) {
      bestRef.current = s.score;
      setTimeout(() => sfx.win(), 250);
    }
    setNewBest(isBest && s.score > 0);
    setPhase('over');
    void scoreCb.current(s.score);
  }

  function draw(ctx: CanvasRenderingContext2D, t: number, live: { pick: number; reducedMotion: boolean; phase: Phase }) {
    const s = g.current;
    const k = ctx.canvas.width / W;
    const sh = s.shake * 10;
    ctx.setTransform(k, 0, 0, k, sh ? (Math.random() - 0.5) * sh * k : 0, sh ? (Math.random() - 0.5) * sh * k : 0);
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5FC7FF');
    sky.addColorStop(0.65, '#BFEFFF');
    sky.addColorStop(1, '#FFF3C4');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(1080, 120, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,224,102,0.25)';
    ctx.beginPath();
    ctx.arc(1080, 120, 92, 0, Math.PI * 2);
    ctx.fill();
    // clouds
    const par = live.reducedMotion ? 0 : 1;
    for (let i = 0; i < 6; i++) {
      const x = wrap(i * 260 - s.scroll * 0.15 * par, -200, W + 200);
      cloud(ctx, x, 80 + ((i * 97) % 180), 0.7 + (i % 3) * 0.25);
    }
    // hills
    hills(ctx, s.scroll * 0.3 * par, 520, 70, '#7EDC8A', '#3E9E52');
    hills(ctx, s.scroll * 0.55 * par, 580, 50, '#58C76B', '#2F8541');
    // gates
    for (const gt of s.gates) pole(ctx, gt);
    // treats
    for (const gt of s.gates)
      if (gt.treat && !gt.treat.got) bone(ctx, gt.x + GATE_W / 2, gt.treat.y + Math.sin(t * 4 + gt.x) * 5);
    // ground
    ctx.fillStyle = '#4CBF5E';
    ctx.fillRect(-20, GROUND, W + 40, H - GROUND + 20);
    ctx.fillStyle = '#3A9A4A';
    for (let x = -(s.scroll % 48); x < W + 48; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND);
      ctx.lineTo(x + 24, GROUND);
      ctx.lineTo(x + 12, GROUND + 14);
      ctx.fill();
    }
    ctx.strokeStyle = '#24603A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, GROUND);
    ctx.lineTo(W + 20, GROUND);
    ctx.stroke();

    // pups that joined (follow the leader's past heights)
    const roster = dogs.length ? dogs : [];
    const lead = roster.length ? roster[live.pick % roster.length] : null;
    const followers = roster.filter((d) => d !== lead);
    const shown = Math.min(s.pups, 6);
    for (let i = shown - 1; i >= 0; i--) {
      const d = followers[i % Math.max(1, followers.length)];
      const y = s.trail[Math.min(s.trail.length - 1, (i + 1) * 9)] ?? s.y;
      flyer(ctx, DOG_X - (i + 1) * 70, y + 8, 22, d, 1, t + i);
    }
    // the leader
    const tilt = live.phase === 'run' || live.phase === 'over' ? Math.max(-0.45, Math.min(0.9, s.vy / 900)) : 0;
    flyer(ctx, DOG_X, s.y, R, lead, 3, t, tilt, s.squish);

    for (const p of s.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of s.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.font = `900 ${p.big ? 44 : 30}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#29213F';
      const y = p.y - (1.6 - p.life) * 30;
      ctx.strokeText(p.text, p.x, y);
      ctx.fillStyle = p.big ? '#FFC93C' : '#fff';
      ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
    // big score
    if (live.phase === 'run') {
      ctx.font = '900 96px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#29213F';
      ctx.strokeText(String(s.score), W / 2, 130);
      ctx.fillStyle = '#fff';
      ctx.fillText(String(s.score), W / 2, 130);
    }
  }

  function flyer(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dog: Character | null, balloons: number, t: number, tilt = 0, squish = 0) {
    // strings + balloons
    for (let b = 0; b < balloons; b++) {
      const bx = x + (b - (balloons - 1) / 2) * r * 0.9 + Math.sin(t * 2 + b) * 3;
      const by = y - r * 2.6 - (b === 1 ? r * 0.35 : 0);
      ctx.strokeStyle = 'rgba(41,33,63,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.8);
      ctx.quadraticCurveTo((x + bx) / 2 + 6, (y + by) / 2, bx, by + r * 0.55);
      ctx.stroke();
      const c = BALLOONS[(b + (dog ? dog.id.length : 0)) % BALLOONS.length];
      ctx.fillStyle = c;
      ctx.strokeStyle = '#29213F';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(bx, by, r * 0.5, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(bx - r * 0.17, by - r * 0.22, r * 0.12, r * 0.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(1 + squish * 0.12, 1 - squish * 0.12);
    // ears
    ctx.fillStyle = '#7A4E2D';
    ctx.strokeStyle = '#29213F';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * r * 0.9, -r * 0.35, r * 0.32, r * 0.55, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const im = dog ? imgs.current.get(dog.id) : undefined;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F4D7B5';
    ctx.fill();
    if (im && im.complete && im.naturalWidth) {
      ctx.save();
      ctx.clip();
      const s = Math.max((r * 2) / im.naturalWidth, (r * 2) / im.naturalHeight);
      ctx.drawImage(im, -im.naturalWidth * s / 2, -im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s);
      ctx.restore();
    } else {
      ctx.fillStyle = '#29213F';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.1, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.1, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(3, r * 0.12);
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#29213F';
    ctx.beginPath();
    ctx.arc(0, 0, r + Math.max(1.5, r * 0.06), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const lead = dogs.length ? dogs[pick % dogs.length] : null;
  return (
    <div className="fill dogdash">
      <canvas
        ref={canvas}
        width={1920}
        height={1080}
        className="dogdash-canvas"
        aria-label="Dog Dash game. Press Space or tap to float upward."
        onPointerDown={(e) => {
          e.preventDefault();
          puffRef.current();
        }}
      />
      <div className="hud">
        <div className="hud-box">
          <b>Dog Dash</b>
        </div>
        <div className="hud-box" aria-live="polite" data-testid="dd-score">
          Score {score}
        </div>
        <div className="hud-box" title="Your best score">🏆 {Math.max(bestRef.current, best)}</div>
        {pups > 0 && <div className="hud-box">🐶 +{pups}</div>}
        <div className="spacer" />
        <button className="icon-btn" title="Pause (Esc)" onClick={() => phase === 'run' && setPaused(true)}>
          ⏸️
        </button>
        <button className="icon-btn" title="Back to the arcade" aria-label="Back to the arcade" onClick={onExit}>
          🕹️
        </button>
      </div>
      {phase === 'ready' && (
        <div className="dd-card" onPointerDown={(e) => (e.stopPropagation(), puffRef.current())}>
          <h2>Dog Dash</h2>
          {dogs.length > 1 && (
            <div className="dd-pick" onPointerDown={(e) => e.stopPropagation()}>
              <button className="p-btn small" aria-label="Previous dog" onClick={() => setPick((i) => (i - 1 + dogs.length) % dogs.length)}>
                ◀
              </button>
              <span>{lead?.name}</span>
              <button className="p-btn small" aria-label="Next dog" onClick={() => setPick((i) => (i + 1) % dogs.length)}>
                ▶
              </button>
            </div>
          )}
          <p>Tap, click or press Space to float up. Slip through the gaps, grab the treats, and pick up a pup every {PUP_EVERY} gates.</p>
          <p className="dd-go">Tap to start</p>
        </div>
      )}
      {phase === 'over' && (
        <div className="overlay">
          <div className="panel" role="alertdialog" aria-label="Game over">
            {newBest ? <h2 className="dd-best">🏆 NEW BEST!</h2> : <h2>Oops — down they go!</h2>}
            <p className="dd-final">
              Score <b data-testid="dd-final">{score}</b> · Best <b>{Math.max(bestRef.current, best)}</b>
            </p>
            {pups > 0 && <p>{pups} pup{pups > 1 ? 's' : ''} joined the flight.</p>}
            <div className="opts">
              <button className="p-btn gold" onClick={start}>
                Play again
              </button>
              <button className="p-btn" onClick={onExit}>
                Back to the arcade
              </button>
            </div>
            <p className="small">Space or tap also plays again.</p>
          </div>
        </div>
      )}
      {paused && (
        <div className="overlay">
          <div className="panel">
            <h2>Paused</h2>
            <div className="opts">
              <button className="p-btn gold" autoFocus onClick={() => setPaused(false)}>
                Resume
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

/** Dogs first (hero's own dog roster), else every character, so the game works for any project. */
function dogRoster(project: Project): Character[] {
  const all = [...project.characters].sort((a, b) => a.sortOrder - b.sortOrder);
  const d = all.filter((c) => c.species === 'dog');
  return d.length ? d : all;
}

function fresh() {
  return {
    y: 330,
    vy: 0,
    score: 0,
    pups: 0,
    passedGates: 0,
    gateCount: 0,
    time: 0,
    scroll: 0,
    squish: 0,
    shake: 0,
    gates: [] as Gate[],
    sparks: [] as Spark[],
    popups: [] as { x: number; y: number; text: string; life: number; big?: boolean }[],
    trail: [] as number[],
  };
}

function burst(s: ReturnType<typeof fresh>, x: number, y: number, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.5 + Math.random() * 0.4, color });
  }
}

export function circleHitsRect(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number) {
  const nx = Math.max(rx, Math.min(cx, rx + rw)), ny = Math.max(ry, Math.min(cy, ry + rh));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < (r - 3) ** 2; // 3px of forgiveness
}

const wrap = (v: number, lo: number, hi: number) => ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo)) + lo;

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 30 * s, 0, Math.PI * 2);
  ctx.arc(x + 34 * s, y - 14 * s, 38 * s, 0, Math.PI * 2);
  ctx.arc(x + 72 * s, y, 30 * s, 0, Math.PI * 2);
  ctx.rect(x, y, 72 * s, 30 * s);
  ctx.fill();
}

function hills(ctx: CanvasRenderingContext2D, off: number, base: number, amp: number, fill: string, edge: string) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-20, H);
  for (let x = -20; x <= W + 20; x += 20) ctx.lineTo(x, base - Math.abs(Math.sin((x + off) / 180)) * amp);
  ctx.lineTo(W + 20, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function pole(ctx: CanvasRenderingContext2D, gt: Gate) {
  const [c1, c2] = POLES[gt.hue];
  const top = gt.gapY - gt.gap / 2, bot = gt.gapY + gt.gap / 2;
  const seg = (y0: number, y1: number, capAt: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(gt.x, y0, GATE_W, y1 - y0);
    ctx.fillStyle = c2;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = c1;
    for (let y = y0 - GATE_W; y < y1 + GATE_W; y += 44) {
      ctx.beginPath();
      ctx.moveTo(gt.x, y);
      ctx.lineTo(gt.x + GATE_W, y + 30);
      ctx.lineTo(gt.x + GATE_W, y + 52);
      ctx.lineTo(gt.x, y + 22);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(gt.x + GATE_W * 0.72, y0, GATE_W * 0.28, y1 - y0);
    ctx.restore();
    ctx.strokeStyle = '#29213F';
    ctx.lineWidth = 4;
    ctx.strokeRect(gt.x, y0, GATE_W, y1 - y0);
    // cap
    ctx.fillStyle = c1;
    const cy = capAt === 0 ? y1 - 30 : y0;
    roundRect(ctx, gt.x - 10, cy, GATE_W + 20, 30, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(gt.x - 2, cy + 6, GATE_W * 0.5, 6);
  };
  seg(-10, top, 0);
  seg(bot, GROUND, 1);
}

function bone(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  ctx.fillStyle = '#FFF6E0';
  ctx.strokeStyle = '#29213F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(-16, -6, 32, 12);
  for (const sx of [-18, 18]) for (const sy of [-7, 7]) ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(14, -6);
  ctx.moveTo(-14, 6);
  ctx.lineTo(14, 6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,201,60,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
