/** FIX-06: detailed procedural scenery per world (drawn once, behind everything). Original vector drawing, no external art. */
import Phaser from 'phaser';
import { VIEW } from './types.ts';

export type SceneKind = 'meadow' | 'house' | 'city' | 'farm' | 'market' | 'village';
type Theme = { sky: string; ground: string; accent: string };

const hex = (s: string) => Phaser.Display.Color.HexStringToColor(s).color;
function mix(a: number, b: number, t: number) {
  const ca = Phaser.Display.Color.IntegerToColor(a), cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(ca.red + (cb.red - ca.red) * t, ca.green + (cb.green - ca.green) * t, ca.blue + (cb.blue - ca.blue) * t);
}
const light = (c: number, t = 0.25) => mix(c, 0xffffff, t);
const dark = (c: number, t = 0.25) => mix(c, 0x000000, t);
const H = VIEW.top; // horizon / back wall line

/** FIX-12: the stored theme colours are pastels; paint with a saturated, slightly deeper version of each hue. */
export function richColor(c: number, satBoost = 0.4, maxV = 0.9) {
  const col = Phaser.Display.Color.IntegerToColor(c);
  const hsv = Phaser.Display.Color.RGBToHSV(col.red, col.green, col.blue);
  const s = Math.min(1, hsv.s + satBoost * (1 - hsv.s) + 0.12);
  const v = Math.min(hsv.v, maxV);
  return (Phaser.Display.Color.HSVToRGB(hsv.h, s, v) as Phaser.Display.Color).color;
}

export function drawScenery(scene: Phaser.Scene, kind: SceneKind, theme: Theme, rand: () => number, reducedMotion: boolean) {
  const sky = richColor(hex(theme.sky), 0.35, 0.97), ground = richColor(hex(theme.ground), 0.45, 0.82), accent = richColor(hex(theme.accent), 0.4, 0.92);
  const back = scene.add.graphics().setDepth(-2000);
  const g = scene.add.graphics().setDepth(-1900);
  if (kind === 'house') drawHouse(back, g, sky, ground, accent, rand);
  else {
    drawSky(scene, back, sky, rand, reducedMotion);
    if (kind === 'city') drawSkyline(back, sky, rand);
    else drawHills(back, sky, ground, rand, kind);
    if (kind === 'farm') drawFarmBack(back, ground, rand);
    if (kind === 'village') drawCottages(back, accent, rand);
    if (kind === 'market') drawStalls(scene, back, accent, rand, reducedMotion);
    if (kind === 'city') drawPavement(g, ground, rand);
    else if (kind === 'market') drawCobbles(g, ground, rand);
    else drawGrass(g, ground, rand);
  }
  if (kind !== 'house' && kind !== 'city') drawSunRays(scene, reducedMotion);
  drawMotes(scene, kind, reducedMotion);
  // soft vignette for depth
  const v = scene.add.graphics().setDepth(-1500);
  v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.22, 0.22).fillRect(0, 440, 960, 100);
  v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.18, 0, 0.18, 0).fillRect(0, 0, 70, 540);
  v.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0.18, 0, 0.18).fillRect(890, 0, 70, 540);
}

function drawSky(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, sky: number, rand: () => number, reducedMotion: boolean) {
  const top = mix(dark(sky, 0.12), 0x5b7fc7, 0.25);
  g.fillGradientStyle(top, top, sky, sky, 1).fillRect(0, 0, 960, H * 0.55);
  g.fillGradientStyle(sky, sky, mix(light(sky, 0.5), 0xffe2b0, 0.45), mix(light(sky, 0.5), 0xffe2b0, 0.45), 1).fillRect(0, H * 0.55, 960, H * 0.45 + 20);
  for (let r = 90; r > 10; r -= 16) g.fillStyle(0xfff4d6, 0.08).fillCircle(830, 46, r); // sun glow
  g.fillStyle(0xfffbe8, 0.95).fillCircle(830, 46, 18);
  for (let i = 0; i < 4; i++) {
    const c = scene.add.graphics().setDepth(-1990);
    const cx = 60 + i * 230 + rand() * 80, cy = 26 + rand() * 50, w = 70 + rand() * 50;
    c.fillStyle(0xffffff, 0.55).fillEllipse(cx, cy + 6, w * 1.4, 18);
    c.fillStyle(0xffffff, 0.9);
    for (let k = 0; k < 5; k++) c.fillEllipse(cx - w / 2 + (k * w) / 4, cy - Math.sin((k / 4) * Math.PI) * 10, w / 2.2, 22);
    if (!reducedMotion) scene.tweens.add({ targets: c, x: 30 + rand() * 30, duration: 9000 + i * 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}

function drawMountains(g: Phaser.GameObjects.Graphics, sky: number, rand: () => number) {
  // distant painted mountains in blue haze, snow on the peaks
  const far = mix(light(sky, 0.2), 0x8fa3c8, 0.45), near = mix(far, 0x6f7fa3, 0.35);
  for (const [col, base, hMin, hMax, step] of [[far, H - 6, 70, 120, 150], [near, H + 2, 40, 80, 120]] as const) {
    for (let x = -80; x < 1040; x += step * (0.7 + rand() * 0.6)) {
      const hgt = hMin + rand() * (hMax - hMin), w = step * (1.2 + rand() * 0.6);
      g.fillStyle(col, 1).fillTriangle(x - w / 2, base, x, base - hgt, x + w / 2, base);
      g.fillStyle(light(col, 0.18), 1).fillTriangle(x, base - hgt, x + w / 2, base, x + w * 0.12, base);
      if (col === far) g.fillStyle(0xffffff, 0.85).fillTriangle(x - w * 0.12, base - hgt * 0.72, x, base - hgt, x + w * 0.12, base - hgt * 0.72);
    }
  }
  g.fillGradientStyle(light(sky, 0.6), light(sky, 0.6), light(sky, 0.6), light(sky, 0.6), 0, 0, 0.35, 0.35).fillRect(0, H - 60, 960, 70); // haze
}

function drawSunRays(scene: Phaser.Scene, reducedMotion: boolean) {
  const r = scene.add.graphics().setDepth(-1800).setBlendMode(Phaser.BlendModes.ADD);
  for (let i = 0; i < 7; i++) {
    const a = 1.75 + i * 0.16, len = 900;
    const x2 = 830 + Math.cos(a) * len, y2 = 46 + Math.sin(a) * len;
    const x3 = 830 + Math.cos(a + 0.06) * len, y3 = 46 + Math.sin(a + 0.06) * len;
    r.fillStyle(0xfff1c8, 0.05).fillTriangle(830, 46, x2, y2, x3, y3);
  }
  if (!reducedMotion) scene.tweens.add({ targets: r, alpha: { from: 1, to: 0.55 }, duration: 3800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
}

function drawMotes(scene: Phaser.Scene, kind: SceneKind, reducedMotion: boolean) {
  if (!scene.textures.exists('mote')) {
    const c = scene.textures.createCanvas('mote', 32, 32)!;
    const ctx = c.getContext();
    const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.35, 'rgba(255,244,200,0.6)');
    gr.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 32, 32);
    c.refresh();
  }
  if (reducedMotion) return;
  // floating pollen / dust in the light (glowing fireflies in the city)
  scene.add.particles(0, 0, 'mote', {
    x: { min: 0, max: 960 }, y: { min: H - 40, max: 540 },
    lifespan: 7000, speedX: { min: -8, max: 8 }, speedY: { min: -14, max: -4 },
    scale: { start: 0.35, end: 0.1 }, alpha: { start: 0.85, end: 0 },
    frequency: 260, quantity: 1, blendMode: 'ADD', tint: kind === 'city' ? 0x9fe3ff : 0xfff1c8,
  }).setDepth(7985);
}

function drawHills(g: Phaser.GameObjects.Graphics, sky: number, ground: number, rand: () => number, kind: SceneKind) {
  drawMountains(g, sky, rand);
  const far = mix(ground, light(sky, 0.25), 0.45), mid = mix(ground, sky, 0.2);
  g.fillStyle(far, 1);
  for (let i = 0; i < 6; i++) g.fillEllipse(i * 200 - 40 + rand() * 60, H + 8, 320, 90 + rand() * 30);
  g.fillStyle(mid, 1);
  for (let i = 0; i < 7; i++) g.fillEllipse(i * 170 - 30 + rand() * 50, H + 18, 260, 60 + rand() * 20);
  if (kind === 'farm') return;
  // tree line with highlights
  for (let x = -10; x < 980; x += 22 + rand() * 14) {
    const y = H + 6 + rand() * 8, r = 12 + rand() * 12, c = dark(ground, 0.32 + rand() * 0.1);
    g.fillStyle(dark(c, 0.3), 1).fillRect(x - 2, y, 4, 12);
    g.fillStyle(c, 1).fillCircle(x, y - r * 0.4, r);
    g.fillStyle(light(c, 0.18), 0.8).fillCircle(x - r * 0.3, y - r * 0.75, r * 0.55);
  }
}

function drawGrass(g: Phaser.GameObjects.Graphics, ground: number, rand: () => number) {
  // painted meadow: rich green, lighter in the distance, deeper in the foreground, with sunlit and shaded patches
  const far = mix(ground, 0x5cbf3a, 0.3), nearC = mix(ground, 0x1f6a1a, 0.5);
  g.fillGradientStyle(far, far, nearC, nearC, 1).fillRect(0, H + 14, 960, 540 - H);
  for (let i = 0; i < 26; i++) g.fillStyle(0xfff3b0, 0.07 + rand() * 0.05).fillEllipse(rand() * 960, H + 40 + rand() * 340, 120 + rand() * 220, 30 + rand() * 50);
  for (let i = 0; i < 22; i++) g.fillStyle(0x163d14, 0.08 + rand() * 0.06).fillEllipse(rand() * 960, H + 60 + rand() * 340, 140 + rand() * 200, 26 + rand() * 40);
  for (let i = 0; i < 1500; i++) {
    const x = rand() * 960, y = H + 18 + rand() * (540 - H), k = (y - H) / (540 - H);
    const len = (3 + k * 9) * (0.6 + rand() * 0.6), lean = rand() * 5 - 2.5;
    g.lineStyle(1 + k * 1.4, dark(mix(far, nearC, k), 0.25), 0.55).lineBetween(x, y, x + lean, y - len);
    if (rand() < 0.35) g.lineStyle(1, light(mix(far, nearC, k), 0.35), 0.6).lineBetween(x + lean * 0.6, y - len * 0.6, x + lean, y - len);
  }
  const fl = [0xffffff, 0xfff176, 0xf8bbd0, 0xb39ddb, 0xffab91];
  for (let i = 0; i < 90; i++) {
    const x = rand() * 960, y = H + 24 + rand() * 380, r = 1.4 + rand() * 1.8 * ((y - H) / 380 + 0.4);
    g.fillStyle(0x2f6b25, 0.6).fillCircle(x + 0.6, y + 0.8, r);
    g.fillStyle(fl[i % fl.length], 0.95).fillCircle(x, y, r);
  }
}

function drawPavement(g: Phaser.GameObjects.Graphics, ground: number, rand: () => number) {
  const base = mix(ground, 0xb0b4ba, 0.6);
  g.fillGradientStyle(dark(base, 0.12), dark(base, 0.12), light(base, 0.06), light(base, 0.06), 1).fillRect(0, H + 14, 960, 540 - H);
  g.lineStyle(1, dark(base, 0.25), 0.35);
  for (let y = H + 14, row = 0; y < 540; y += 26 + row * 1.5, row++) {
    g.lineBetween(0, y, 960, y);
    for (let x = (row % 2) * 30; x < 960; x += 60) g.lineBetween(x, y, x, y + 26 + row * 1.5);
  }
  for (let i = 0; i < 40; i++) g.fillStyle(0x000000, 0.04).fillEllipse(rand() * 960, H + 30 + rand() * 360, 50 + rand() * 90, 14 + rand() * 20);
}

function drawCobbles(g: Phaser.GameObjects.Graphics, ground: number, rand: () => number) {
  const base = mix(ground, 0xc8b49a, 0.55);
  g.fillStyle(dark(base, 0.15), 1).fillRect(0, H + 14, 960, 540 - H);
  for (let y = H + 18; y < 545; y += 13) for (let x = (y % 26) / 2; x < 970; x += 22) {
    g.fillStyle(mix(base, rand() < 0.5 ? 0xffffff : 0x000000, rand() * 0.07), 1).fillEllipse(x + rand() * 3, y, 20, 11);
  }
}

function drawSkyline(g: Phaser.GameObjects.Graphics, sky: number, rand: () => number) {
  for (const [layer, col, minH, maxH] of [[0, mix(sky, 0x6b7280, 0.45), 50, 120], [1, mix(sky, 0x374151, 0.6), 30, 90]] as const) {
    for (let x = -10; x < 980; ) {
      const w = 34 + rand() * 46, h = minH + rand() * (maxH - minH), top = H + 14 - h;
      g.fillStyle(col, 1).fillRect(x, top, w, h);
      g.fillStyle(light(col, 0.15), 1).fillRect(x, top, 3, h);
      if (layer === 1)
        for (let wy = top + 6; wy < H + 4; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) g.fillStyle(rand() < 0.45 ? 0xfff3b0 : dark(col, 0.2), 0.9).fillRect(wx, wy, 5, 6);
      x += w + 2;
    }
  }
}

function drawFarmBack(g: Phaser.GameObjects.Graphics, ground: number, rand: () => number) {
  for (let i = 0; i < 5; i++) {
    const x = i * 210 - 20, w = 200;
    const c = i % 2 ? mix(ground, 0xd9c26a, 0.45) : dark(ground, 0.12);
    g.fillStyle(c, 1).fillRect(x, H - 14, w, 26);
    g.lineStyle(1.2, dark(c, 0.2), 0.6);
    for (let k = 0; k < 6; k++) g.lineBetween(x, H - 12 + k * 4.4, x + w, H - 12 + k * 4.4);
  }
  // barn and silo
  g.fillStyle(0xb23a2e, 1).fillRect(760, H - 54, 70, 50);
  g.fillStyle(0x7a2620, 1).fillTriangle(752, H - 54, 795, H - 84, 838, H - 54);
  g.fillStyle(0xffffff, 0.9).fillRect(784, H - 34, 22, 30);
  g.fillStyle(0xb0b4ba, 1).fillRect(842, H - 76, 22, 72).fillEllipse(853, H - 76, 22, 12);
  // fence
  g.fillStyle(0x8a6a4f, 1);
  for (let x = 0; x < 960; x += 40) g.fillRect(x, H + 2, 5, 22);
  g.fillRect(0, H + 7, 960, 4).fillRect(0, H + 16, 960, 4);
}

function drawCottages(g: Phaser.GameObjects.Graphics, accent: number, rand: () => number) {
  for (let x = 40; x < 940; x += 150 + rand() * 60) {
    const w = 56 + rand() * 20, h = 34 + rand() * 10, base = H + 10;
    const wall = mix(0xf3e5c8, accent, 0.2 + rand() * 0.2), roof = mix(0x9b4a3a, accent, rand() * 0.3);
    g.fillStyle(wall, 1).fillRect(x, base - h, w, h);
    g.fillStyle(roof, 1).fillTriangle(x - 6, base - h, x + w / 2, base - h - 26, x + w + 6, base - h);
    g.fillStyle(0x6b4a3a, 1).fillRect(x + w / 2 - 6, base - 18, 12, 18);
    g.fillStyle(0xbfe3ff, 1).fillRect(x + 6, base - h + 8, 10, 9).fillRect(x + w - 16, base - h + 8, 10, 9);
  }
}

function drawStalls(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, accent: number, rand: () => number, reducedMotion: boolean) {
  const cols = [accent, 0xe57373, 0x64b5f6, 0x81c784, 0xffb74d];
  for (let i = 0, x = 10; x < 960; i++, x += 118) {
    const c = cols[i % cols.length], top = H - 46;
    g.fillStyle(0x8a6a4f, 1).fillRect(x + 4, top, 5, 60).fillRect(x + 101, top, 5, 60);
    g.fillStyle(0xf5e6c8, 1).fillRect(x, H - 6, 110, 22);
    for (let k = 0; k < 6; k++) g.fillStyle(k % 2 ? 0xffffff : c, 1).fillRect(x + k * 18.4, top, 18.4, 20);
    for (let k = 0; k < 6; k++) g.fillStyle(k % 2 ? 0xffffff : c, 1).fillCircle(x + 9.2 + k * 18.4, top + 20, 9.2);
  }
  // string lights
  const bulbs = scene.add.graphics().setDepth(-1980);
  g.lineStyle(1.5, 0x3a3330, 0.7);
  for (let x = 0; x < 960; x += 120) {
    const pts = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(x, 18), new Phaser.Math.Vector2(x + 60, 54), new Phaser.Math.Vector2(x + 120, 18));
    pts.draw(g, 24);
    pts.getPoints(8).forEach((p, k) => bulbs.fillStyle([0xfff176, 0xffab91, 0x80deea, 0xce93d8][k % 4], 1).fillCircle(p.x, p.y + 4, 3.4));
  }
  if (!reducedMotion) scene.tweens.add({ targets: bulbs, alpha: { from: 1, to: 0.65 }, duration: 900, yoyo: true, repeat: -1 });
}

function drawHouse(back: Phaser.GameObjects.Graphics, g: Phaser.GameObjects.Graphics, sky: number, ground: number, accent: number, rand: () => number) {
  const wall = light(sky, 0.15);
  back.fillGradientStyle(dark(wall, 0.06), dark(wall, 0.06), wall, wall, 1).fillRect(0, 0, 960, H + 14);
  back.lineStyle(2, dark(wall, 0.06), 0.5);
  for (let x = 0; x < 960; x += 26) back.lineBetween(x, 0, x, H + 14);
  // windows with curtains and daylight
  for (const wx of [210, 700]) {
    back.fillStyle(0xffffff, 1).fillRoundedRect(wx - 6, 22, 112, 104, 6);
    back.fillGradientStyle(0xbfe3ff, 0xbfe3ff, 0xeaf6ff, 0xeaf6ff, 1).fillRect(wx, 28, 100, 92);
    back.fillStyle(0x9bd67a, 1).fillEllipse(wx + 50, 120, 120, 26);
    back.fillStyle(0xffffff, 1).fillRect(wx + 47, 28, 6, 92).fillRect(wx, 71, 100, 6);
    back.fillStyle(accent, 1).fillRect(wx - 22, 14, 24, 120).fillRect(wx + 98, 14, 24, 120);
    back.fillStyle(dark(accent, 0.15), 1).fillRect(wx - 10, 14, 3, 120).fillRect(wx + 110, 14, 3, 120);
    back.fillStyle(0x8a6a4f, 1).fillRect(wx - 30, 10, 160, 5);
    g.fillStyle(0xfffbe8, 0.07).fillTriangle(wx, H + 14, wx + 100, H + 14, wx + 170, 470).fillTriangle(wx, H + 14, wx + 170, 470, wx + 40, 470);
  }
  // picture frame and wall clock
  back.fillStyle(0x8a6a4f, 1).fillRect(450, 40, 70, 54);
  back.fillStyle(light(accent, 0.3), 1).fillRect(456, 46, 58, 42);
  back.fillStyle(0x9bd67a, 1).fillTriangle(456, 88, 480, 60, 504, 88);
  back.fillStyle(0xffffff, 1).fillCircle(600, 60, 20).lineStyle(3, 0x3a3330, 1).strokeCircle(600, 60, 20).lineBetween(600, 60, 600, 46).lineBetween(600, 60, 610, 64);
  // baseboard
  back.fillStyle(0xffffff, 1).fillRect(0, H + 4, 960, 12);
  back.fillStyle(0x000000, 0.12).fillRect(0, H + 16, 960, 4);
  // wooden floor planks
  const wood = mix(ground, 0xc89f6e, 0.55);
  for (let y = H + 20, row = 0; y < 545; y += 22, row++) {
    let x = -rand() * 120;
    while (x < 960) {
      const w = 90 + rand() * 110;
      g.fillStyle(mix(wood, rand() < 0.5 ? 0xffffff : 0x000000, rand() * 0.12), 1).fillRect(x, y, w, 22);
      g.lineStyle(1, dark(wood, 0.25), 0.25);
      for (let k = 0; k < 2; k++) { const gy = y + 5 + rand() * 12; g.lineBetween(x + 6, gy, x + w - 6, gy + rand() * 2 - 1); }
      g.lineStyle(1.5, dark(wood, 0.35), 0.6).lineBetween(x, y, x, y + 22);
      x += w;
    }
    g.lineStyle(1.5, dark(wood, 0.35), 0.6).lineBetween(0, y, 960, y);
  }
  // rug
  g.fillStyle(dark(accent, 0.25), 0.9).fillEllipse(480, 360, 520, 210);
  g.fillStyle(accent, 0.9).fillEllipse(480, 360, 496, 190);
  g.lineStyle(3, light(accent, 0.45), 0.9).strokeEllipse(480, 360, 440, 160);
}
