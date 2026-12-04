/**
 * Generic cute cartoon placeholders (DEV-014 amended), generated from a character record.
 * Original vector drawings — no third-party art, no personal data beyond the display name.
 * Used by both the Creator Dashboard (as <img src>) and the Phaser engine (as textures).
 */
import type { Character } from './schema.ts';

const PALETTE = ['#F7A8B8', '#A8D8F7', '#FFD59E', '#B8E6A8', '#D7B8F7', '#F7C6A8', '#A8F0E0', '#F2B8D8', '#C9C2F7', '#F7E3A8'];
const SKIN = ['#FFE0C7', '#F6CFA8', '#E8B48A', '#C98E62', '#9E6B47'];
const HAIR = ['#3B2A22', '#5A3A28', '#1E1B1A', '#7A4B2A', '#2D2340'];
const DOG = ['#D9A066', '#F2E3C9', '#3A3330', '#B5651D', '#E8D8B0', '#8C7B6B', '#FFFFFF', '#C8A27A'];
const CAT = ['#F2A65A', '#FFFFFF', '#3A3330', '#9E9E9E', '#E8C9A0', '#6B5B4B', '#F5DEB3'];

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const pick = <T,>(arr: T[], h: number, salt: number) => arr[(h >>> salt) % arr.length];

function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
}

type PlaceholderInput = Pick<Character, 'id' | 'name' | 'species' | 'color'> & { isHero?: boolean };

/** Full-body chibi sprite, 128×160 viewBox, transparent background. */
export function placeholderSpriteSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  let body: string;
  if (c.species === 'dog') body = dogSvg(h, accent);
  else if (c.species === 'cat') body = catSvg(h, accent);
  else body = humanSvg(h, accent, !!c.isHero);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 160" width="128" height="160">${body}</svg>`;
}

/** Round portrait with name banner, 256×256. */
export function placeholderPortraitSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const inner = c.species === 'dog' ? dogSvg(h, accent) : c.species === 'cat' ? catSvg(h, accent) : humanSvg(h, accent, !!c.isHero);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><clipPath id="c"><circle cx="128" cy="118" r="104"/></clipPath></defs>
<circle cx="128" cy="118" r="108" fill="#FFFFFF"/><circle cx="128" cy="118" r="104" fill="${accent}" opacity="0.45"/>
<g clip-path="url(#c)"><g transform="translate(16,8) scale(1.75)">${inner}</g></g>
<rect x="38" y="206" width="180" height="38" rx="19" fill="#29213F"/>
<text x="128" y="231" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFDC96" text-anchor="middle">${escapeXml(c.name.slice(0, 16))}</text>
</svg>`;
}

function humanSvg(h: number, accent: string, hero: boolean) {
  const skin = pick(SKIN, h, 5);
  const hair = pick(HAIR, h, 7);
  const long = hero || ((h >>> 9) & 1) === 1;
  const hairBack = long
    ? `<path d="M30 52 Q28 100 40 112 L88 112 Q100 100 98 52 Z" fill="${hair}"/>`
    : '';
  const crown = hero
    ? `<path d="M46 14 L54 4 L64 14 L74 4 L82 14 L80 22 L48 22 Z" fill="#FFDC96" stroke="#C9A24A" stroke-width="2"/>`
    : '';
  return `${hairBack}
<ellipse cx="64" cy="152" rx="30" ry="6" fill="#000" opacity="0.12"/>
<rect x="40" y="100" width="48" height="44" rx="16" fill="${accent}"/>
<rect x="44" y="138" width="14" height="14" rx="6" fill="#4A3B5C"/><rect x="70" y="138" width="14" height="14" rx="6" fill="#4A3B5C"/>
<circle cx="64" cy="60" r="36" fill="${skin}"/>
<path d="M28 56 Q30 22 64 20 Q98 22 100 56 Q88 40 64 40 Q44 40 28 56 Z" fill="${hair}"/>
${crown}
<ellipse cx="50" cy="64" rx="5" ry="7" fill="#2B2030"/><ellipse cx="78" cy="64" rx="5" ry="7" fill="#2B2030"/>
<circle cx="52" cy="61" r="2" fill="#fff"/><circle cx="80" cy="61" r="2" fill="#fff"/>
<ellipse cx="42" cy="76" rx="6" ry="4" fill="#FF8FA3" opacity="0.6"/><ellipse cx="86" cy="76" rx="6" ry="4" fill="#FF8FA3" opacity="0.6"/>
<path d="M56 80 Q64 88 72 80" stroke="#2B2030" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

function dogSvg(h: number, accent: string) {
  const fur = pick(DOG, h, 5);
  const ear = pick(DOG, h, 11);
  const spot = ((h >>> 13) & 1) === 1;
  return `<ellipse cx="64" cy="152" rx="34" ry="6" fill="#000" opacity="0.12"/>
<ellipse cx="64" cy="120" rx="34" ry="28" fill="${fur}" stroke="#00000022"/>
<rect x="40" y="134" width="14" height="18" rx="6" fill="${fur}" stroke="#00000022"/><rect x="74" y="134" width="14" height="18" rx="6" fill="${fur}" stroke="#00000022"/>
<rect x="44" y="96" width="40" height="8" rx="4" fill="${accent}"/><circle cx="64" cy="106" r="5" fill="#FFDC96"/>
<circle cx="64" cy="64" r="36" fill="${fur}" stroke="#00000022"/>
${spot ? `<circle cx="80" cy="54" r="12" fill="${ear}" opacity="0.8"/>` : ''}
<ellipse cx="30" cy="62" rx="12" ry="24" fill="${ear}" transform="rotate(15 30 62)"/><ellipse cx="98" cy="62" rx="12" ry="24" fill="${ear}" transform="rotate(-15 98 62)"/>
<ellipse cx="64" cy="80" rx="18" ry="13" fill="#FFF6EA"/>
<ellipse cx="64" cy="74" rx="7" ry="5" fill="#2B2030"/>
<circle cx="50" cy="60" r="5" fill="#2B2030"/><circle cx="78" cy="60" r="5" fill="#2B2030"/>
<circle cx="52" cy="58" r="1.8" fill="#fff"/><circle cx="80" cy="58" r="1.8" fill="#fff"/>
<path d="M58 84 Q64 90 70 84" stroke="#2B2030" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="92" rx="5" ry="6" fill="#FF8FA3"/>`;
}

function catSvg(h: number, accent: string) {
  const fur = pick(CAT, h, 5);
  const stripe = ((h >>> 13) & 1) === 1;
  return `<ellipse cx="64" cy="152" rx="30" ry="6" fill="#000" opacity="0.12"/>
<path d="M96 128 Q122 110 110 86" stroke="${fur}" stroke-width="10" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="124" rx="30" ry="26" fill="${fur}" stroke="#00000022"/>
<rect x="44" y="98" width="40" height="7" rx="3.5" fill="${accent}"/><circle cx="64" cy="108" r="4" fill="#FFDC96"/>
<path d="M32 42 L36 10 L58 32 Z" fill="${fur}" stroke="#00000022"/><path d="M96 42 L92 10 L70 32 Z" fill="${fur}" stroke="#00000022"/>
<path d="M38 36 L40 18 L52 31 Z" fill="#FFB7C5"/><path d="M90 36 L88 18 L76 31 Z" fill="#FFB7C5"/>
<circle cx="64" cy="62" r="34" fill="${fur}" stroke="#00000022"/>
${stripe ? `<path d="M54 30 L56 42 M64 28 L64 42 M74 30 L72 42" stroke="#00000033" stroke-width="4" stroke-linecap="round"/>` : ''}
<ellipse cx="50" cy="62" rx="6" ry="8" fill="#3E7D3E"/><ellipse cx="78" cy="62" rx="6" ry="8" fill="#3E7D3E"/>
<ellipse cx="50" cy="63" rx="2.5" ry="6" fill="#1E1B1A"/><ellipse cx="78" cy="63" rx="2.5" ry="6" fill="#1E1B1A"/>
<path d="M60 74 L68 74 L64 79 Z" fill="#FF8FA3"/>
<path d="M64 79 Q58 86 54 82 M64 79 Q70 86 74 82" stroke="#2B2030" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M30 74 L46 76 M30 82 L46 80 M98 74 L82 76 M98 82 L82 80" stroke="#2B2030" stroke-width="1.5" opacity="0.6"/>`;
}

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
