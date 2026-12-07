/**
 * Generic placeholder characters (DEV-014 amended; FIX-06 semi-realistic style), generated from a character record.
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

type PlaceholderInput = Pick<Character, 'id' | 'name' | 'species' | 'color'> & { isHero?: boolean; look?: Partial<Character['look']> };

const PANTS = ['#3E5A80', '#2F3B4C', '#5B4636', '#4A4E57', '#6B7A8F'];

/** Mix two #RRGGBB colours (t = 0 → a, 1 → b). */
function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const light = (c: string, t = 0.25) => mix(c, '#FFFFFF', t);
const dark = (c: string, t = 0.25) => mix(c, '#000000', t);


/**
 * Where the face sits in the 128×160 figure (FIX-06 realistic style). An uploaded photo/portrait is drawn
 * as a circle here, so real faces fit the bodies. Used by the engine (×2) and the finale figure.
 */
export function headCircle(species: string) {
  if (species === 'dog') return { x: 64, y: 50, r: 27 };
  if (species === 'cat') return { x: 64, y: 54, r: 25 };
  return { x: 64, y: 34, r: 24 };
}

/** Full-body figure, 128×160 viewBox, natural proportions with soft shading, transparent background. */
export function placeholderSpriteSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const id = 'q' + h.toString(36);
  let body: string;
  if (c.species === 'dog') body = dogSvg(h, accent, id, c.look);
  else if (c.species === 'cat') body = catSvg(h, accent, id, c.look);
  else body = humanSvg(h, accent, !!c.isHero, id, c.look);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 160" width="128" height="160"><defs>${outline(id)}</defs><g filter="url(#${id}ol)">${body}</g></svg>`;
}

/** FIX-13: clean dark cartoon outline around the whole figure. */
function outline(id: string) {
  return `<filter id="${id}ol" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="d"/><feFlood flood-color="#2A1E2E"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

/** Round head-and-shoulders portrait with name banner, 256×256. */
export function placeholderPortraitSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const id = 'p' + h.toString(36);
  const inner = c.species === 'dog' ? dogSvg(h, accent, id, c.look) : c.species === 'cat' ? catSvg(h, accent, id, c.look) : humanSvg(h, accent, !!c.isHero, id, c.look);
  const hc = headCircle(c.species);
  const s = 77 / hc.r;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><clipPath id="${id}clip"><circle cx="128" cy="118" r="104"/></clipPath>
<radialGradient id="${id}bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${light(accent, 0.55)}"/><stop offset="1" stop-color="${dark(accent, 0.1)}"/></radialGradient></defs>
<circle cx="128" cy="118" r="108" fill="#FFFFFF"/><circle cx="128" cy="118" r="104" fill="url(#${id}bg)"/>
${outline(id)}<g clip-path="url(#${id}clip)"><g filter="url(#${id}ol)"><g transform="translate(${128 - hc.x * s},${118 - hc.y * s}) scale(${s})">${inner}</g></g></g>
<rect x="38" y="206" width="180" height="38" rx="19" fill="#29213F"/>
<text x="128" y="231" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFDC96" text-anchor="middle">${escapeXml(c.name.slice(0, 16))}</text>
</svg>`;
}

/** FIX-10 glossy 3D look: every rounded form is lit from the upper left, with a soft specular highlight. */
function sphere(id: string, name: string, c: string) {
  // FIX-13 cel shading: flat base colour with one crisp, cooler shadow band (light from the upper left) and a thin lit rim
  const sh = mix(dark(c, 0.3), '#3A2A6A', 0.12);
  return `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="24" y1="0" x2="104" y2="0"><stop offset="0" stop-color="${light(c, 0.18)}"/><stop offset="0.24" stop-color="${light(c, 0.18)}"/><stop offset="0.24" stop-color="${c}"/><stop offset="0.62" stop-color="${c}"/><stop offset="0.86" stop-color="${sh}"/><stop offset="1" stop-color="${sh}"/></linearGradient>`;
}
function soft(id: string) {
  return `<filter id="${id}sf" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter><filter id="${id}sf2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>`;
}
/** FIX-11: boost a colour's saturation (and a touch of brightness) so clothes and coats read vivid. */
function vivid(c: string, amt = 0.25, maxL = 1) {
  const n = parseInt(c.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return c;
  const d = mx - mn;
  if (d < 0.08) return c; // near-greys and creams stay as they are
  let sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let hue = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue /= 6;
  sat = Math.min(1, sat + amt * (1 - sat) * 0.9);
  // pastel clothes → a deeper version of the same colour (whites and greys stay as they are)
  const L = d > 0.18 ? Math.min(l, maxL) : l;
  const q = L < 0.5 ? L * (1 + sat) : L + sat - L * sat, p = 2 * L - q;
  const f = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  [r, g, b] = [f(hue + 1 / 3), f(hue), f(hue - 1 / 3)];
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
}

/** FIX-13 cartoon eye: large outlined oval, big iris and pupil, bright catch-light; mirrored left/right. */
function eyeReal(id: string, cx: number, cy: number, lash: boolean, side: -1 | 1) {
  const o = side;
  return `<ellipse cx="${cx}" cy="${cy}" rx="3.5" ry="4.4" fill="#FFFFFF" stroke="#2A1E2E" stroke-width="0.7"/>
<ellipse cx="${cx + o * 0.3}" cy="${cy + 0.5}" rx="2.5" ry="3.3" fill="url(#${id}ir)"/>
<ellipse cx="${cx + o * 0.3}" cy="${cy + 0.7}" rx="1.3" ry="1.9" fill="#120C10"/>
<ellipse cx="${cx + o * 0.3 + 0.9}" cy="${cy - 0.8}" rx="0.9" ry="1.1" fill="#FFFFFF"/>
<path d="M${cx - 3.8} ${cy - 1.8} Q${cx} ${cy - 5.6} ${cx + 3.8} ${cy - 1.8}" stroke="#2A1E2E" stroke-width="1.3" fill="none" stroke-linecap="round"/>
${lash ? `<path d="M${cx + o * 3.4} ${cy - 2.6} L${cx + o * 5} ${cy - 3.8}" stroke="#2A1E2E" stroke-width="0.9" stroke-linecap="round"/>` : ''}`;
}

/** FIX-11: realistic proportions (about 4 heads tall), symmetrical front pose, vivid colours. */
function humanSvg(h: number, accent0: string, hero: boolean, id: string, look: Partial<Character['look']> = {}) {
  const skin = look.skin ?? pick(SKIN, h, 5);
  const hair = look.hair ?? pick(HAIR, h, 7);
  const iris = look.eyes ?? pick(['#6B4423', '#3F7FBF', '#4E8A4A', '#8A5A2B', '#5B6B8C'], h, 15);
  const accent = vivid(accent0, 0.6, 0.6);
  const pants = vivid(pick(PANTS, h, 17), 0.5, 0.5);
  const lip = mix(dark(skin, 0.25), '#C8505E', 0.55);
  const curly = look.hairStyle === 'curly' || look.hairStyle === 'longCurly';
  const long = look.hairStyle === 'long' || look.hairStyle === 'longCurly' ? true : look.hairStyle === 'short' || curly ? false : hero || ((h >>> 9) & 1) === 1;
  const skirt = !hero && long && ((h >>> 19) & 1) === 1;
  const sym = (pts: number[][], f: (x: number, y: number, r: number) => string) =>
    pts.map(([dx, y, r]) => (dx === 0 ? f(64, y, r) : f(64 - dx, y, r) + f(64 + dx, y, r))).join('');
  const curl = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}ha)" stroke="${dark(hair, 0.45)}" stroke-width="0.7"/><path d="M${x - r * 0.5} ${y - r * 0.35} Q${x} ${y - r * 0.75} ${x + r * 0.45} ${y - r * 0.4}" stroke="${light(hair, 0.35)}" stroke-width="0.8" fill="none"/>`;
  const curlsBack = curly ? sym([[0, 3, 8.5], [10, 4.5, 8.5], [18, 9.5, 8], [24, 17, 7.5], [26, 26, 7], [25, 35, 6.5]], curl) : '';
  const curlsFront = curly ? sym([[0, 9.5, 5.5], [8, 10, 5.5], [14.5, 12.5, 5], [18.5, 18.5, 4.5]], curl) : '';
  const defs = `<defs>${soft(id)}
${sphere(id, 'sk', skin)}${sphere(id, 'sh', accent)}${sphere(id, 'pa', pants)}${sphere(id, 'ha', hair)}${sphere(id, 'bo', '#4A2E20')}${sphere(id, 'go', '#F5C84A')}${sphere(id, 'ge', '#E8336F')}
<linearGradient id="${id}fa" gradientUnits="userSpaceOnUse" x1="48" y1="0" x2="80" y2="0"><stop offset="0" stop-color="${skin}"/><stop offset="0.8" stop-color="${skin}"/><stop offset="0.8" stop-color="${mix(dark(skin, 0.16), '#7A4A6A', 0.12)}"/><stop offset="1" stop-color="${mix(dark(skin, 0.16), '#7A4A6A', 0.12)}"/></linearGradient>
<linearGradient id="${id}ir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(iris, 0.35)}"/><stop offset="0.45" stop-color="${iris}"/><stop offset="1" stop-color="${light(iris, 0.35)}"/></linearGradient>
<linearGradient id="${id}ew" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8D2D6"/><stop offset="0.45" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F2EDEF"/></linearGradient>
</defs>`;
  const spec = (_x: number, _y: number, _rx: number, _ry: number, _o = 0.4) => ''; // FIX-13 cel look: no glossy blobs
  let lower: string;
  if (hero) {
    lower = `<path d="M49 90 Q64 86 79 90 Q90 118 95 147 Q64 155 33 147 Q38 118 49 90 Z" fill="url(#${id}sh)"/>
<path d="M58 94 Q55 120 51 148 M70 94 Q73 120 77 148 M64 93 L64 150" stroke="${dark(accent, 0.3)}" stroke-width="1" fill="none" opacity="0.45" filter="url(#${id}sf)"/>
${spec(54, 112, 3, 14, 0.3)}${spec(74, 112, 3, 14, 0.18)}
<path d="M34 143 Q64 151 94 143 L95 148 Q64 156 33 148 Z" fill="url(#${id}go)"/>
<ellipse cx="57" cy="151.5" rx="6" ry="3.6" fill="url(#${id}ge)"/><ellipse cx="71" cy="151.5" rx="6" ry="3.6" fill="url(#${id}ge)"/>`;
  } else {
    const legs = skirt
      ? `<rect x="54" y="116" width="8" height="30" rx="4" fill="url(#${id}sk)"/><rect x="66" y="116" width="8" height="30" rx="4" fill="url(#${id}sk)"/>`
      : `<rect x="52" y="96" width="11" height="50" rx="5" fill="url(#${id}pa)"/><rect x="65" y="96" width="11" height="50" rx="5" fill="url(#${id}pa)"/>
<path d="M64 99 L64 140" stroke="${dark(pants, 0.35)}" stroke-width="1" opacity="0.4"/>`;
    lower = `${legs}
${skirt ? `<path d="M47 95 L81 95 Q88 110 89 120 Q64 125 39 120 Q40 110 47 95 Z" fill="url(#${id}pa)"/>${spec(52, 106, 2.5, 6, 0.3)}${spec(76, 106, 2.5, 6, 0.18)}` : ''}
<ellipse cx="57" cy="148" rx="7.5" ry="4.5" fill="url(#${id}bo)"/><ellipse cx="71" cy="148" rx="7.5" ry="4.5" fill="url(#${id}bo)"/>
${spec(55, 146.3, 2.5, 1.2, 0.5)}${spec(69, 146.3, 2.5, 1.2, 0.5)}`;
  }
  const hairBack = long
    ? `<path d="M47.5 18 Q43 46 46 74 Q50.5 79 55.5 73 Q55 56 56.5 42 Z" fill="url(#${id}ha)"/><path d="M80.5 18 Q85 46 82 74 Q77.5 79 72.5 73 Q73 56 71.5 42 Z" fill="url(#${id}ha)"/>
<path d="M49.5 40 Q48.5 56 50 70 M78.5 40 Q79.5 56 78 70" stroke="#FFFFFF" stroke-width="1" fill="none" opacity="0.18"/>`
    : '';
  const tiara = hero
    ? `<ellipse cx="64" cy="7" rx="13" ry="6" fill="#FFF3B0" opacity="0.5" filter="url(#${id}sf2)"/>
<path d="M52.5 13 L55 4.5 L59.3 9.5 L64 1 L68.7 9.5 L73 4.5 L75.5 13 Q64 10 52.5 13 Z" fill="url(#${id}go)" stroke="#9A7422" stroke-width="0.5"/>
<circle cx="64" cy="8.6" r="1.9" fill="url(#${id}ge)"/><circle cx="63.4" cy="8" r="0.6" fill="#FFFFFF"/><circle cx="56" cy="9.8" r="0.9" fill="#7FD3FF"/><circle cx="72" cy="9.8" r="0.9" fill="#7FD3FF"/>`
    : '';
  const belt = hero
    ? `<path d="M48 88 Q64 93 80 88 L80 92 Q64 97 48 92 Z" fill="url(#${id}go)"/><circle cx="64" cy="93" r="2.4" fill="url(#${id}ge)"/>
<path d="M54 52 Q64 60 74 52" stroke="url(#${id}go)" stroke-width="1.6" fill="none"/>`
    : `<path d="M46 93 Q64 97 82 93 L82 98 Q64 102 46 98 Z" fill="#3A2418"/><rect x="60.5" y="94.5" width="7" height="5.5" rx="1.2" fill="none" stroke="#F2C14E" stroke-width="1.3"/>`;
  return `${defs}
<ellipse cx="64" cy="153" rx="24" ry="4.5" fill="#000" opacity="0.28" filter="url(#${id}sf)"/>
<g transform="translate(0 12) translate(64 46) scale(1.25) translate(-64 -46)">${curlsBack}</g>
<g transform="translate(0 18.6) scale(1 0.88)">${lower}
<rect x="37.5" y="76" width="7" height="20" rx="3.5" fill="url(#${id}sk)"/><rect x="83.5" y="76" width="7" height="20" rx="3.5" fill="url(#${id}sk)"/>
<ellipse cx="41" cy="98" rx="3.8" ry="4.8" fill="url(#${id}sk)"/><ellipse cx="87" cy="98" rx="3.8" ry="4.8" fill="url(#${id}sk)"/>
<path d="M45 60 Q45 52 53 51 L75 51 Q83 52 83 60 L82 96 Q64 100 46 96 Z" fill="url(#${id}sh)"/>
<rect x="36.5" y="53" width="9" height="28" rx="4.5" fill="url(#${id}sh)"/><rect x="82.5" y="53" width="9" height="28" rx="4.5" fill="url(#${id}sh)"/>
<path d="M53 51 Q64 58 75 51" stroke="${dark(accent, 0.3)}" stroke-width="1.2" fill="none" opacity="0.6"/>
${spec(52, 64, 3, 8, 0.35)}${spec(76, 64, 3, 8, 0.15)}
${belt}
<rect x="58" y="38" width="12" height="15" rx="4" fill="url(#${id}sk)"/>
<ellipse cx="64" cy="45" rx="7" ry="3" fill="${dark(skin, 0.35)}" opacity="0.45" filter="url(#${id}sf)"/>
${look.pearls ? Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return `<circle cx="${(64 - Math.cos(t) * 8.5).toFixed(1)}" cy="${(51 + Math.sin(t) * 6).toFixed(1)}" r="1.15" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.3"/>`; }).join('') : ''}</g>
<g transform="translate(0 12) translate(64 46) scale(1.25) translate(-64 -46)">${hairBack}
${curly ? '' : `<ellipse cx="64" cy="19" rx="18.5" ry="15.5" fill="url(#${id}ha)"/>`}
<ellipse cx="47.6" cy="28" rx="2.8" ry="4.5" fill="url(#${id}sk)"/><ellipse cx="80.4" cy="28" rx="2.8" ry="4.5" fill="url(#${id}sk)"/>
<path d="M48 24 Q48 7.5 64 7.5 Q80 7.5 80 24 Q80 37 73 43.5 Q64 49 55 43.5 Q48 37 48 24 Z" fill="url(#${id}fa)"/>
<ellipse cx="53.5" cy="34.5" rx="3.4" ry="2" fill="#FF5C7A" opacity="0.22" filter="url(#${id}sf)"/><ellipse cx="74.5" cy="34.5" rx="3.4" ry="2" fill="#FF5C7A" opacity="0.22" filter="url(#${id}sf)"/>
${eyeReal(id, 57.2, 27.5, long, -1)}
${eyeReal(id, 70.8, 27.5, long, 1)}
<path d="M53 20.6 Q57.3 18.4 61.6 20 M66.4 20 Q70.7 18.4 75 20.6" stroke="${dark(hair, 0.1)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M63.2 31.5 Q64 33.6 65.4 33" stroke="${dark(skin, 0.4)}" stroke-width="0.8" fill="none" stroke-linecap="round"/>
<path d="M60 37.6 Q64 41.2 68 37.6 Q64 38.6 60 37.6 Z" fill="#8A2A3A" stroke="#2A1E2E" stroke-width="0.5"/>
<path d="M61.3 38.4 Q64 39.4 66.7 38.4" stroke="${lip}" stroke-width="0.8" fill="none" opacity="0.8"/>
${curly ? curlsFront : `<path d="M46.5 30 Q44 3.5 64 3 Q84 3.5 81.5 30 Q80 19 73.5 15 Q68 15.2 64 12.2 Q60 15.2 54.5 15 Q48 19 46.5 30 Z" fill="url(#${id}ha)"/>
<path d="M53 11 Q58 7.6 62 8.4 M66 8.4 Q70 7.6 75 11" stroke="#FFFFFF" stroke-width="1.6" fill="none" opacity="0.35" stroke-linecap="round" filter="url(#${id}sf)"/>`}
${look.earrings ? `<circle cx="47.6" cy="34" r="1.7" fill="none" stroke="url(#${id}go)" stroke-width="0.9"/><circle cx="80.4" cy="34" r="1.7" fill="none" stroke="url(#${id}go)" stroke-width="0.9"/>` : ''}
${look.pearls ? `<circle cx="47.6" cy="32.6" r="0.8" fill="#E9C770"/><ellipse cx="47.6" cy="35" rx="1.5" ry="1.9" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.3"/><circle cx="80.4" cy="32.6" r="0.8" fill="#E9C770"/><ellipse cx="80.4" cy="35" rx="1.5" ry="1.9" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.3"/>` : ''}
${look.facialHair ? `<path d="M59.3 36.8 Q64 34.8 68.7 36.8 Q64 36.3 59.3 36.8 Z" fill="${hair}" opacity="0.9"/><path d="M61.4 42.6 Q64 46 66.6 42.6 Q64 43.6 61.4 42.6 Z" fill="${hair}" opacity="0.85"/>` : ''}
${look.glasses ? `<g fill="#FFFFFF" fill-opacity="0.12" stroke="#2A2024" stroke-width="0.95"><rect x="52.4" y="23.4" width="10.4" height="7.4" rx="2.4"/><rect x="65.2" y="23.4" width="10.4" height="7.4" rx="2.4"/></g><path d="M62.8 26 Q64 25 65.2 26 M52.4 26 L48.5 25.4 M75.6 26 L79.5 25.4" stroke="#2A2024" stroke-width="0.9" fill="none"/><path d="M54 25 L56 24 M66.8 25 L68.8 24" stroke="#FFFFFF" stroke-width="0.7" opacity="0.7"/>` : ''}
${look.hairClip ? `<circle cx="52.5" cy="15" r="1.5" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.3"/><circle cx="75.5" cy="15" r="1.5" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.3"/>` : ''}
${tiara}</g>`;
}

/** For pets the Appearance colours mean: skin = fur, hair = ears / markings, eyes = eyes. */
function dogSvg(h: number, accent: string, id: string, look: Partial<Character['look']> = {}) {
  const fur = vivid(look.skin ?? pick(DOG, h, 5), 0.15);
  const ear = vivid(look.hair ?? pick(DOG, h, 11), 0.15);
  const lum = (c: string) => 0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16);
  // patch over one eye: automatic dogs by chance; set looks when the markings colour clearly differs from the coat
  // light coat + clearly different markings → patch over one eye; darker markings on a mid/dark coat → dark muzzle (shepherd-type mask)
  const spot = look.skin ? !!look.hair && lum(look.skin) > 200 && Math.abs(lum(look.skin) - lum(look.hair)) > 60 : ((h >>> 13) & 1) === 1;
  const masked = !!look.skin && !!look.hair && lum(look.skin) <= 200 && lum(look.hair) < lum(look.skin) - 40;
  const chest = light(fur, fur === '#000000' || parseInt(fur.slice(1, 3), 16) < 80 ? 0.32 : 0.5);
  const eyeC = look.eyes ?? '#2A1810';
  const spec = (_x: number, _y: number, _rx: number, _ry: number, _o = 0.45) => ''; // FIX-13 cel look: no glossy blobs
  return `<defs>${soft(id)}${sphere(id, 'fu', fur)}${sphere(id, 'ea', dark(ear, 0.05))}${sphere(id, 'ch', chest)}${sphere(id, 'mu', masked ? mix(ear, fur, 0.25) : chest)}${sphere(id, 'co', accent)}${sphere(id, 'go', '#F2C14E')}
<radialGradient id="${id}ey" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="${light(eyeC, 0.35)}"/><stop offset="0.6" stop-color="${eyeC}"/><stop offset="1" stop-color="#0D0806"/></radialGradient>
<radialGradient id="${id}no" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#6B5A60"/><stop offset="1" stop-color="#120C0E"/></radialGradient></defs>
<ellipse cx="64" cy="154" rx="34" ry="5.5" fill="#000" opacity="0.25" filter="url(#${id}sf)"/>
<path d="M88 132 Q110 124 106 100" stroke="url(#${id}fu)" stroke-width="9" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="82" rx="19" ry="16" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="114" rx="27" ry="35" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="114" rx="14" ry="24" fill="url(#${id}ch)"/>
<rect x="49" y="122" width="11" height="28" rx="5.5" fill="url(#${id}fu)"/><rect x="68" y="122" width="11" height="28" rx="5.5" fill="url(#${id}fu)"/>
<ellipse cx="54.5" cy="149" rx="8" ry="5" fill="url(#${id}ch)"/><ellipse cx="73.5" cy="149" rx="8" ry="5" fill="url(#${id}ch)"/>
${spec(50, 108, 4, 8, 0.3)}
<path d="M44 90 Q64 98 84 90 L84 96 Q64 104 44 96 Z" fill="url(#${id}co)"/><circle cx="64" cy="102" r="4.2" fill="url(#${id}go)"/>
<ellipse cx="64" cy="90" rx="20" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf2)"/>
<ellipse cx="64" cy="50" rx="30" ry="27" fill="url(#${id}fu)"/>
${spot ? `<ellipse cx="51" cy="43" rx="10.5" ry="10" fill="${ear}" opacity="0.88"/><ellipse cx="77" cy="43" rx="10.5" ry="10" fill="${ear}" opacity="0.88"/>` : ''}
${look.hairStyle === 'short'
  ? `<path d="M38 40 Q30 14 36 4 Q50 14 56 28 Z" fill="url(#${id}ea)"/><path d="M90 40 Q98 14 92 4 Q78 14 72 28 Z" fill="url(#${id}ea)"/><path d="M40 34 Q36 18 38 12 Q47 19 51 28 Z" fill="${light(ear, 0.35)}" opacity="0.7"/><path d="M88 34 Q92 18 90 12 Q81 19 77 28 Z" fill="${light(ear, 0.35)}" opacity="0.7"/>`
  : `<path d="M38 34 Q22 36 24 68 Q30 78 40 64 Q42 48 38 34 Z" fill="url(#${id}ea)"/><path d="M90 34 Q106 36 104 68 Q98 78 88 64 Q86 48 90 34 Z" fill="url(#${id}ea)"/>`}
<ellipse cx="64" cy="63" rx="15" ry="11" fill="url(#${id}mu)"/>
<ellipse cx="51" cy="46" rx="5.6" ry="6.4" fill="url(#${id}ey)"/><ellipse cx="77" cy="46" rx="5.6" ry="6.4" fill="url(#${id}ey)"/>
<circle cx="53" cy="43.6" r="2" fill="#FFFFFF"/><circle cx="79" cy="43.6" r="2" fill="#FFFFFF"/><circle cx="49.6" cy="49" r="0.9" fill="#FFFFFF" opacity="0.85"/><circle cx="75.6" cy="49" r="0.9" fill="#FFFFFF" opacity="0.85"/>
<ellipse cx="64" cy="57" rx="6.4" ry="4.6" fill="url(#${id}no)"/><ellipse cx="62.4" cy="55.6" rx="2" ry="1.1" fill="#FFFFFF" opacity="0.75"/>
<path d="M64 61.5 L64 65 M56.5 65.5 Q60 70 64 65.5 Q68 70 71.5 65.5" stroke="#2B1A1E" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<path d="M60.6 68 Q64 76 67.4 68 Z" fill="#F07890"/>
${spec(50, 34, 9, 4, 0.35)}`;
}

function catSvg(h: number, accent: string, id: string, look: Partial<Character['look']> = {}) {
  // Cats: skin = coat, hair = chest/muzzle/paws (white for a tuxedo) or face & ears for 'curly' (pointed);
  // pattern via hairStyle: long = tabby stripes, short = plain, curly = pointed (darker face mask and ears).
  const fur = vivid(look.skin ?? pick(CAT, h, 5), 0.15);
  const pattern = look.hairStyle ?? 'auto';
  const stripe = pattern === 'long' || (pattern === 'auto' && ((h >>> 13) & 1) === 1);
  const pointed = pattern === 'curly';
  const chestC = !pointed && look.hair ? look.hair : light(fur, 0.45);
  const point = look.hair ?? dark(fur, 0.4);
  const spec = (_x: number, _y: number, _rx: number, _ry: number, _o = 0.45) => ''; // FIX-13 cel look: no glossy blobs
  return `<defs>${soft(id)}${sphere(id, 'fu', fur)}${sphere(id, 'ch', chestC)}${sphere(id, 'pt', point)}${sphere(id, 'co', accent)}${sphere(id, 'go', '#F2C14E')}${sphere(id, 'pk', '#F2A7B5')}
<radialGradient id="${id}ce" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="#E4FF9E"/><stop offset="0.55" stop-color="#7DBA3E"/><stop offset="1" stop-color="#2E5A16"/></radialGradient></defs>
<ellipse cx="64" cy="154" rx="30" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf)"/>
<path d="M84 146 Q112 142 108 110 Q106 100 99 102" stroke="url(#${id}fu)" stroke-width="8" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="86" rx="16" ry="14" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="118" rx="23" ry="32" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="118" rx="11" ry="22" fill="url(#${id}ch)"/>
${pointed ? `<ellipse cx="47" cy="104" rx="8" ry="12" fill="url(#${id}pt)" opacity="0.9"/><ellipse cx="81" cy="104" rx="8" ry="12" fill="url(#${id}pt)" opacity="0.9"/><ellipse cx="48" cy="128" rx="6" ry="8" fill="#7A7068" opacity="0.7"/><ellipse cx="80" cy="128" rx="6" ry="8" fill="#7A7068" opacity="0.7"/>` : ''}
${stripe ? `<path d="M42 106 Q47 108 50 104 M41 116 Q47 118 51 114 M42 126 Q47 128 51 124 M86 106 Q81 108 78 104 M87 116 Q81 118 77 114 M86 126 Q81 128 77 124" stroke="${dark(fur, 0.35)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}
<rect x="53" y="128" width="9" height="22" rx="4.5" fill="url(#${id}fu)"/><rect x="66" y="128" width="9" height="22" rx="4.5" fill="url(#${id}fu)"/>
<ellipse cx="57.5" cy="149.5" rx="6.5" ry="4" fill="url(#${id}ch)"/><ellipse cx="70.5" cy="149.5" rx="6.5" ry="4" fill="url(#${id}ch)"/>
<path d="M48 93 Q64 99 80 93 L80 98 Q64 104 48 98 Z" fill="url(#${id}co)"/><circle cx="64" cy="103" r="3.6" fill="url(#${id}go)"/>
<ellipse cx="64" cy="94" rx="18" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf2)"/>
<path d="M39 48 Q38 22 44 18 Q52 24 60 34 Z" fill="url(#${id}${pointed ? 'pt' : 'fu'})"/><path d="M89 48 Q90 22 84 18 Q76 24 68 34 Z" fill="url(#${id}${pointed ? 'pt' : 'fu'})"/>
<path d="M43 42 Q43 28 46 25 Q51 29 55 35 Z" fill="url(#${id}pk)"/><path d="M85 42 Q85 28 82 25 Q77 29 73 35 Z" fill="url(#${id}pk)"/>
<ellipse cx="64" cy="54" rx="27" ry="24" fill="url(#${id}fu)"/>
${stripe ? `<path d="M56 33 L58 42 M64 31 L64 42 M72 33 L70 42 M38 52 L46 53 M38 58 L45 57 M90 52 L82 53 M90 58 L83 57" stroke="${dark(fur, 0.35)}" stroke-width="2.6" stroke-linecap="round"/>` : ''}
${pointed ? `<path d="M61 32 Q48 32 41 42 Q40 52 47 56 Q54 48 61 46 Z" fill="url(#${id}pt)" opacity="0.9"/><path d="M67 32 Q80 32 87 42 Q88 52 81 56 Q74 48 67 46 Z" fill="url(#${id}pt)" opacity="0.9"/>` : ''}
<ellipse cx="64" cy="64" rx="12" ry="8" fill="url(#${id}ch)"/>
<path d="M45 52 Q52 42 59 52 Q52 60 45 52 Z" fill="url(#${id}ce)"/><path d="M69 52 Q76 42 83 52 Q76 60 69 52 Z" fill="url(#${id}ce)"/>
<ellipse cx="52" cy="52" rx="1.6" ry="5" fill="#0D0A0C"/><ellipse cx="76" cy="52" rx="1.6" ry="5" fill="#0D0A0C"/>
<circle cx="54.2" cy="49.4" r="1.6" fill="#FFFFFF"/><circle cx="78.2" cy="49.4" r="1.6" fill="#FFFFFF"/>
<path d="M45 52 Q52 42 59 52 M69 52 Q76 42 83 52" stroke="#1E1416" stroke-width="1.5" fill="none"/>
<ellipse cx="64" cy="60.5" rx="3" ry="2.2" fill="url(#${id}pk)"/>
<path d="M64 62.5 Q61 66.5 57.5 65 M64 62.5 Q67 66.5 70.5 65" stroke="#2B1A1E" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<path d="M40 60 L54 62 M40 65 L54 64 M88 60 L74 62 M88 65 L74 64" stroke="#FFFFFF" stroke-width="0.9" opacity="0.85"/>
${spec(52, 38, 8, 3.5, 0.35)}`;
}

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
