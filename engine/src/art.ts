/**
 * Character art resolution (DEV-014 amended). Priority for in-game sprites:
 *   1. approved in-game sprite asset (used as-is)
 *   2. cartoon portrait or actual photo → placed as the head of a cartoon body ("photo bobblehead")
 *   3. generated cartoon placeholder
 */
import { placeholderSpriteSvg } from '../../shared/placeholder.ts';
import type { CharacterRef } from './types.ts';

export function svgDataUrlBase64(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return 'data:image/svg+xml;base64,' + btoa(bin);
}

/** Placeholder sprite at 2× resolution (256×320). */
export function placeholderSpriteUrl(c: CharacterRef): string {
  const svg = placeholderSpriteSvg(c).replace('width="128" height="160"', 'width="256" height="320"');
  return svgDataUrlBase64(svg);
}

export type ArtPlan =
  | { mode: 'sprite'; url: string }
  | { mode: 'head'; url: string }
  | { mode: 'placeholder' };

export function artPlan(c: CharacterRef, assetUrl: (id: string | null | undefined) => string | null): ArtPlan {
  const sprite = assetUrl(c.assets.sprite);
  if (sprite) return { mode: 'sprite', url: sprite };
  const head = assetUrl(c.assets.portrait) ?? assetUrl(c.assets.photo);
  if (head) return { mode: 'head', url: head };
  return { mode: 'placeholder' };
}

/** Head circle position within the 256×320 placeholder body, per species. */
export function headCircle(species: string) {
  if (species === 'dog') return { x: 128, y: 128, r: 70 };
  if (species === 'cat') return { x: 128, y: 124, r: 66 };
  return { x: 128, y: 120, r: 72 };
}

/** Draw `img` cropped to a circle (cover-fit) on ctx. */
export function drawCircleImage(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, r: number, ring = '#FFFFFF') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
  const w = img.width * s;
  const h = img.height * s;
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  ctx.restore();
}
