/**
 * GIFTQUEST reusable challenge scene. Interprets a World + Challenge configuration; contains no
 * celebrant-specific code. Mechanics: collect (+ drop zones, wanderers), rescue, catch, match, order, dialogue.
 */
import Phaser from 'phaser';
import { hashString } from '../../shared/placeholder.ts';
import type { Character, MechanicConfig, Token } from '../../shared/schema.ts';
import { drawScenery, richColor } from './scenery.ts';
import { FirstPersonRoom } from './FirstPersonRoom.ts';
import { drawFurniture, furnitureKind } from './furniture.ts';
import { artPlan, drawCircleImage, headCircle, placeholderSpriteUrl } from './art.ts';
import { setSfxMuted, sfx } from './sfx.ts';
import { RENDER_SCALE, VIEW, type CharacterRef, type WorldRunConfig } from './types.ts';

type Sprite = Phaser.GameObjects.Image & { body?: Phaser.Physics.Arcade.Body };

const FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI", sans-serif';
const TEXT_FONT = '"Segoe UI", "Trebuchet MS", sans-serif';

/** Fisher–Yates shuffle using the scene's seeded random source. */
function shuffle<T>(arr: readonly T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldScene extends Phaser.Scene {
  cfg!: WorldRunConfig;
  rand!: () => number;
  hero!: Sprite;
  heroChar!: CharacterRef;
  private room: FirstPersonRoom | null = null;
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: Record<'W' | 'A' | 'S' | 'D' | 'SPACE' | 'SHIFT' | 'E', Phaser.Input.Keyboard.Key>;
  virtual = { x: 0, y: 0, action: false, dash: false };
  lastAction = false;
  dashUntil = 0;
  dashReadyAt = 0;
  done = 0;
  target = 1;
  finished = false;
  moveMode: 'free' | 'horizontal' | 'none' = 'free';
  updaters: ((time: number, dt: number) => void)[] = [];
  actionHandlers: (() => boolean)[] = [];
  bubble: Phaser.GameObjects.Container | null = null;
  heroHint!: Phaser.GameObjects.Text;
  /** QA autopilot (tests only, enabled by cfg.qaAutopilot): where to go next, or a card action to perform. */
  qaNext: (() => { x: number; y: number } | (() => void) | null) | null = null;
  qaLast = 0;
  /** Solid round obstacles (furniture spots) — the QA autopilot steers around them. */
  obstacles: { x: number; y: number; r: number }[] = [];
  /** Where supporting characters stand, so furniture and items keep clear of them (FIX-08). */
  castSpots: { x: number; y: number }[] = [];
  /** QA autopilot route (FIX-08) */
  qaPath: { key: string; at: number; pts: { x: number; y: number }[] } | null = null;
  /** FIX-04 risk state */
  attempt = 1;
  livesLeft: number | null = null;
  secondsLeft: number | null = null;

  constructor() {
    super('world');
  }

  init(data: WorldRunConfig) {
    this.cfg = data;
    this.room = null;
    this.attempt = data.attempt ?? 1;
    this.rand = rng(hashString(data.world.id + data.project.id + ':' + this.attempt));
    this.livesLeft = null;
    this.done = 0;
    this.finished = false;
    this.updaters = [];
    this.actionHandlers = [];
    this.bubble = null;
    this.dashUntil = 0;
    this.qaNext = null;
    this.qaLast = 0;
    this.obstacles = [];
    this.castSpots = [];
    this.qaPath = null;
    setSfxMuted(data.muted);
  }

  // ---------------------------------------------------------------- loading
  private charsNeeded(): CharacterRef[] {
    const { project, world } = this.cfg;
    const ids = new Set<string>();
    if (project.settings.heroCharacterId) ids.add(project.settings.heroCharacterId);
    world.cast.forEach((c) => ids.add(c.characterId));
    const c = world.challenge.config;
    if (c.mechanic === 'rescue') c.characterIds.forEach((i) => ids.add(i));
    if ((c.mechanic === 'collect' || c.mechanic === 'rescue') && c.wanderers) c.wanderers.characterIds.forEach((i) => ids.add(i));
    return project.characters.filter((ch) => ids.has(ch.id));
  }

  preload() {
    const { assetUrl, world } = this.cfg;
    for (const c of this.charsNeeded()) {
      this.load.image(`ph-${c.id}`, placeholderSpriteUrl(c));
      const plan = artPlan(c, assetUrl);
      if (plan.mode !== 'placeholder') this.load.image(`src-${c.id}`, plan.url);
    }
    const bg = assetUrl(world.backgroundAssetId);
    if (bg) this.load.image('bg', bg);
    const tokens = this.tokens();
    for (const t of tokens) {
      const u = assetUrl(t.assetId);
      if (u) this.load.image(`tok-${t.id}`, u);
    }
    this.load.on('loaderror', () => {
      /* missing optional asset → placeholder is used (QA-008) */
    });
  }

  private tokens(): Token[] {
    const c = this.cfg.world.challenge.config;
    if (c.mechanic === 'collect') return [...c.items, ...c.dropZones];
    if (c.mechanic === 'catch') return c.items;
    if (c.mechanic === 'match') return c.pairs.flatMap((p) => [p.left, p.right]);
    if (c.mechanic === 'order') return c.steps;
    return [];
  }

  /** Build the final texture `char-<id>` for each character according to its art plan. */
  private buildCharacterTextures() {
    for (const c of this.charsNeeded()) {
      const key = `char-${c.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const plan = artPlan(c, this.cfg.assetUrl);
      const hasSrc = plan.mode !== 'placeholder' && this.textures.exists(`src-${c.id}`);
      if (plan.mode === 'sprite' && hasSrc) {
        this.textures.addImage(key, this.textures.get(`src-${c.id}`).getSourceImage() as HTMLImageElement);
        continue;
      }
      const body = this.textures.get(`ph-${c.id}`).getSourceImage() as HTMLImageElement;
      const canvas = this.textures.createCanvas(key, 256, 320)!;
      const ctx = canvas.getContext();
      ctx.drawImage(body, 0, 0, 256, 320);
      if (plan.mode === 'head' && hasSrc) {
        const img = this.textures.get(`src-${c.id}`).getSourceImage() as HTMLImageElement;
        const h = headCircle(c.species);
        drawCircleImage(ctx, img, h.x, h.y, h.r, c.isHero ? '#FFDC96' : '#FFFFFF');
      }
      canvas.refresh();
    }
  }

  // ---------------------------------------------------------------- scene setup
  create() {
    const { project, world } = this.cfg;
    // FIX-06: draw at 2× — the camera zooms the 960×540 logical world, and every text is rasterised at 2× too
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(VIEW.width / 2, VIEW.height / 2);
    const addText = this.add.text.bind(this.add);
    this.add.text = ((...a: Parameters<typeof addText>) => addText(...a).setResolution(RENDER_SCALE)) as typeof this.add.text;
    this.buildCharacterTextures();
    this.drawBackground();

    this.physics.resume(); // a failed attempt paused physics; a retry restarts the scene
    this.physics.world.setBounds(VIEW.left, VIEW.top, VIEW.right - VIEW.left, VIEW.bottom - VIEW.top);
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D,SPACE,SHIFT,E') as any;
    kb.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');

    const heroChar = project.characters.find((c) => c.id === project.settings.heroCharacterId) ?? {
      id: 'hero-fallback', name: 'Hero', species: 'human' as const, color: null, isHero: true, assets: {},
    };
    this.heroChar = heroChar;

    const cfg = world.challenge.config;
    this.moveMode = cfg.mechanic === 'catch' ? 'horizontal' : cfg.mechanic === 'match' || cfg.mechanic === 'order' || cfg.mechanic === 'dialogue' ? 'none' : 'free';

    if (this.moveMode !== 'none') {
      const startY = this.moveMode === 'horizontal' ? VIEW.bottom - 50 : 340;
      this.hero = this.physics.add.image(480, startY, `char-${heroChar.id}`) as Sprite;
      // VIS-HERO: the celebrant is clearly the biggest figure, in a gown with a tiara, on a golden glow
      this.sizeCharacter(this.hero, this.moveMode === 'horizontal' ? 122 : 134); // FIX-11: ~20% smaller → more room to roam
      this.hero.body!.setCollideWorldBounds(true);
      // FIX-08: collide with the feet only (top-down style), so she can walk close to furniture without snagging her shoulders
      this.hero.body!.setSize(this.hero.width * 0.36, this.hero.height * 0.16).setOffset(this.hero.width * 0.32, this.hero.height * 0.82);
      const glow = this.add.ellipse(this.hero.x, this.hero.y, 110, 30, 0xffdc96, 0.75).setStrokeStyle(3, 0xc9a24a, 0.9);
      this.updaters.push(() => {
        const h = this.hero;
        glow.setPosition(h.x, h.y + h.displayHeight / 2 - 8).setDepth(h.y - 1);
      });
      this.heroHint = this.add.text(0, 0, '', { fontFamily: TEXT_FONT, fontSize: '15px', color: '#29213F', backgroundColor: '#FFFFFFDD', padding: { x: 6, y: 3 } }).setOrigin(0.5, 1).setDepth(2000).setVisible(false);
    }

    if (world.theme.view && cfg.mechanic === 'collect' &&
        cfg.dropZones.length === cfg.items.length && cfg.dropZones.length > 0 && cfg.solidSpots !== false && !cfg.wanderers) {
      this.room = new FirstPersonRoom(this, world.theme.view);
    }
    if (this.moveMode === 'free') this.setupCast();
    this.setupMechanic(cfg);
    if (!this.cfg.tutorial) this.setupRisk();
    this.paintedFinish();
    this.cfg.callbacks.onProgress(this.done, this.target);
    if (this.cfg.tutorial && this.moveMode === 'free') {
      this.toast('Move with the arrow keys / WASD (or the on-screen pad). Press Space to talk.');
    }
    this.cfg.callbacks.onReady?.();
  }

  private sizeCharacter(img: Phaser.GameObjects.Image, h: number) {
    const key = img.texture.key;
    const c = key.startsWith('char-') ? this.char(key.slice(5)) : null;
    const s = (h * (c?.look?.size ?? 1)) / img.height;
    img.setScale(s);
    // FIX-08: everyone gently breathes (tiny vertical stretch), each at their own pace
    if (!this.cfg.reducedMotion) this.tweens.add({ targets: img, scaleY: { from: s, to: s * 1.022 }, duration: 1100 + this.rand() * 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** FIX-08 painted finish: fine paper grain over everything + warm light from the upper right. */
  private paintedFinish() {
    if (!this.textures.exists('grain')) {
      const c = this.textures.createCanvas('grain', 256, 256)!;
      const ctx = c.getContext();
      const img = ctx.createImageData(256, 256);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 128 + (Math.random() - 0.5) * 120;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      c.refresh();
    }
    if (!this.textures.exists('warmlight')) {
      const c = this.textures.createCanvas('warmlight', 512, 512)!;
      const ctx = c.getContext();
      const gr = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
      gr.addColorStop(0, 'rgba(255,236,190,0.9)');
      gr.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 512, 512);
      c.refresh();
    }
    this.add.image(860, 40, 'warmlight').setDisplaySize(1100, 900).setAlpha(0.07).setBlendMode(Phaser.BlendModes.SCREEN).setDepth(7990);
    this.add.tileSprite(480, 270, 960, 540, 'grain').setAlpha(0.06).setBlendMode(Phaser.BlendModes.OVERLAY).setDepth(7995);
    // brushstroke canvas texture: short strokes in varied directions, like paint on canvas
    if (!this.textures.exists('brush')) {
      const c = this.textures.createCanvas('brush', 512, 512)!;
      const ctx = c.getContext();
      ctx.fillStyle = 'rgb(128,128,128)';
      ctx.fillRect(0, 0, 512, 512);
      ctx.lineCap = 'round';
      for (let i = 0; i < 2600; i++) {
        const x = Math.random() * 512, y = Math.random() * 512, a = (Math.random() - 0.5) * 1.2 + (Math.random() < 0.5 ? 0.6 : -0.9);
        const l = 6 + Math.random() * 16, v = 128 + (Math.random() - 0.5) * 70;
        ctx.strokeStyle = `rgba(${v},${v},${v},0.55)`;
        ctx.lineWidth = 1 + Math.random() * 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        ctx.stroke();
      }
      c.refresh();
    }
    this.add.tileSprite(480, 270, 960, 540, 'brush').setAlpha(0.07).setBlendMode(Phaser.BlendModes.OVERLAY).setDepth(7996);
    // cinematic grade (WebGL only): gentle vignette, richer colour and contrast
    if (this.game.renderer.type === Phaser.WEBGL && !this.cfg.reducedMotion) {
      const fx = this.cameras.main.postFX;
      fx.addVignette(0.5, 0.5, 0.95, 0.32);
      const cm = fx.addColorMatrix();
      cm.saturate(0.42); // FIX-11 vivid colour
      cm.contrast(0.14, true);
    }
  }

  private drawBackground() {
    const { world, reducedMotion } = this.cfg;
    const t = world.theme;
    if (this.textures.exists('bg')) {
      const bg = this.add.image(480, 270, 'bg');
      bg.setScale(Math.max(960 / bg.width, 540 / bg.height));
      return;
    }
    drawScenery(this, t.scene ?? 'meadow', t, this.rand, reducedMotion);
    // a few of the world's decor items along the edges (fewer than before: the scenery now does the work)
    const decor = t.decor;
    for (let i = 0; i < 0 && decor.length; i++) {
      const edge = i % 2 === 0;
      const x = edge ? (this.rand() < 0.5 ? 20 + this.rand() * 60 : 880 + this.rand() * 60) : 60 + this.rand() * 840;
      const y = edge ? VIEW.top + 20 + this.rand() * 340 : this.rand() < 0.5 ? VIEW.top + 6 + this.rand() * 20 : VIEW.bottom - 4 + this.rand() * 18;
      this.add.text(x, y, decor[i % decor.length], { fontFamily: FONT, fontSize: `${26 + Math.floor(this.rand() * 14)}px` }).setOrigin(0.5).setAlpha(0.95).setDepth(y - 1000);
    }
  }

  /** Random free position inside the playfield, away from `avoid` points. */
  private spot(avoid: { x: number; y: number }[], minDist = 90) {
    for (let i = 0; i < 60; i++) {
      const p = { x: VIEW.left + 50 + this.rand() * (VIEW.right - VIEW.left - 100), y: VIEW.top + 40 + this.rand() * (VIEW.bottom - VIEW.top - 70) };
      if (avoid.every((a) => Phaser.Math.Distance.Between(a.x, a.y, p.x, p.y) > minDist)) return p;
    }
    return { x: VIEW.left + 50 + this.rand() * 800, y: VIEW.top + 40 + this.rand() * 300 };
  }

  private tokenObject(t: Token, x: number, y: number, size = 44): Phaser.GameObjects.GameObject & { x: number; y: number } {
    if (this.textures.exists(`tok-${t.id}`)) {
      const img = this.add.image(x, y, `tok-${t.id}`);
      img.setScale(size / Math.max(img.width, img.height));
      return img;
    }
    return this.add.text(x, y, t.icon || '⭐', { fontFamily: FONT, fontSize: `${size}px` }).setOrigin(0.5);
  }

  private char(id: string) {
    return this.cfg.project.characters.find((c) => c.id === id) as Character | undefined;
  }

  private nameTag(img: Phaser.GameObjects.Image, name: string) {
    const tag = this.add.text(img.x, img.y + img.displayHeight / 2 + 2, name, {
      fontFamily: TEXT_FONT, fontSize: '13px', color: '#FFFFFF', fontStyle: 'bold', stroke: '#29213F', strokeThickness: 4,
    }).setOrigin(0.5, 0);
    return tag;
  }

  // ---------------------------------------------------------------- cast (supporting characters)
  private setupCast() {
    const placed: { x: number; y: number }[] = [{ x: 480, y: 340 }];
    for (const m of this.cfg.world.cast) {
      const c = this.char(m.characterId);
      if (!c) continue;
      const p = this.spot(placed, 140);
      placed.push(p);
      this.castSpots.push(p);
      this.room?.addActor(p, c);
      const img = this.add.image(p.x, p.y, `char-${c.id}`);
      this.sizeCharacter(img, 96);
      img.setDepth(p.y);
      const tag = this.nameTag(img, c.name).setDepth(p.y + 1);
      const icon = this.add.text(p.x, p.y - 62, '💬', { fontFamily: FONT, fontSize: '24px' }).setOrigin(0.5).setVisible(false).setDepth(3000);
      if (!this.cfg.reducedMotion) this.tweens.add({ targets: img, y: p.y - 4, duration: 900 + this.rand() * 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.updaters.push(() => {
        const near = this.hero && Phaser.Math.Distance.Between(this.hero.x, this.hero.y, img.x, img.y) < 95;
        icon.setVisible(!!near && !!m.line);
        tag.setPosition(img.x, img.y + img.displayHeight / 2 + 2);
      });
      this.actionHandlers.push(() => {
        if (!m.line || Phaser.Math.Distance.Between(this.hero.x, this.hero.y, img.x, img.y) >= 95) return false;
        this.say(img, c.name, m.line);
        return true;
      });
    }
  }

  private say(anchor: Phaser.GameObjects.Image, name: string, text: string) {
    this.bubble?.destroy();
    sfx.talk();
    if (this.room) { this.toast(name + ': ' + text); return; }
    const t = this.add.text(0, 0, `${name}: ${text}`, {
      fontFamily: TEXT_FONT, fontSize: '16px', color: '#29213F', wordWrap: { width: 300 }, align: 'left',
    });
    const pad = 10;
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.97).lineStyle(3, 0x29213f, 1);
    bg.fillRoundedRect(-pad, -pad, t.width + pad * 2, t.height + pad * 2, 12).strokeRoundedRect(-pad, -pad, t.width + pad * 2, t.height + pad * 2, 12);
    const x = Phaser.Math.Clamp(anchor.x - t.width / 2, 20, 940 - t.width);
    const y = Math.max(10, anchor.y - anchor.displayHeight / 2 - t.height - 26);
    this.bubble = this.add.container(x, y, [bg, t]).setDepth(5000);
    const b = this.bubble;
    this.time.delayedCall(Math.min(9000, 2500 + text.length * 45), () => b.destroy());
  }

  private toast(text: string) {
    this.cfg.callbacks.onToast(text);
  }

  private progress(n = 1) {
    if (this.finished) return;
    this.done = Math.min(this.target, this.done + n);
    this.cfg.callbacks.onProgress(this.done, this.target);
    if (this.done >= this.target) this.win();
  }

  private win() {
    if (this.finished) return;
    this.finished = true;
    sfx.win();
    if (!this.cfg.reducedMotion) {
      for (let i = 0; i < 40; i++) {
        const s = this.add.text(480, 270, ['✨', '🎉', '⭐', '💛'][i % 4], { fontFamily: FONT, fontSize: '28px' }).setOrigin(0.5).setDepth(9000);
        this.tweens.add({ targets: s, x: 480 + (this.rand() - 0.5) * 900, y: 270 + (this.rand() - 0.5) * 500, alpha: 0, duration: 1300, ease: 'Cubic.out' });
      }
    }
    this.time.delayedCall(this.cfg.reducedMotion ? 300 : 1100, () => this.cfg.callbacks.onComplete());
  }

  private floatText(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, { fontFamily: TEXT_FONT, fontSize: '18px', color: '#29213F', fontStyle: 'bold', stroke: '#FFFFFF', strokeThickness: 4 }).setOrigin(0.5).setDepth(8000);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: this.cfg.reducedMotion ? 400 : 1100, onComplete: () => t.destroy() });
  }

  // ---------------------------------------------------------------- mechanics
  private setupMechanic(c: MechanicConfig) {
    switch (c.mechanic) {
      case 'collect':
        return this.setupCollect(c);
      case 'rescue':
        return this.setupRescue(c);
      case 'catch':
        return this.setupCatch(c);
      case 'match':
        return this.setupMatch(c);
      case 'order':
        return this.setupOrder(c);
      case 'dialogue':
        this.target = 1;
        this.time.delayedCall(100, () => this.progress());
    }
  }

  private setupWanderers(w: { characterIds: string[]; mischief: boolean; hide?: boolean } | null, items: () => { obj: { x: number; y: number }; taken: boolean }[], noun: string) {
    if (!w) return;
    if (w.hide)
      this.updaters.push(() => {
        if (!this.hero) return;
        for (const it of items()) {
          const o = it.obj as any;
          if (o.__hidden && !it.taken && Phaser.Math.Distance.Between(o.x, o.y, this.hero.x, this.hero.y) < 120) {
            o.__hidden = false;
            this.tweens.add({ targets: o, alpha: 1, duration: 250 });
            this.floatText(o.x, o.y - 24, 'Found it! ✨');
          }
        }
      });
    w.characterIds.forEach((id, i) => {
      const c = this.char(id);
      if (!c) return;
      const p = this.spot([{ x: 480, y: 340 }], 60);
      const img = this.add.image(p.x, p.y, `char-${c.id}`);
      this.sizeCharacter(img, 70);
      const tag = this.nameTag(img, c.name);
      const wander = () => {
        const q = this.spot([], 0);
        this.tweens.add({
          targets: img, x: q.x, y: q.y, duration: this.cfg.reducedMotion ? 4000 : 2500 + this.rand() * 2500, ease: 'Sine.inOut',
          onComplete: () => this.time.delayedCall(400 + this.rand() * 1600, wander),
        });
      };
      this.time.delayedCall(300 * i, wander);
      this.updaters.push(() => {
        img.setDepth(img.y);
        img.setFlipX(false);
        tag.setPosition(img.x, img.y + img.displayHeight / 2 + 2).setDepth(img.y + 1);
      });
      if (w.mischief || w.hide) {
        this.time.addEvent({
          delay: 6000 + i * 1300,
          loop: true,
          callback: () => {
            if (this.finished) return;
            const free = items().filter((it) => !it.taken && !(it.obj as any).__hidden);
            const near = free.find((it) => Phaser.Math.Distance.Between(it.obj.x, it.obj.y, img.x, img.y) < 180);
            if (!near || this.rand() < 0.35) return;
            const q = this.spot([{ x: this.hero.x, y: this.hero.y }], 160);
            const doHide = w.hide && (!w.mischief || this.rand() < 0.5);
            this.tweens.killTweensOf(near.obj);
            (near.obj as any).setScale?.(1);
            this.tweens.add({ targets: near.obj, x: q.x, y: q.y, duration: 700, ease: 'Back.out' });
            if (doHide) {
              // FIX-05: hidden — nearly invisible until the hero comes close
              (near.obj as any).__hidden = true;
              this.tweens.add({ targets: near.obj, alpha: 0.12, duration: 700 });
              this.toast(`${c.name} hid a ${noun}! 🙈 Look closely…`);
            } else this.toast(`${c.name} kicked a ${noun} away! 😼`);
          },
        });
      }
    });
  }

  private setupCollect(c: Extract<MechanicConfig, { mechanic: 'collect' }>) {
    const withZones = c.dropZones.length === c.items.length && c.dropZones.length > 0;
    type Entry = { token: Token; obj: any; taken: boolean; zone?: any; zoneToken?: Token; delivered: boolean };
    const pool = c.items.map((item, i) => ({ item, zone: withZones ? c.dropZones[i] : undefined }));
    const perRound = c.itemsPerRound && c.itemsPerRound < pool.length ? c.itemsPerRound : pool.length;
    const state = { entries: [] as Entry[], objs: [] as any[], carrying: null as Entry | null, round: 0 };
    // FIX-02: spots are solid furniture — the hero walks up to them (bump = put away) but never over them
    const solid = withZones && c.solidSpots !== false;
    const SPOT_R = 32;
    const furniture = this.physics.add.staticGroup();
    const deliver = (e: Entry) => {
      const z = e.zone;
      state.carrying = null;
      e.delivered = true;
      sfx.deliver();
      e.obj.setPosition(z.x, solid ? z.y + SPOT_R + ((z.ring as any).__top ?? -60) + 4 : z.y);
      e.obj.setDepth(z.y + 1);
      z.ghost.destroy();
      if (solid) { z.label.setColor('#C8F7C5'); this.tweens.add({ targets: z.ring, scaleY: { from: 0.94, to: 1 }, duration: 260, ease: 'Back.out' }); } else z.ring.setFillStyle(0xffdc96, 0.9);
      this.floatText(z.x, z.y - 40, '✔ Put away!');
      this.hideHint();
      this.progress();
    };
    if (solid)
      this.physics.add.collider(this.hero, furniture, (_h, f) => {
        const e = state.entries.find((x) => x.zone?.body === f);
        if (!e || this.finished) return;
        if (state.carrying === e) deliver(e);
        else if (state.carrying && !e.delivered) this.showHint(`That's the ${e.zoneToken!.label}. The ${state.carrying.token.label} goes to: ${state.carrying.zoneToken!.label}`);
      });

    /** Build one arrangement. Round 1 = first try; later rounds (after the clock runs out) draw new items and new spots. */
    const startRound = () => {
      state.round++;
      for (const o of state.objs) {
        this.tweens.killTweensOf(o);
        o.destroy();
      }
      state.objs = [];
      furniture.clear(true, true);
      this.obstacles = [];
      state.carrying = null;
      this.hideHint();
      const picks = perRound === pool.length ? pool : shuffle(pool, this.rand).slice(0, perRound);
      this.target = picks.length;
      this.done = 0;
      this.cfg.callbacks.onProgress(0, this.target);
      const placed: { x: number; y: number }[] = [{ x: this.hero.x, y: this.hero.y }, ...this.castSpots];
      state.entries = picks.map(({ item }) => {
        const p = this.spot(placed, 100);
        placed.push(p);
        const obj = this.tokenObject(item, p.x, p.y);
        this.physics.add.existing(obj as any);
        state.objs.push(obj);
        if (!this.cfg.reducedMotion) this.tweens.add({ targets: obj, scale: { from: 1, to: 1.12 }, duration: 700, yoyo: true, repeat: -1 });
        return { token: item, obj, taken: false, delivered: false };
      });
      if (withZones) {
        state.entries.forEach((e, i) => {
          const zt = picks[i].zone!;
          // tall furniture stands lower in the room so it never reaches under the top bar
          const tall = ['wardrobe', 'bookshelf', 'toyshelf', 'coatstand'].includes(furnitureKind(zt.label, zt.id));
          // nothing (characters, items) may stand inside the furniture's whole outline, which reaches upward
          const reach = tall ? 160 : 95;
          const clear = (p: { x: number; y: number }) =>
            (!tall || p.y >= VIEW.top + 120) && placed.every((q) => !(Math.abs(q.x - p.x) < 80 && q.y < p.y + 75 && q.y > p.y - reach));
          let p = this.spot(placed, 110);
          for (let k = 0; k < 40 && !clear(p); k++) p = this.spot(placed, 110);
          placed.push(p);
          let ring: any, ghost: any, zicon: any, body: any = null;
          if (solid) {
            // furniture: big piece in the middle, a faint picture of what belongs there on top
            // FIX-08: a real drawn piece of furniture (or the uploaded picture of the spot), standing on the floor
            const base = p.y + SPOT_R;
            if (zt.assetId && this.textures.exists(`tok-${zt.id}`)) {
              ring = this.add.image(p.x, base, `tok-${zt.id}`).setOrigin(0.5, 1);
              ring.setScale(96 / Math.max(ring.width, ring.height));
              (ring as any).__top = -ring.displayHeight;
            } else {
              ring = this.add.graphics({ x: p.x, y: base });
              (ring as any).__top = drawFurniture(ring, furnitureKind(zt.label, zt.id), richColor(Phaser.Display.Color.HexStringToColor(this.cfg.world.theme.accent).color)).top;
            }
            ring.setDepth(p.y);
            zicon = this.add.text(0, 0, '').setVisible(false);
            // a small round badge on the furniture shows what belongs here
            ghost = this.add.container(p.x + 34, base + (ring as any).__top + 4, [
              this.add.circle(0, 0, 15, 0xffffff, 0.95).setStrokeStyle(2.5, 0xc9a24a),
              this.add.text(0, 0, e.token.icon, { fontFamily: FONT, fontSize: '18px' }).setOrigin(0.5),
            ]).setDepth(p.y + 1);
            body = this.add.zone(p.x, p.y, SPOT_R * 2, SPOT_R * 2);
            furniture.add(body);
            (body.body as Phaser.Physics.Arcade.StaticBody).setCircle(SPOT_R);
            this.obstacles.push({ x: p.x, y: p.y, r: SPOT_R });
          } else {
            ring = this.add.circle(p.x, p.y, 38, 0xffffff, 0.55).setStrokeStyle(4, 0x29213f, 0.6);
            ghost = this.add.text(p.x, p.y, e.token.icon, { fontFamily: FONT, fontSize: '30px' }).setOrigin(0.5).setAlpha(0.35);
            zicon = this.add.text(p.x + 30, p.y - 30, zt.icon, { fontFamily: FONT, fontSize: '22px' }).setOrigin(0.5);
          }
          const label = this.add.text(p.x, solid ? p.y + SPOT_R + 4 : p.y + 44, zt.label, { fontFamily: TEXT_FONT, fontSize: '13px', color: '#FFF6E0', fontStyle: 'bold', stroke: '#3A2A20', strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(p.y + 2);
          state.objs.push(ring, ghost, label, zicon);
          e.zone = { x: p.x, y: p.y, ring, ghost, label, zicon, body };
          e.zoneToken = zt;
        });
      }
    };
    startRound();
    const room = this.room;
    if (room) {
      const first = state.entries[0]?.obj;
      const feet = this.hero.body!.center;
      if (first) room.yaw = Math.atan2(first.x - feet.x, feet.y - first.y);
      this.updaters.push((time) => {
        const body=this.hero.body!;
        room.draw(body.center, state.entries, state.carrying, time, this.cfg.reducedMotion, this.heroChar, body.velocity.lengthSq()>0);
      });
    }

    this.qaNext = () => (state.carrying ? { x: state.carrying.zone.x, y: state.carrying.zone.y } : (state.entries.find((e) => !e.taken)?.obj ?? null));
    this.setupWanderers(c.wanderers, () => state.entries.map((e) => ({ obj: e.obj, taken: e.taken })), 'item');

    this.updaters.push(() => {
      if (this.finished) return;
      for (const e of state.entries) {
        if (e.taken) continue;
        if (Phaser.Math.Distance.Between(this.hero.body!.center.x, this.hero.body!.center.y, e.obj.x, e.obj.y) < 52) {
          if (withZones && state.carrying) {
            this.showHint(`Bring the ${state.carrying.token.label} to its spot first`);
            continue;
          }
          e.taken = true;
          sfx.pickup();
          this.tweens.killTweensOf(e.obj);
          e.obj.setScale(1);
          if (withZones) {
            state.carrying = e;
            this.floatText(e.obj.x, e.obj.y - 20, `${e.token.label}!`);
            this.showHint(`Take it to: ${e.zoneToken!.label}`);
          } else {
            this.floatText(e.obj.x, e.obj.y - 20, `${e.token.label}!`);
            this.tweens.add({ targets: e.obj, y: e.obj.y - 30, alpha: 0, duration: 300, onComplete: () => e.obj.destroy() });
            this.progress();
          }
        }
      }
      const carrying = state.carrying;
      if (carrying) {
        carrying.obj.setPosition(this.hero.x + 26, this.hero.y - this.hero.displayHeight / 2);
        carrying.obj.setDepth(this.hero.depth + 1);
        const z = carrying.zone;
        const hb = this.hero.body!.center;
        // solid: touching the furniture (collider above) or standing right next to it; flat spot: standing on it
        if (Phaser.Math.Distance.Between(hb.x, hb.y, z.x, z.y) < (solid ? SPOT_R + 40 : 60)) deliver(carrying);
        else if (!solid) z.ring.setStrokeStyle(4, 0xc9a24a, 1); // gentle guidance: highlight the right spot
      }
    });

  }

  /** Grid route (16 px cells, 8 directions) from a to b that keeps the hero's feet clear of solid furniture. */
  private findPath(a: { x: number; y: number }, b: { x: number; y: number }) {
    const C = 16, x0 = VIEW.left, y0 = VIEW.top, W = Math.ceil((VIEW.right - x0) / C), Hh = Math.ceil((VIEW.bottom - y0) / C);
    const obs = this.obstacles.filter((o) => Math.hypot(o.x - b.x, o.y - b.y) > o.r + 30); // the destination itself is allowed
    const cell = (p: { x: number; y: number }) => [Phaser.Math.Clamp(Math.floor((p.x - x0) / C), 0, W - 1), Phaser.Math.Clamp(Math.floor((p.y - y0) / C), 0, Hh - 1)];
    const blocked = new Uint8Array(W * Hh);
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      const cx = x0 + i * C + C / 2, cy = y0 + j * C + C / 2;
      if (obs.some((o) => Math.hypot(o.x - cx, o.y - cy) < o.r + 28)) blocked[j * W + i] = 1;
    }
    const [si, sj] = cell(a), [ti, tj] = cell(b);
    const start = sj * W + si, goal = tj * W + ti;
    blocked[start] = blocked[goal] = 0;
    const prev = new Int32Array(W * Hh).fill(-1);
    const seen = new Uint8Array(W * Hh);
    const q = [start];
    seen[start] = 1;
    for (let k = 0; k < q.length && !seen[goal]; k++) {
      const cur = q[k], ci = cur % W, cj = (cur - ci) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= Hh) continue;
        const n = nj * W + ni;
        if (seen[n] || blocked[n] || (di && dj && (blocked[cj * W + ni] || blocked[nj * W + ci]))) continue;
        seen[n] = 1;
        prev[n] = cur;
        q.push(n);
      }
    }
    if (!seen[goal]) return [];
    const pts: { x: number; y: number }[] = [];
    for (let n = goal; n !== -1 && n !== start; n = prev[n]) pts.unshift({ x: x0 + (n % W) * C + C / 2, y: y0 + Math.floor(n / W) * C + C / 2 });
    pts.push({ x: b.x, y: b.y });
    return pts;
  }

  // ---------------------------------------------------------------- risk (FIX-04)
  private riskReport() {
    const r = this.cfg.world.challenge.risk ?? { timeLimitSec: null, lives: null };
    this.cfg.callbacks.onRisk?.({ secondsLeft: this.secondsLeft === null ? null : Math.max(0, Math.ceil(this.secondsLeft)), limit: r.timeLimitSec, lives: r.lives, livesLeft: this.livesLeft, attempt: this.attempt });
  }

  /** Clock + hearts for any mechanic. Scene time drives the clock, so pausing stops it. */
  private setupRisk() {
    const r = this.cfg.world.challenge.risk ?? { timeLimitSec: null, lives: null };
    this.livesLeft = r.lives ?? null;
    this.secondsLeft = r.timeLimitSec ?? null;
    if (this.attempt > 1) this.toast(`Try ${this.attempt} — a brand-new challenge. You can do it! 💪`);
    this.riskReport();
    if (this.secondsLeft === null) return;
    let shown = Math.ceil(this.secondsLeft);
    this.updaters.push((_t, dt) => {
      if (this.finished || this.secondsLeft === null) return;
      this.secondsLeft -= dt / 1000;
      const s = Math.max(0, Math.ceil(this.secondsLeft));
      if (s !== shown) {
        shown = s;
        this.riskReport();
        if (s > 0 && s <= 5) sfx.tick();
      }
      if (this.secondsLeft <= 0) this.fail('time');
    });
  }

  /** A mistake (wrong answer, missed treat, a dog falling…). Costs a heart when the challenge has hearts. */
  private mistake() {
    if (this.finished) return;
    sfx.wrong();
    if (this.livesLeft === null) return;
    this.livesLeft = Math.max(0, this.livesLeft - 1);
    this.riskReport();
    if (!this.cfg.reducedMotion) this.cameras.main.shake(180, 0.005);
    if (this.livesLeft <= 0) this.fail('lives');
  }

  private fail(reason: 'time' | 'lives') {
    if (this.finished) return;
    this.finished = true;
    sfx.timeUp();
    this.physics.pause();
    this.hero?.body?.setVelocity(0, 0);
    this.hideHint();
    if (!this.cfg.reducedMotion) this.cameras.main.shake(300, 0.008);
    this.riskReport();
    this.cfg.callbacks.onFail?.(reason, this.attempt);
  }

  private setupRescue(c: Extract<MechanicConfig, { mechanic: 'rescue' }>) {
    const targets = c.characterIds.map((id) => this.char(id)).filter((x): x is Character => !!x);
    this.target = Math.max(1, targets.length);
    const hz = c.hazard;
    // FIX-03: a river or cliff along the bottom; characters drift toward it
    const HZ_TOP = VIEW.bottom - 55;
    if (hz) this.drawHazard(hz.kind, HZ_TOP);
    const placed: { x: number; y: number }[] = [{ x: 480, y: 340 }];
    const followers: Phaser.GameObjects.Image[] = [];
    const trail: { x: number; y: number }[] = [];
    const entries = targets.map((ch) => {
      let p = this.spot(placed, 85);
      if (hz) p = { x: p.x, y: VIEW.top + 20 + this.rand() * (HZ_TOP - VIEW.top - 130) };
      placed.push(p);
      const ring = hz ? this.add.ellipse(p.x, p.y + 30, 64, 20, 0x3e8e3e, 0.45) : null;
      const img = this.add.image(p.x, p.y, `char-${ch.id}`);
      this.sizeCharacter(img, 72);
      const tag = this.nameTag(img, ch.name);
      const help = this.add.text(p.x + 26, p.y - 40, '❓', { fontFamily: FONT, fontSize: '20px' }).setOrigin(0.5);
      if (!this.cfg.reducedMotion) this.tweens.add({ targets: [img], angle: { from: -4, to: 4 }, duration: 500 + this.rand() * 300, yoyo: true, repeat: -1 });
      const vy = hz ? (5 + this.rand() * 11) * hz.drift : 0;
      return { ch, img, tag, help, ring, vy, phase: this.rand() * 6, falling: false, rescued: false };
    });
    this.setupWanderers(c.wanderers, () => [], 'thing');
    // rescue whoever is closest to the edge first (also what a good player should do)
    this.qaNext = () => {
      const open = entries.filter((e) => !e.rescued && !e.falling);
      return (hz ? open.sort((x, y) => y.img.y - x.img.y)[0] : open[0])?.img ?? null;
    };

    this.updaters.push((_t, dt) => {
      if (!this.finished) {
        for (const e of entries) {
          if (e.rescued || e.falling) continue;
          if (hz) {
            e.phase += dt / 700;
            e.img.y += (e.vy * dt) / 1000;
            e.img.x = Phaser.Math.Clamp(e.img.x + Math.sin(e.phase) * 0.25, VIEW.left + 30, VIEW.right - 30);
            const danger = Phaser.Math.Clamp((e.img.y - VIEW.top) / (HZ_TOP - VIEW.top), 0, 1);
            const col = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0x3e8e3e), Phaser.Display.Color.ValueToColor(0xd0021b), 100, Math.round(danger * 100));
            e.ring!.setFillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 0.35 + danger * 0.4).setPosition(e.img.x, e.img.y + 30);
            e.help.setText(danger > 0.65 ? '⚠️' : '❓').setPosition(e.img.x + 26, e.img.y - 40);
            if (e.img.y >= HZ_TOP - 18) {
              // falls in — costs a heart, then scrambles back up the bank
              e.falling = true;
              this.tweens.killTweensOf(e.img);
              this.floatText(e.img.x, HZ_TOP, hz.kind === 'river' ? '💦 Splash!' : '😱 Oh no!');
              this.toast(`${e.ch.name} fell into the ${hz.kind}! 💔`);
              this.mistake();
              this.tweens.add({
                targets: [e.img, e.tag, e.help],
                y: '+=60',
                alpha: 0,
                duration: 600,
                onComplete: () => {
                  if (this.finished) return;
                  e.img.setPosition(VIEW.left + 40 + this.rand() * (VIEW.right - VIEW.left - 80), VIEW.top + 20);
                  e.img.setAlpha(1).setAngle(0);
                  e.tag.setAlpha(1);
                  e.help.setAlpha(1);
                  e.falling = false;
                  this.floatText(e.img.x, e.img.y - 30, 'Help me! 🐾');
                },
              });
              continue;
            }
          }
          if (Phaser.Math.Distance.Between(this.hero.body!.center.x, this.hero.body!.center.y, e.img.x, e.img.y) < 62) {
            e.rescued = true;
            sfx.rescue();
            this.tweens.killTweensOf(e.img);
            e.img.setAngle(0);
            e.help.destroy();
            e.ring?.destroy();
            this.floatText(e.img.x, e.img.y - 40, `${e.ch.name} rescued! 💛`);
            this.toast(`Rescued ${e.ch.name}! (${this.done + 1}/${this.target})`);
            followers.push(e.img);
            this.progress();
          }
        }
      }
      // followers trail behind the hero in a happy parade
      trail.unshift({ x: this.hero.x, y: this.hero.y });
      if (trail.length > 400) trail.pop();
      followers.forEach((f, i) => {
        const p = trail[Math.min(trail.length - 1, (i + 1) * 12)];
        // never stand on top of the hero: followers keep a little distance (so her face is never covered)
        if (p && Phaser.Math.Distance.Between(p.x, p.y, this.hero.x, this.hero.y) > 60 + i * 4) f.setPosition(Phaser.Math.Linear(f.x, p.x, 0.25), Phaser.Math.Linear(f.y, p.y + 6, 0.25));
      });
      for (const e of entries) {
        e.img.setDepth(e.rescued && Math.abs(e.img.x - this.hero.x) < 70 && Math.abs(e.img.y - this.hero.y) < 90 ? this.hero.depth - 2 : e.img.y);
        e.tag.setPosition(e.img.x, e.img.y + e.img.displayHeight / 2 + 2).setDepth(e.img.y + 1);
      }
    });
  }

  /** River or cliff band along the bottom; the hero cannot walk into it. */
  private drawHazard(kind: 'river' | 'cliff', top: number) {
    const g = this.add.graphics().setDepth(top - 5);
    if (kind === 'river') {
      g.fillGradientStyle(0x5db4e8, 0x5db4e8, 0x2f7fb8, 0x2f7fb8, 1).fillRect(0, top, 960, 540 - top);
      g.fillStyle(0x6b8f3a, 1).fillRect(0, top - 4, 960, 6);
      g.fillStyle(0xffffff, 0.5);
      for (let x = 0; x < 960; x += 60) g.fillEllipse(x + 30, top + 22 + ((x / 60) % 2) * 14, 34, 6);
      g.lineStyle(6, 0x2c7fb8, 1).lineBetween(0, top, 960, top);
      if (!this.cfg.reducedMotion) this.tweens.add({ targets: g, x: { from: -12, to: 12 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else {
      g.fillStyle(0x6b4f3a, 1).fillRect(0, top, 960, 18);
      g.fillStyle(0x1c1630, 1).fillRect(0, top + 18, 960, 540 - top);
      g.fillStyle(0x8a6a4f, 1);
      for (let x = 0; x < 960; x += 48) g.fillTriangle(x, top + 18, x + 24, top + 34, x + 48, top + 18);
    }
    this.add.text(950, top + 8, kind === 'river' ? '🌊 River — keep the dogs away!' : '⛰️ Cliff edge — keep them away!', { fontFamily: TEXT_FONT, fontSize: '13px', color: '#ffffff', backgroundColor: '#00000055', padding: { x: 5, y: 2 } }).setOrigin(1, 0).setDepth(top + 1);
    const wall = this.add.zone(480, top + 40, 960, 80);
    this.physics.add.existing(wall, true);
    if (this.hero) this.physics.add.collider(this.hero, wall);
  }

  private setupCatch(c: Extract<MechanicConfig, { mechanic: 'catch' }>) {
    this.target = c.target;
    const speed = 110 * c.speed;
    const falling: { obj: any; vy: number; token: Token }[] = [];
    const spawn = () => {
      if (this.finished) return;
      const t = c.items[Math.floor(this.rand() * c.items.length)];
      const obj = this.tokenObject(t, 60 + this.rand() * 840, VIEW.top - 60, 46) as any;
      obj.setDepth(4000);
      falling.push({ obj, vy: speed * (0.8 + this.rand() * 0.5), token: t });
    };
    this.qaNext = () => {
      const f = [...falling].sort((a, b) => b.obj.y - a.obj.y)[0];
      return f ? { x: f.obj.x, y: this.hero.y } : null;
    };
    this.time.addEvent({ delay: 1100 / Math.max(0.5, c.speed), loop: true, callback: () => falling.length < (this.livesLeft !== null ? 2 : 4) && spawn() }); // with hearts: fewer at once, so every miss is fair
    spawn();
    this.updaters.push((_t, dt) => {
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.obj.y += (f.vy * dt) / 1000;
        if (!this.finished && Math.abs(f.obj.x - this.hero.x) < 56 && Math.abs(f.obj.y - (this.hero.y - 30)) < 46) {
          sfx.pickup();
          this.floatText(f.obj.x, f.obj.y, `+1 ${f.token.label}`);
          f.obj.destroy();
          falling.splice(i, 1);
          this.progress();
        } else if (f.obj.y > 580) {
          // missed: falls again; with hearts it also costs one (FIX-04)
          if (this.livesLeft !== null && !this.finished) {
            this.toast(`Missed the ${f.token.label}! 💔`);
            this.mistake();
          }
          f.obj.setPosition(60 + this.rand() * 840, VIEW.top - 60);
        }
      }
    });
  }

  private card(x: number, y: number, w: number, h: number, t: Token, sub = '') {
    const g = this.add.graphics();
    const draw = (fill: number, stroke: number) => {
      g.clear();
      g.fillStyle(0x000000, 0.12).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 16);
      g.fillStyle(fill, 1).lineStyle(4, stroke, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 16).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    };
    draw(0xffffff, 0x29213f);
    const icon = this.textures.exists(`tok-${t.id}`)
      ? this.add.image(0, -h / 2 + 34, `tok-${t.id}`).setScale(48 / 128)
      : this.add.text(0, -h / 2 + 32, t.icon, { fontFamily: FONT, fontSize: '36px' }).setOrigin(0.5);
    if (icon instanceof Phaser.GameObjects.Image) icon.setScale(48 / Math.max(icon.width, icon.height));
    const label = this.add.text(0, 14, t.label, { fontFamily: TEXT_FONT, fontSize: '17px', color: '#29213F', fontStyle: 'bold', align: 'center', wordWrap: { width: w - 16 } }).setOrigin(0.5, 0);
    const items: Phaser.GameObjects.GameObject[] = [g, icon, label];
    if (sub) items.push(this.add.text(0, h / 2 - 8, sub, { fontFamily: TEXT_FONT, fontSize: '12px', color: '#5A4A70', align: 'center', wordWrap: { width: w - 14 } }).setOrigin(0.5, 1));
    const ct = this.add.container(x, y, items).setSize(w, h).setInteractive({ useHandCursor: true });
    return { ct, draw };
  }

  /** Keyboard focus for card puzzles: arrows move, Space/Enter selects. */
  private cardKeyboard(cards: { ct: Phaser.GameObjects.Container; select: () => void; active: () => boolean }[]) {
    let focus = 0;
    const ring = this.add.graphics().setDepth(9999);
    const show = () => {
      ring.clear();
      const c = cards[focus];
      if (!c || !c.active()) return;
      ring.lineStyle(5, 0xffdc96, 1).strokeRoundedRect(c.ct.x - c.ct.width / 2 - 6, c.ct.y - c.ct.height / 2 - 6, c.ct.width + 12, c.ct.height + 12, 20);
    };
    const move = (d: number) => {
      for (let i = 0; i < cards.length; i++) {
        focus = (focus + d + cards.length) % cards.length;
        if (cards[focus].active()) break;
      }
      show();
    };
    const kb = this.input.keyboard!;
    kb.on('keydown-RIGHT', () => move(1));
    kb.on('keydown-DOWN', () => move(1));
    kb.on('keydown-LEFT', () => move(-1));
    kb.on('keydown-UP', () => move(-1));
    const sel = () => cards[focus]?.active() && cards[focus].select();
    kb.on('keydown-SPACE', sel);
    kb.on('keydown-ENTER', sel);
    this.updaters.push(show);
  }

  private setupMatch(c: Extract<MechanicConfig, { mechanic: 'match' }>) {
    this.target = c.pairs.length;
    const n = c.pairs.length;
    const h = Math.min(120, (VIEW.bottom - VIEW.top - 20) / n - 12);
    const w = 250;
    const ys = c.pairs.map((_, i) => VIEW.top + 20 + h / 2 + i * (h + 12));
    const rightOrder = [...c.pairs].sort((a, b) => hashString(a.id + this.cfg.world.id) - hashString(b.id + this.cfg.world.id));
    if (n > 1 && rightOrder.every((p, i) => p.id === c.pairs[i].id)) rightOrder.push(rightOrder.shift()!);
    if (c.leftTitle) this.add.text(230, VIEW.top - 14, c.leftTitle, { fontFamily: TEXT_FONT, fontSize: '18px', color: '#29213F', fontStyle: 'bold', backgroundColor: '#FFFFFFE6', padding: { x: 10, y: 3 } }).setOrigin(0.5).setDepth(5000);
    if (c.rightTitle) this.add.text(730, VIEW.top - 14, c.rightTitle, { fontFamily: TEXT_FONT, fontSize: '18px', color: '#29213F', fontStyle: 'bold', backgroundColor: '#FFFFFFE6', padding: { x: 10, y: 3 } }).setOrigin(0.5).setDepth(5000);
    const lines = this.add.graphics().setDepth(-1);
    type CardState = { pairId: string; side: 'L' | 'R'; ct: Phaser.GameObjects.Container; draw: (f: number, s: number) => void; matched: boolean };
    const cards: CardState[] = [];
    c.pairs.forEach((p, i) => cards.push({ pairId: p.id, side: 'L', matched: false, ...this.card(230, ys[i], w, h, p.left) }));
    rightOrder.forEach((p, i) => cards.push({ pairId: p.id, side: 'R', matched: false, ...this.card(730, ys[i], w, h, p.right) }));
    let selected: CardState | null = null;
    const select = (cs: CardState) => {
      if (cs.matched || this.finished) return;
      if (!selected || selected.side === cs.side) {
        if (selected) selected.draw(0xffffff, 0x29213f);
        selected = cs;
        cs.draw(0xfff3d6, 0xc9a24a);
        sfx.talk();
        return;
      }
      const a = selected;
      selected = null;
      if (a.pairId === cs.pairId) {
        a.matched = cs.matched = true;
        a.draw(0xd9f5d0, 0x3e8e3e);
        cs.draw(0xd9f5d0, 0x3e8e3e);
        lines.lineStyle(6, 0x3e8e3e, 0.8).lineBetween(a.side === 'L' ? a.ct.x + w / 2 : cs.ct.x + w / 2, a.side === 'L' ? a.ct.y : cs.ct.y, a.side === 'R' ? a.ct.x - w / 2 : cs.ct.x - w / 2, a.side === 'R' ? a.ct.y : cs.ct.y);
        sfx.deliver();
        this.progress();
      } else {
        this.mistake();
        a.draw(0xffffff, 0x29213f);
        cs.draw(0xffe0e0, 0xc0392b);
        if (!this.cfg.reducedMotion) this.tweens.add({ targets: cs.ct, x: cs.ct.x + 8, duration: 60, yoyo: true, repeat: 2 });
        this.time.delayedCall(450, () => !cs.matched && cs.draw(0xffffff, 0x29213f));
        this.toast('Not quite — try another pair!');
      }
    };
    cards.forEach((cs) => cs.ct.on('pointerdown', () => select(cs)));
    this.qaNext = () => {
      const l = cards.find((x) => x.side === 'L' && !x.matched);
      const r = l && cards.find((x) => x.side === 'R' && x.pairId === l.pairId);
      return l && r ? () => (select(l), select(r)) : null;
    };
    this.cardKeyboard(cards.map((cs) => ({ ct: cs.ct, select: () => select(cs), active: () => !cs.matched })));
  }

  private setupOrder(c: Extract<MechanicConfig, { mechanic: 'order' }>) {
    this.target = c.steps.length;
    const n = c.steps.length;
    const w = Math.min(200, 880 / n - 16);
    const h = 150;
    const xs = c.steps.map((_, i) => 480 - ((n - 1) * (w + 16)) / 2 + i * (w + 16));
    // shuffled pool (deterministic, never already solved)
    const pool = [...c.steps].sort((a, b) => hashString(a.id + 'o') - hashString(b.id + 'o'));
    if (pool.every((p, i) => p.id === c.steps[i].id)) pool.push(pool.shift()!);
    // slots
    c.steps.forEach((_, i) => {
      this.add.graphics().lineStyle(3, 0x29213f, 0.5).fillStyle(0xffffff, 0.35).fillRoundedRect(xs[i] - w / 2, 360 - h / 2, w, h, 16).strokeRoundedRect(xs[i] - w / 2, 360 - h / 2, w, h, 16);
      this.add.text(xs[i], 360, `${i + 1}`, { fontFamily: TEXT_FONT, fontSize: '40px', color: '#29213F' }).setOrigin(0.5).setAlpha(0.25);
    });
    this.add.text(480, VIEW.top - 14, 'Tap the cards in the right order', { fontFamily: TEXT_FONT, fontSize: '16px', color: '#29213F', backgroundColor: '#FFFFFFAA', padding: { x: 8, y: 3 } }).setOrigin(0.5);
    let next = 0;
    const cards = pool.map((s, i) => {
      const card = this.card(xs[i], VIEW.top + 30 + h / 2 - 20, w, h - 10, s, s.description);
      const st = { step: s, placed: false, ...card };
      return st;
    });
    const select = (st: (typeof cards)[number]) => {
      if (st.placed || this.finished) return;
      if (c.steps[next].id === st.step.id) {
        st.placed = true;
        st.draw(0xd9f5d0, 0x3e8e3e);
        st.ct.disableInteractive();
        this.tweens.add({ targets: st.ct, x: xs[next], y: 360, duration: this.cfg.reducedMotion ? 1 : 350, ease: 'Back.out' });
        next++;
        sfx.deliver();
        this.progress();
      } else {
        this.mistake();
        st.draw(0xffe0e0, 0xc0392b);
        if (!this.cfg.reducedMotion) this.tweens.add({ targets: st.ct, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => st.ct.setAngle(0) });
        this.time.delayedCall(500, () => !st.placed && st.draw(0xffffff, 0x29213f));
        this.toast(`Not yet — what comes in step ${next + 1}?`);
      }
    };
    cards.forEach((st) => st.ct.on('pointerdown', () => select(st)));
    this.qaNext = () => {
      const st = cards.find((x) => !x.placed && x.step.id === c.steps[next]?.id);
      return st ? () => select(st) : null;
    };
    this.cardKeyboard(cards.map((st) => ({ ct: st.ct, select: () => select(st), active: () => !st.placed })));
  }

  // ---------------------------------------------------------------- hints & loop
  private hintTimer: Phaser.Time.TimerEvent | null = null;
  private showHint(text: string) {
    if (!this.heroHint) return;
    this.heroHint.setText(text).setVisible(true);

    this.hintTimer?.remove();
    this.hintTimer = this.time.delayedCall(2200, () => this.heroHint.setVisible(false));
  }
  private hideHint() {
    this.heroHint?.setVisible(false);
  }

  update(time: number, dt: number) {
    if (this.cfg.qaAutopilot && this.qaNext && !this.finished) {
      const t = this.qaNext();
      if (typeof t === 'function') {
        if (time - this.qaLast > 350) {
          this.qaLast = time;
          t();
        }
      } else if (t && this.hero) {
        // FIX-08: steer the feet (the collision box) and follow a planned route around solid furniture
        const hb = this.hero.body!.center;
        const dx = t.x - hb.x;
        const dy = t.y - hb.y;
        const key = `${Math.round(t.x / 8)},${Math.round(t.y / 8)}`;
        if (!this.qaPath || this.qaPath.key !== key || time - this.qaPath.at > 600) this.qaPath = { key, at: time, pts: this.obstacles.length ? this.findPath(hb, t) : [] };
        while (this.qaPath.pts.length > 1 && Phaser.Math.Distance.Between(hb.x, hb.y, this.qaPath.pts[0].x, this.qaPath.pts[0].y) < 14) this.qaPath.pts.shift();
        const wp = this.qaPath.pts.length > 1 ? this.qaPath.pts[0] : null;
        const tx = wp ? wp.x - hb.x : dx, ty = wp ? wp.y - hb.y : dy;
        const tl = Math.hypot(tx, ty) || 1;
        this.virtual.x = !wp && Math.abs(dx) < 6 ? 0 : tx / tl;
        this.virtual.y = !wp && Math.abs(dy) < 6 ? 0 : ty / tl;
      } else {
        this.virtual.x = this.virtual.y = 0;
      }
    }
    if (this.hero && this.moveMode !== 'none') {
      const k = this.cursors;
      let x = (k.left.isDown || this.wasd.A.isDown ? -1 : 0) + (k.right.isDown || this.wasd.D.isDown ? 1 : 0) + this.virtual.x;
      let y = this.moveMode === 'horizontal' ? 0 : (k.up.isDown || this.wasd.W.isDown ? -1 : 0) + (k.down.isDown || this.wasd.S.isDown ? 1 : 0) + this.virtual.y;
      if (this.room && !this.cfg.qaAutopilot) {
        const turn = Number(k.right.isDown) - Number(k.left.isDown) + this.virtual.x;
        const strafe = Number(this.wasd.D.isDown) - Number(this.wasd.A.isDown);
        const dir = this.room.movement(strafe, -y, turn, dt);
        x = dir.x;
        y = dir.y;
      }
      x = Phaser.Math.Clamp(x, -1, 1);
      y = Phaser.Math.Clamp(y, -1, 1);
      const len = Math.hypot(x, y) || 1;
      const wantDash = this.cfg.dashEnabled && this.cfg.project.settings.abilities.dash && (this.wasd.SHIFT.isDown || this.virtual.dash);
      if (wantDash && time > this.dashReadyAt && (x || y)) {
        this.dashUntil = time + 280;
        this.dashReadyAt = time + 900;
        if (!this.cfg.reducedMotion) this.floatText(this.hero.x, this.hero.y + 30, '💨');
      }
      const speed = time < this.dashUntil ? 520 : 230;
      this.hero.body!.setVelocity((x / len) * speed * Math.min(1, Math.hypot(x, y)), (y / len) * speed * Math.min(1, Math.hypot(x, y)));
      if (x !== 0) this.hero.setFlipX(x < 0);
      // FIX-08: a little walking sway while moving; settle back when standing
      const moving = Math.abs(x) + Math.abs(y) > 0.05;
      this.hero.setAngle(moving && !this.cfg.reducedMotion ? Math.sin(time * 0.02) * 4 : this.hero.angle * 0.8);
      this.hero.setDepth(this.hero.y);
      if (this.heroHint?.visible) this.heroHint.setPosition(this.hero.x, this.hero.y - this.hero.displayHeight / 2 - 6);
      const action = Phaser.Input.Keyboard.JustDown(this.wasd.SPACE) || Phaser.Input.Keyboard.JustDown(this.wasd.E) || (this.virtual.action && !this.lastAction);
      this.lastAction = this.virtual.action;
      if (action) for (const h of this.actionHandlers) if (h()) break;
    }
    for (const u of this.updaters) u(time, dt);
  }
}
