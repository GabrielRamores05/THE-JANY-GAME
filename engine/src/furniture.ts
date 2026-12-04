/** FIX-08: drawn furniture for "put it away" spots (storybook style). Original vector drawing; the kind is guessed from
 *  the spot's label/id, with a wooden cabinet as the fallback. (0,0) = centre of the floor contact; drawn upward. */
import Phaser from 'phaser';

export type FurnitureKind = 'basket' | 'sink' | 'bookshelf' | 'toyshelf' | 'wardrobe' | 'chest' | 'shoerack' | 'cupboard' | 'bin' | 'bucket' | 'nightstand' | 'coatstand' | 'cabinet';

export function furnitureKind(label: string, id = ''): FurnitureKind {
  const s = `${label} ${id}`.toLowerCase();
  const has = (...w: string[]) => w.some((x) => s.includes(x));
  if (has('basket', 'hamper')) return 'basket';
  if (has('sink')) return 'sink';
  if (has('toy shelf', 'toyshelf')) return 'toyshelf';
  if (has('bookshelf', 'book shelf', 'bookcase', 'shelf')) return 'bookshelf';
  if (has('wardrobe', 'closet')) return 'wardrobe';
  if (has('toy box', 'toybox', 'chest', 'box')) return 'chest';
  if (has('shoe')) return 'shoerack';
  if (has('cupboard', 'pantry')) return 'cupboard';
  if (has('trash', 'bin', 'garbage')) return 'bin';
  if (has('bucket', 'pail')) return 'bucket';
  if (has('nightstand', 'bedside', 'table', 'desk')) return 'nightstand';
  if (has('hook', 'coat', 'hanger')) return 'coatstand';
  return 'cabinet';
}

const WOOD = 0xb5835a, WOOD_D = 0x7a5236, LINE = 0x4a3326;
const mix = (a: number, b: number, t: number) => {
  const A = Phaser.Display.Color.IntegerToColor(a), B = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(A.red + (B.red - A.red) * t, A.green + (B.green - A.green) * t, A.blue + (B.blue - A.blue) * t);
};
const lt = (c: number, t = 0.25) => mix(c, 0xffffff, t);
const dk = (c: number, t = 0.25) => mix(c, 0x000000, t);

/** Shaded box with outline and a top highlight. */
function box(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, c: number, r = 4) {
  g.fillGradientStyle(lt(c, 0.12), lt(c, 0.05), dk(c, 0.12), dk(c, 0.22), 1).fillRect(x, y, w, h);
  g.lineStyle(2, LINE, 0.85).strokeRoundedRect(x, y, w, h, r);
  g.lineStyle(1.5, 0xffffff, 0.35).lineBetween(x + 3, y + 2, x + w - 3, y + 2);
}

/** Draws the piece; returns its height (for placing a put-away item on top / inside). */
export function drawFurniture(g: Phaser.GameObjects.Graphics, kind: FurnitureKind, accent: number): { top: number; w: number } {
  g.fillStyle(0x000000, 0.22).fillEllipse(0, 2, 96, 18); // contact shadow
  switch (kind) {
    case 'basket': {
      g.fillStyle(0xc9a36a, 1).fillRoundedRect(-36, -40, 72, 42, 10);
      for (let y = -36; y < 0; y += 7) g.lineStyle(2, dk(0xc9a36a, 0.25), 0.7).lineBetween(-34, y, 34, y);
      for (let x = -30; x < 34; x += 9) g.lineStyle(1.5, lt(0xc9a36a, 0.25), 0.6).lineBetween(x, -40, x + 3, 0);
      g.lineStyle(2, LINE, 0.8).strokeRoundedRect(-36, -40, 72, 42, 10);
      g.fillStyle(dk(0xc9a36a, 0.15), 1).fillRoundedRect(-40, -46, 80, 9, 4);
      g.lineStyle(4, dk(0xc9a36a, 0.3), 1).beginPath().arc(0, -44, 24, Math.PI, 0).strokePath();
      return { top: -46, w: 80 };
    }
    case 'sink': {
      box(g, -48, -58, 96, 60, 0xf2efe8);
      g.lineStyle(1.5, LINE, 0.4).lineBetween(0, -46, 0, 0);
      g.fillStyle(0x8a8f99, 1).fillCircle(-12, -24, 2.5).fillCircle(12, -24, 2.5);
      g.fillStyle(0x6b6f78, 1).fillRect(-52, -66, 104, 9);
      g.fillStyle(0xcfd8e3, 1).fillEllipse(0, -64, 50, 9);
      g.lineStyle(5, 0xa9b0ba, 1).beginPath().arc(0, -70, 10, Math.PI, 0).strokePath();
      return { top: -66, w: 104 };
    }
    case 'bookshelf':
    case 'toyshelf': {
      box(g, -44, -112, 88, 114, WOOD);
      const cols = kind === 'bookshelf' ? [0xc0392b, 0x2e86c1, 0x27ae60, 0xf39c12, 0x8e44ad, 0x16a085] : [0xe74c3c, 0xf1c40f, 0x3498db, 0x2ecc71];
      for (let s = 0; s < 3; s++) {
        const sy = -104 + s * 36;
        g.fillStyle(dk(WOOD, 0.35), 1).fillRect(-38, sy, 76, 28);
        if (kind === 'bookshelf') for (let b = 0, x = -36; x < 32; b++) { const w = 6 + ((b * 7 + s * 3) % 5); g.fillStyle(cols[(b + s) % cols.length], 1).fillRect(x, sy + 4 + ((b + s) % 3) * 2, w, 24 - ((b + s) % 3) * 2); x += w + 1; }
        else for (let b = 0; b < 4; b++) g.fillStyle(cols[(b + s) % 4], 1).fillRoundedRect(-34 + b * 18, sy + 12, 14, 14, 3);
        g.fillStyle(lt(WOOD, 0.1), 1).fillRect(-40, sy + 28, 80, 5);
      }
      return { top: -112, w: 88 };
    }
    case 'wardrobe': {
      box(g, -42, -128, 84, 130, mix(WOOD, accent, 0.15));
      g.lineStyle(2, LINE, 0.7).lineBetween(0, -122, 0, -4);
      g.lineStyle(1.5, lt(WOOD, 0.3), 0.5).strokeRect(-36, -120, 32, 110).strokeRect(4, -120, 32, 110);
      g.fillStyle(0xe8c35a, 1).fillCircle(-5, -64, 2.8).fillCircle(5, -64, 2.8);
      g.fillStyle(dk(WOOD, 0.3), 1).fillRect(-46, -134, 92, 8);
      return { top: -134, w: 92 };
    }
    case 'chest': {
      const c = mix(WOOD, accent, 0.35);
      box(g, -42, -44, 84, 46, c);
      g.fillStyle(lt(c, 0.1), 1).fillRoundedRect(-45, -56, 90, 16, { tl: 12, tr: 12, bl: 2, br: 2 });
      g.lineStyle(2, LINE, 0.85).strokeRoundedRect(-45, -56, 90, 16, { tl: 12, tr: 12, bl: 2, br: 2 });
      g.fillStyle(0xe8c35a, 1).fillRect(-34, -56, 6, 58).fillRect(28, -56, 6, 58).fillRoundedRect(-7, -46, 14, 12, 3);
      g.fillStyle(0xffffff, 0.8).fillCircle(-16, -22, 4).fillCircle(16, -22, 4);
      return { top: -56, w: 90 };
    }
    case 'shoerack': {
      g.fillStyle(WOOD_D, 1).fillRect(-46, -50, 6, 52).fillRect(40, -50, 6, 52);
      for (const y of [-46, -24, -4]) g.fillStyle(WOOD, 1).fillRect(-46, y, 92, 6);
      const sh = [0x34495e, 0xe74c3c, 0xf5f5f5, 0x8e6e53];
      for (let i = 0; i < 4; i++) g.fillStyle(sh[i], 1).fillEllipse(-30 + i * 20, -29, 17, 8).fillEllipse(-30 + ((i + 2) % 4) * 20, -51, 17, 8);
      g.lineStyle(2, LINE, 0.6).strokeRect(-46, -50, 92, 52);
      return { top: -52, w: 92 };
    }
    case 'cupboard': {
      box(g, -44, -76, 88, 78, lt(accent, 0.35));
      g.lineStyle(2, LINE, 0.6).lineBetween(0, -70, 0, -4).lineBetween(-40, -40, 40, -40);
      g.fillStyle(0xbfe3ff, 0.8).fillRect(-38, -70, 34, 26).fillRect(4, -70, 34, 26);
      for (let i = 0; i < 3; i++) g.fillStyle(0xffffff, 1).fillCircle(-30 + i * 10, -56, 4).fillCircle(12 + i * 10, -56, 4);
      g.fillStyle(0xe8c35a, 1).fillCircle(-6, -22, 2.6).fillCircle(6, -22, 2.6);
      return { top: -76, w: 88 };
    }
    case 'bin': {
      g.fillGradientStyle(0xd5dbe1, 0x9aa3ad, 0xc3cad1, 0x7f8892, 1).fillTriangle(-26, -52, 26, -52, 22, 0).fillTriangle(-26, -52, 22, 0, -22, 0);
      for (let x = -18; x <= 18; x += 9) g.lineStyle(1.5, 0x6b737d, 0.6).lineBetween(x, -48, x * 0.86, -4);
      g.fillStyle(0x7f8892, 1).fillRoundedRect(-30, -60, 60, 10, 4);
      g.fillStyle(0x5f6770, 1).fillRoundedRect(-8, -66, 16, 6, 3);
      return { top: -60, w: 60 };
    }
    case 'bucket': {
      const c = accent;
      g.fillGradientStyle(lt(c, 0.2), dk(c, 0.1), lt(c, 0.1), dk(c, 0.3), 1).fillTriangle(-26, -44, 26, -44, 20, 0).fillTriangle(-26, -44, 20, 0, -20, 0);
      g.fillStyle(dk(c, 0.25), 1).fillEllipse(0, -44, 54, 12);
      g.fillStyle(0x6fb6e8, 0.9).fillEllipse(0, -43, 44, 8);
      g.lineStyle(3, 0x6b737d, 1).beginPath().arc(0, -44, 26, Math.PI, 0).strokePath();
      return { top: -46, w: 54 };
    }
    case 'nightstand': {
      box(g, -32, -56, 64, 58, WOOD);
      g.lineStyle(1.5, LINE, 0.6).lineBetween(-28, -30, 28, -30);
      g.fillStyle(0xe8c35a, 1).fillCircle(0, -42, 2.5).fillCircle(0, -16, 2.5);
      g.fillStyle(0x8e7a6a, 1).fillRect(10, -76, 4, 20).fillEllipse(12, -56, 16, 5);
      g.fillStyle(lt(accent, 0.4), 1).fillTriangle(0, -76, 24, -76, 12, -94);
      g.fillStyle(0xfff6cc, 0.35).fillCircle(12, -80, 18);
      return { top: -58, w: 64 };
    }
    case 'coatstand': {
      g.fillStyle(WOOD_D, 1).fillRect(-3, -120, 6, 120).fillEllipse(0, -2, 40, 8);
      g.lineStyle(4, WOOD_D, 1).lineBetween(0, -112, -16, -122).lineBetween(0, -112, 16, -122).lineBetween(0, -100, -14, -106).lineBetween(0, -100, 14, -106);
      g.fillStyle(accent, 1).fillRoundedRect(-22, -104, 20, 46, 6);
      g.fillStyle(0xd35400, 1).fillCircle(16, -104, 8);
      return { top: -60, w: 44 };
    }
    default: {
      box(g, -42, -70, 84, 72, WOOD);
      g.lineStyle(1.5, LINE, 0.6).lineBetween(0, -64, 0, -4);
      g.fillStyle(0xe8c35a, 1).fillCircle(-6, -36, 2.6).fillCircle(6, -36, 2.6);
      return { top: -70, w: 84 };
    }
  }
}
