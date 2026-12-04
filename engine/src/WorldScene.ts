/**
 * GIFTQUEST reusable challenge scene. Interprets a World + Challenge configuration; contains no
 * celebrant-specific code. Mechanics: collect (+ drop zones, wanderers), rescue, catch, match, order, dialogue.
 */
import Phaser from 'phaser';
import { hashString } from '../../shared/placeholder.ts';
import type { Character, MechanicConfig, Token } from '../../shared/schema.ts';
import { artPlan, drawCircleImage, headCircle, placeholderSpriteUrl } from './art.ts';
import { setSfxMuted, sfx } from './sfx.ts';
import { VIEW, type CharacterRef, type WorldRunConfig } from './types.ts';

type Sprite = Phaser.GameObjects.Image & { body?: Phaser.Physics.Arcade.Body };

const FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI", sans-serif';
const TEXT_FONT = '"Segoe UI", "Trebuchet MS", sans-serif';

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

  constructor() {
    super('world');
  }

  init(data: WorldRunConfig) {
    this.cfg = data;
    this.rand = rng(hashString(data.world.id + data.project.id));
    this.done = 0;
    this.finished = false;
    this.updaters = [];
    this.actionHandlers = [];
    this.bubble = null;
    this.dashUntil = 0;
    this.qaNext = null;
    this.qaLast = 0;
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
    this.buildCharacterTextures();
    this.drawBackground();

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
      this.sizeCharacter(this.hero, 104);
      this.hero.body!.setCollideWorldBounds(true);
      this.hero.body!.setSize(this.hero.width * 0.6, this.hero.height * 0.5).setOffset(this.hero.width * 0.2, this.hero.height * 0.45);
      this.heroHint = this.add.text(0, 0, '', { fontFamily: TEXT_FONT, fontSize: '15px', color: '#29213F', backgroundColor: '#FFFFFFDD', padding: { x: 6, y: 3 } }).setOrigin(0.5, 1).setDepth(2000).setVisible(false);
    }

    if (this.moveMode === 'free') this.setupCast();
    this.setupMechanic(cfg);
    this.cfg.callbacks.onProgress(this.done, this.target);
    if (this.cfg.tutorial && this.moveMode === 'free') {
      this.toast('Move with the arrow keys / WASD (or the on-screen pad). Press Space to talk.');
    }
    this.cfg.callbacks.onReady?.();
  }

  private sizeCharacter(img: Phaser.GameObjects.Image, h: number) {
    const s = h / img.height;
    img.setScale(s);
  }

  private drawBackground() {
    const { world, reducedMotion } = this.cfg;
    const t = world.theme;
    if (this.textures.exists('bg')) {
      const bg = this.add.image(480, 270, 'bg');
      bg.setScale(Math.max(960 / bg.width, 540 / bg.height));
      return;
    }
    const g = this.add.graphics();
    const sky = Phaser.Display.Color.HexStringToColor(t.sky).color;
    const ground = Phaser.Display.Color.HexStringToColor(t.ground).color;
    g.fillGradientStyle(sky, sky, 0xffffff, 0xffffff, 1);
    g.fillRect(0, 0, 960, VIEW.top + 10);
    g.fillStyle(ground, 1);
    g.fillRoundedRect(-20, VIEW.top - 10, 1000, 600, 40);
    // soft pattern
    g.fillStyle(0xffffff, 0.12);
    for (let i = 0; i < 40; i++) g.fillCircle(this.rand() * 960, VIEW.top + 20 + this.rand() * 370, 8 + this.rand() * 24);
    // hills
    g.fillStyle(Phaser.Display.Color.HexStringToColor(t.accent).color, 0.35);
    for (let i = 0; i < 5; i++) g.fillEllipse(i * 240 + 60, VIEW.top + 4, 300, 70);
    // clouds
    for (let i = 0; i < 4; i++) {
      const cl = this.add.text(80 + i * 240 + this.rand() * 60, 20 + this.rand() * 60, '☁️', { fontFamily: FONT, fontSize: '42px' }).setAlpha(0.9);
      if (!reducedMotion) this.tweens.add({ targets: cl, x: cl.x + 40, duration: 6000 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const decor = t.decor.length ? t.decor : ['🌳', '🌼'];
    for (let i = 0; i < 14; i++) {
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
      fontFamily: TEXT_FONT, fontSize: '13px', color: '#FFFFFF', backgroundColor: '#29213FCC', padding: { x: 5, y: 1 },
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
      const img = this.add.image(p.x, p.y, `char-${c.id}`);
      this.sizeCharacter(img, 92);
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

  private setupWanderers(w: { characterIds: string[]; mischief: boolean } | null, items: () => { obj: { x: number; y: number }; taken: boolean }[], noun: string) {
    if (!w) return;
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
      if (w.mischief) {
        this.time.addEvent({
          delay: 7000 + i * 1300,
          loop: true,
          callback: () => {
            if (this.finished) return;
            const free = items().filter((it) => !it.taken);
            const near = free.find((it) => Phaser.Math.Distance.Between(it.obj.x, it.obj.y, img.x, img.y) < 160);
            if (!near || this.rand() < 0.4) return;
            const q = this.spot([{ x: this.hero.x, y: this.hero.y }], 120);
            this.tweens.add({ targets: near.obj, x: q.x, y: q.y, duration: 700, ease: 'Back.out' });
            this.toast(`${c.name} batted a ${noun} away! 😼`);
          },
        });
      }
    });
  }

  private setupCollect(c: Extract<MechanicConfig, { mechanic: 'collect' }>) {
    const withZones = c.dropZones.length === c.items.length && c.dropZones.length > 0;
    this.target = c.items.length;
    const placed: { x: number; y: number }[] = [{ x: 480, y: 340 }];
    type Entry = { token: Token; obj: any; taken: boolean; zone?: any; zoneToken?: Token; delivered: boolean };
    const entries: Entry[] = c.items.map((t) => {
      const p = this.spot(placed, 100);
      placed.push(p);
      const obj = this.tokenObject(t, p.x, p.y);
      this.physics.add.existing(obj as any);
      if (!this.cfg.reducedMotion) this.tweens.add({ targets: obj, scale: { from: 1, to: 1.12 }, duration: 700, yoyo: true, repeat: -1 });
      return { token: t, obj, taken: false, delivered: false };
    });
    if (withZones) {
      entries.forEach((e, i) => {
        const zt = c.dropZones[i];
        const p = this.spot(placed, 110);
        placed.push(p);
        const ring = this.add.circle(p.x, p.y, 38, 0xffffff, 0.55).setStrokeStyle(4, 0x29213f, 0.6);
        const ghost = this.add.text(p.x, p.y, e.token.icon, { fontFamily: FONT, fontSize: '30px' }).setOrigin(0.5).setAlpha(0.35);
        const label = this.add.text(p.x, p.y + 44, zt.label, { fontFamily: TEXT_FONT, fontSize: '13px', color: '#29213F', backgroundColor: '#FFFFFFCC', padding: { x: 4, y: 1 } }).setOrigin(0.5, 0);
        const zicon = this.add.text(p.x + 30, p.y - 30, zt.icon, { fontFamily: FONT, fontSize: '22px' }).setOrigin(0.5);
        e.zone = { x: p.x, y: p.y, ring, ghost, label, zicon };
        e.zoneToken = zt;
      });
    }
    let carrying: Entry | null = null;
    this.qaNext = () => (carrying ? { x: carrying.zone.x, y: carrying.zone.y } : (entries.find((e) => !e.taken)?.obj ?? null));
    this.setupWanderers(c.wanderers, () => entries.map((e) => ({ obj: e.obj, taken: e.taken })), 'item');

    this.updaters.push(() => {
      if (this.finished) return;
      for (const e of entries) {
        if (e.taken) continue;
        if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, e.obj.x, e.obj.y) < 50) {
          if (withZones && carrying) {
            this.showHint(`Bring the ${carrying.token.label} to its spot first`);
            continue;
          }
          e.taken = true;
          sfx.pickup();
          this.tweens.killTweensOf(e.obj);
          e.obj.setScale(1);
          if (withZones) {
            carrying = e;
            this.floatText(e.obj.x, e.obj.y - 20, `${e.token.label}!`);
            this.showHint(`Take it to: ${e.zoneToken!.label}`);
          } else {
            this.floatText(e.obj.x, e.obj.y - 20, `${e.token.label}!`);
            this.tweens.add({ targets: e.obj, y: e.obj.y - 30, alpha: 0, duration: 300, onComplete: () => e.obj.destroy() });
            this.progress();
          }
        }
      }
      if (carrying) {
        carrying.obj.setPosition(this.hero.x + 26, this.hero.y - this.hero.displayHeight / 2);
        carrying.obj.setDepth(this.hero.depth + 1);
        const z = carrying.zone;
        if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, z.x, z.y) < 60) {
          const e = carrying;
          carrying = null;
          e.delivered = true;
          sfx.deliver();
          e.obj.setPosition(z.x, z.y);
          z.ghost.destroy();
          z.ring.setFillStyle(0xffdc96, 0.9);
          this.floatText(z.x, z.y - 30, '✔ Placed!');
          this.hideHint();
          this.progress();
        } else {
          // gentle guidance: pulse the right spot
          z.ring.setStrokeStyle(4, 0xc9a24a, 1);
        }
      }
    });
  }

  private setupRescue(c: Extract<MechanicConfig, { mechanic: 'rescue' }>) {
    const targets = c.characterIds.map((id) => this.char(id)).filter((x): x is Character => !!x);
    this.target = Math.max(1, targets.length);
    const placed: { x: number; y: number }[] = [{ x: 480, y: 340 }];
    const followers: Phaser.GameObjects.Image[] = [];
    const trail: { x: number; y: number }[] = [];
    const entries = targets.map((ch) => {
      const p = this.spot(placed, 85);
      placed.push(p);
      const img = this.add.image(p.x, p.y, `char-${ch.id}`);
      this.sizeCharacter(img, 74);
      const tag = this.nameTag(img, ch.name);
      const help = this.add.text(p.x + 26, p.y - 40, '❓', { fontFamily: FONT, fontSize: '20px' }).setOrigin(0.5);
      if (!this.cfg.reducedMotion) this.tweens.add({ targets: [img], angle: { from: -4, to: 4 }, duration: 500 + this.rand() * 300, yoyo: true, repeat: -1 });
      return { ch, img, tag, help, rescued: false };
    });
    this.setupWanderers(c.wanderers, () => [], 'thing');
    this.qaNext = () => entries.find((e) => !e.rescued)?.img ?? null;

    this.updaters.push(() => {
      if (!this.finished) {
        for (const e of entries) {
          if (e.rescued) continue;
          if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, e.img.x, e.img.y) < 60) {
            e.rescued = true;
            sfx.rescue();
            this.tweens.killTweensOf(e.img);
            e.img.setAngle(0);
            e.help.destroy();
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
        if (p) f.setPosition(Phaser.Math.Linear(f.x, p.x, 0.25), Phaser.Math.Linear(f.y, p.y + 6, 0.25));
      });
      for (const e of entries) {
        e.img.setDepth(e.img.y);
        e.tag.setPosition(e.img.x, e.img.y + e.img.displayHeight / 2 + 2).setDepth(e.img.y + 1);
      }
    });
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
    this.time.addEvent({ delay: 1100 / Math.max(0.5, c.speed), loop: true, callback: () => falling.length < 4 && spawn() });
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
          // missed items simply fall again — no failure state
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
    if (c.leftTitle) this.add.text(230, VIEW.top - 14, c.leftTitle, { fontFamily: TEXT_FONT, fontSize: '18px', color: '#29213F', fontStyle: 'bold' }).setOrigin(0.5);
    if (c.rightTitle) this.add.text(730, VIEW.top - 14, c.rightTitle, { fontFamily: TEXT_FONT, fontSize: '18px', color: '#29213F', fontStyle: 'bold' }).setOrigin(0.5);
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
        sfx.wrong();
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
        sfx.wrong();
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
        const dx = t.x - this.hero.x;
        const dy = t.y - this.hero.y;
        const d = Math.hypot(dx, dy) || 1;
        this.virtual.x = Math.abs(dx) < 6 ? 0 : dx / d;
        this.virtual.y = Math.abs(dy) < 6 ? 0 : dy / d;
      } else {
        this.virtual.x = this.virtual.y = 0;
      }
    }
    if (this.hero && this.moveMode !== 'none') {
      const k = this.cursors;
      let x = (k.left.isDown || this.wasd.A.isDown ? -1 : 0) + (k.right.isDown || this.wasd.D.isDown ? 1 : 0) + this.virtual.x;
      let y = this.moveMode === 'horizontal' ? 0 : (k.up.isDown || this.wasd.W.isDown ? -1 : 0) + (k.down.isDown || this.wasd.S.isDown ? 1 : 0) + this.virtual.y;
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
      this.hero.setDepth(this.hero.y);
      if (this.heroHint?.visible) this.heroHint.setPosition(this.hero.x, this.hero.y - this.hero.displayHeight / 2 - 6);
      const action = Phaser.Input.Keyboard.JustDown(this.wasd.SPACE) || Phaser.Input.Keyboard.JustDown(this.wasd.E) || (this.virtual.action && !this.lastAction);
      this.lastAction = this.virtual.action;
      if (action) for (const h of this.actionHandlers) if (h()) break;
    }
    for (const u of this.updaters) u(time, dt);
  }
}
