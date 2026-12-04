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
  return { x: 64, y: 44, r: 28 };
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 160" width="128" height="160">${body}</svg>`;
}

/** Round head-and-shoulders portrait with name banner, 256×256. */
export function placeholderPortraitSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const id = 'p' + h.toString(36);
  const inner = c.species === 'dog' ? dogSvg(h, accent, id, c.look) : c.species === 'cat' ? catSvg(h, accent, id, c.look) : humanSvg(h, accent, !!c.isHero, id, c.look);
  const hc = headCircle(c.species);
  const s = 2.75;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><clipPath id="${id}clip"><circle cx="128" cy="118" r="104"/></clipPath>
<radialGradient id="${id}bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${light(accent, 0.55)}"/><stop offset="1" stop-color="${dark(accent, 0.1)}"/></radialGradient></defs>
<circle cx="128" cy="118" r="108" fill="#FFFFFF"/><circle cx="128" cy="118" r="104" fill="url(#${id}bg)"/>
<g clip-path="url(#${id}clip)"><g transform="translate(${128 - hc.x * s},${118 - hc.y * s}) scale(${s})">${inner}</g></g>
<rect x="38" y="206" width="180" height="38" rx="19" fill="#29213F"/>
<text x="128" y="231" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFDC96" text-anchor="middle">${escapeXml(c.name.slice(0, 16))}</text>
</svg>`;
}

/** FIX-10 glossy 3D look: every rounded form is lit from the upper left, with a soft specular highlight. */
function sphere(id: string, name: string, c: string) {
  return `<radialGradient id="${id}${name}" cx="36%" cy="28%" r="78%"><stop offset="0" stop-color="${light(c, 0.5)}"/><stop offset="0.3" stop-color="${light(c, 0.14)}"/><stop offset="0.75" stop-color="${c}"/><stop offset="1" stop-color="${dark(c, 0.38)}"/></radialGradient>`;
}
function soft(id: string) {
  return `<filter id="${id}sf" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter><filter id="${id}sf2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>`;
}
/** Big glossy eye: white with lid shadow, deep iris, pupil, two reflections, thick upper lid. */
function eye3d(id: string, cx: number, cy: number, iris: string, lash: boolean, flip: boolean) {
  const o = flip ? -1 : 1;
  return `<ellipse cx="${cx}" cy="${cy}" rx="6.6" ry="8" fill="url(#${id}ew)"/>
<ellipse cx="${cx}" cy="${cy + 1.3}" rx="4.7" ry="5.7" fill="url(#${id}ir)"/>
<ellipse cx="${cx}" cy="${cy + 1.6}" rx="2.3" ry="3" fill="#0D0A0C"/>
<ellipse cx="${cx}" cy="${cy + 4.6}" rx="3" ry="1.4" fill="${light(iris, 0.55)}" opacity="0.55"/>
<circle cx="${cx + 1.9}" cy="${cy - 1.6}" r="1.8" fill="#FFFFFF"/><circle cx="${cx - 1.7}" cy="${cy + 3}" r="0.8" fill="#FFFFFF" opacity="0.85"/>
<path d="M${cx - 6.9} ${cy - 1} Q${cx} ${cy - 10.4} ${cx + 6.9} ${cy - 1}" stroke="#1E1416" stroke-width="1.9" fill="none" stroke-linecap="round"/>
${lash ? `<path d="M${cx + o * 6.4} ${cy - 2.6} L${cx + o * 8.8} ${cy - 4.8} M${cx + o * 5} ${cy - 5.2} L${cx + o * 6.6} ${cy - 7.8}" stroke="#1E1416" stroke-width="1.1" stroke-linecap="round"/>` : ''}`;
}

function humanSvg(h: number, accent: string, hero: boolean, id: string, look: Partial<Character['look']> = {}) {
  const skin = look.skin ?? pick(SKIN, h, 5);
  const hair = look.hair ?? pick(HAIR, h, 7);
  const iris = look.eyes ?? pick(['#6B4423', '#3F7FBF', '#4E8A4A', '#8A5A2B', '#5B6B8C'], h, 15);
  const pants = pick(PANTS, h, 17);
  const curly = look.hairStyle === 'curly' || look.hairStyle === 'longCurly';
  const long = look.hairStyle === 'long' || look.hairStyle === 'longCurly' ? true : look.hairStyle === 'short' || curly ? false : hero || ((h >>> 9) & 1) === 1;
  // big curly hair: a cloud of glossy curls around the head (behind), plus curls over the forehead (front)
  const curl = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}ha)"/>`;
  const curlsBack = curly
    ? [[30, 30, 12], [26, 48, 11], [30, 64, 10], [98, 30, 12], [102, 48, 11], [98, 64, 10], [40, 14, 13], [56, 6, 13], [72, 6, 13], [88, 14, 13], [64, 2, 11]].map(([x, y, r]) => curl(x, y, r)).join('')
    : '';
  const curlsFront = curly
    ? [[40, 30, 9], [50, 22, 10], [62, 20, 10], [74, 22, 10], [86, 30, 9], [36, 42, 7], [92, 42, 7]].map(([x, y, r]) => curl(x, y, r)).join('') +
      `<path d="M44 18 Q56 10 70 12" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.35" stroke-linecap="round" filter="url(#${id}sf)"/>`
    : '';
  const skirt = !hero && long && ((h >>> 19) & 1) === 1;
  const defs = `<defs>${soft(id)}
${sphere(id, 'sk', skin)}${sphere(id, 'sh', accent)}${sphere(id, 'pa', pants)}${sphere(id, 'ha', hair)}${sphere(id, 'bo', '#5A3A28')}${sphere(id, 'go', '#F2C14E')}${sphere(id, 'ge', '#E0457B')}
<radialGradient id="${id}ir" cx="50%" cy="62%" r="62%"><stop offset="0" stop-color="${light(iris, 0.6)}"/><stop offset="0.55" stop-color="${iris}"/><stop offset="1" stop-color="${dark(iris, 0.55)}"/></radialGradient>
<linearGradient id="${id}ew" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9D4DA"/><stop offset="0.35" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F4F0F2"/></linearGradient>
</defs>`;
  const spec = (x: number, y: number, rx: number, ry: number, o = 0.45) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FFFFFF" opacity="${o}" filter="url(#${id}sf)"/>`;
  let lower: string;
  if (hero) {
    lower = `<path d="M50 104 Q64 98 78 104 Q90 128 95 146 Q64 156 33 146 Q38 128 50 104 Z" fill="url(#${id}sh)"/>
<path d="M57 108 Q52 128 47 146 M71 108 Q76 128 81 146" stroke="${dark(accent, 0.28)}" stroke-width="1.2" fill="none" opacity="0.5" filter="url(#${id}sf)"/>
${spec(52, 122, 3.5, 14, 0.35)}
<path d="M34 142 Q64 152 94 142 L95 147 Q64 157 33 147 Z" fill="url(#${id}go)"/>
<ellipse cx="55" cy="151" rx="7" ry="4.2" fill="url(#${id}ge)"/><ellipse cx="73" cy="151" rx="7" ry="4.2" fill="url(#${id}ge)"/>`;
  } else {
    const legs = skirt
      ? `<rect x="53" y="118" width="9" height="26" rx="4.5" fill="url(#${id}sk)"/><rect x="66" y="118" width="9" height="26" rx="4.5" fill="url(#${id}sk)"/>`
      : `<rect x="51" y="110" width="12" height="34" rx="6" fill="url(#${id}pa)"/><rect x="65" y="110" width="12" height="34" rx="6" fill="url(#${id}pa)"/>`;
    lower = `${legs}
${skirt ? `<path d="M47 106 L81 106 Q90 118 89 126 Q64 132 39 126 Q38 118 47 106 Z" fill="url(#${id}pa)"/>${spec(50, 114, 3, 6, 0.35)}` : ''}
<ellipse cx="56" cy="147" rx="9" ry="6" fill="url(#${id}bo)"/><ellipse cx="72" cy="147" rx="9" ry="6" fill="url(#${id}bo)"/>
${spec(53, 144.5, 3, 1.6, 0.6)}${spec(69, 144.5, 3, 1.6, 0.6)}`;
  }
  const hairBack = long
    ? `<path d="M35 42 Q28 84 38 104 Q46 110 53 100 L52 64 Z" fill="url(#${id}ha)"/><path d="M93 42 Q100 84 90 104 Q82 110 75 100 L76 64 Z" fill="url(#${id}ha)"/>`
    : '';
  const tiara = hero
    ? `<circle cx="64" cy="12" r="11" fill="#FFF3B0" opacity="0.45" filter="url(#${id}sf2)"/>
<path d="M47 21 L51 9 L57 16 L64 3 L71 16 L77 9 L81 21 Q64 15 47 21 Z" fill="url(#${id}go)" stroke="#9A7422" stroke-width="0.6"/>
<circle cx="64" cy="13" r="3" fill="url(#${id}ge)"/><circle cx="63" cy="12" r="0.9" fill="#FFFFFF"/><circle cx="51" cy="12.5" r="1.4" fill="#7FD3FF"/><circle cx="77" cy="12.5" r="1.4" fill="#7FD3FF"/>`
    : '';
  const belt = hero
    ? `<path d="M48 80 Q62 92 80 104" stroke="url(#${id}go)" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="64" cy="92" r="3" fill="url(#${id}ge)"/>`
    : `<path d="M45 104 Q64 109 83 104 L83 109 Q64 114 45 109 Z" fill="#3A2418"/><rect x="60" y="104.5" width="8" height="6.5" rx="1.5" fill="none" stroke="#F2C14E" stroke-width="1.6"/>`;
  return `${defs}
<ellipse cx="64" cy="154" rx="27" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf)"/>
${hairBack}${curlsBack}
${lower}
<path d="M46 84 Q46 75 55 74 L73 74 Q82 75 82 84 L84 108 Q64 115 44 108 Z" fill="url(#${id}sh)"/>
${spec(53, 86, 4, 9)}
${belt}
${look.pearls ? Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return `<circle cx="${(64 - Math.cos(t) * 13).toFixed(1)}" cy="${(76 + Math.sin(t) * 7).toFixed(1)}" r="1.8" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.4"/>`; }).join('') : ''}
<rect x="33" y="77" width="12" height="30" rx="6" fill="url(#${id}sh)" transform="rotate(14 39 79)"/>
<rect x="83" y="77" width="12" height="30" rx="6" fill="url(#${id}sh)" transform="rotate(-14 89 79)"/>
<circle cx="35.5" cy="108" r="6" fill="url(#${id}sk)"/><circle cx="92.5" cy="108" r="6" fill="url(#${id}sk)"/>
<ellipse cx="64" cy="76" rx="19" ry="6" fill="#000000" opacity="0.3" filter="url(#${id}sf2)"/>
<circle cx="35.5" cy="47" r="6.2" fill="url(#${id}sk)"/><circle cx="92.5" cy="47" r="6.2" fill="url(#${id}sk)"/>
<ellipse cx="64" cy="44" rx="29" ry="30" fill="url(#${id}sk)"/>
<ellipse cx="47.5" cy="57.5" rx="6" ry="3.6" fill="#FF6F8A" opacity="0.4" filter="url(#${id}sf)"/><ellipse cx="80.5" cy="57.5" rx="6" ry="3.6" fill="#FF6F8A" opacity="0.4" filter="url(#${id}sf)"/>
${eye3d(id, 52.5, 47, iris, long, true)}
${eye3d(id, 75.5, 47, iris, long, false)}
<path d="M45.5 35.5 Q52 31.5 58.5 34.5 M69.5 34.5 Q76 31.5 82.5 35.5" stroke="${dark(hair, 0.1)}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="56.5" rx="3.8" ry="3" fill="${dark(skin, 0.08)}"/><ellipse cx="62.8" cy="55.4" rx="1.4" ry="0.9" fill="#FFFFFF" opacity="0.7"/>
<path d="M56.5 62.5 Q64 70.5 71.5 62.5 Q64 65.5 56.5 62.5 Z" fill="#7A2434"/><ellipse cx="64" cy="66.2" rx="3.4" ry="1.5" fill="#F28A9B"/>
${curly ? curlsFront : `<path d="M34 47 Q29 10 64 8 Q99 10 94 47 Q90 32 82 27 Q78 36 67 34 Q72 28 70 22 Q60 33 45 31 Q40 37 34 47 Z" fill="url(#${id}ha)"/>
<path d="M44 21 Q60 10 82 17" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.4" stroke-linecap="round" filter="url(#${id}sf)"/>
${spec(48, 28, 6, 3, 0.25)}`}
${look.earrings ? `<circle cx="34" cy="55.5" r="3" fill="none" stroke="url(#${id}go)" stroke-width="1.5"/><circle cx="94" cy="55.5" r="3" fill="none" stroke="url(#${id}go)" stroke-width="1.5"/>` : ''}
${look.pearls ? `<circle cx="34" cy="55" r="1.4" fill="#E9C770"/><ellipse cx="34" cy="59.5" rx="2.6" ry="3.2" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.5"/><circle cx="94" cy="55" r="1.4" fill="#E9C770"/><ellipse cx="94" cy="59.5" rx="2.6" ry="3.2" fill="#FFFDF6" stroke="#D9CDB8" stroke-width="0.5"/>` : ''}
${look.facialHair ? `<path d="M55 61.5 Q60 58.5 64 60.5 Q68 58.5 73 61.5 Q68 61 64 62.3 Q60 61 55 61.5 Z" fill="${hair}" opacity="0.85"/><path d="M60 70 Q64 74.5 68 70 Q64 72 60 70 Z" fill="${hair}" opacity="0.8"/>` : ''}
${look.glasses ? `<g fill="#FFFFFF" fill-opacity="0.12" stroke="#2A2024" stroke-width="1.8"><rect x="43" y="39" width="19" height="16" rx="6"/><rect x="66" y="39" width="19" height="16" rx="6"/></g><path d="M62 45 Q64 43 66 45 M43 44 L35 42 M85 44 L93 42" stroke="#2A2024" stroke-width="1.6" fill="none"/><path d="M46 42 L50 40" stroke="#FFFFFF" stroke-width="1.2" opacity="0.7"/><path d="M69 42 L73 40" stroke="#FFFFFF" stroke-width="1.2" opacity="0.7"/>` : ''}
${look.hairClip ? `<path d="M76 18 L88 30" stroke="#E9C770" stroke-width="2" stroke-linecap="round"/><circle cx="87" cy="29" r="3" fill="#FFFDF6"/><circle cx="86" cy="28" r="1" fill="#FFFFFF"/><circle cx="87" cy="29" r="3" fill="none" stroke="#D9CDB8" stroke-width="0.6"/>` : ''}
${tiara}`;
}

/** For pets the Appearance colours mean: skin = fur, hair = ears / markings, eyes = eyes. */
function dogSvg(h: number, accent: string, id: string, look: Partial<Character['look']> = {}) {
  const fur = look.skin ?? pick(DOG, h, 5);
  const ear = look.hair ?? pick(DOG, h, 11);
  const lum = (c: string) => 0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16);
  // patch over one eye: automatic dogs by chance; set looks when the markings colour clearly differs from the coat
  // light coat + clearly different markings → patch over one eye; darker markings on a mid/dark coat → dark muzzle (shepherd-type mask)
  const spot = look.skin ? !!look.hair && lum(look.skin) > 200 && Math.abs(lum(look.skin) - lum(look.hair)) > 60 : ((h >>> 13) & 1) === 1;
  const masked = !!look.skin && !!look.hair && lum(look.skin) <= 200 && lum(look.hair) < lum(look.skin) - 40;
  const chest = light(fur, fur === '#000000' || parseInt(fur.slice(1, 3), 16) < 80 ? 0.32 : 0.5);
  const eyeC = look.eyes ?? '#2A1810';
  const spec = (x: number, y: number, rx: number, ry: number, o = 0.45) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FFFFFF" opacity="${o}" filter="url(#${id}sf)"/>`;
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
${spot ? `<ellipse cx="77" cy="42" rx="11" ry="10" fill="${ear}" opacity="0.85"/>` : ''}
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
  const fur = look.skin ?? pick(CAT, h, 5);
  const pattern = look.hairStyle ?? 'auto';
  const stripe = pattern === 'long' || (pattern === 'auto' && ((h >>> 13) & 1) === 1);
  const pointed = pattern === 'curly';
  const chestC = !pointed && look.hair ? look.hair : light(fur, 0.45);
  const point = look.hair ?? dark(fur, 0.4);
  const spec = (x: number, y: number, rx: number, ry: number, o = 0.45) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FFFFFF" opacity="${o}" filter="url(#${id}sf)"/>`;
  return `<defs>${soft(id)}${sphere(id, 'fu', fur)}${sphere(id, 'ch', chestC)}${sphere(id, 'pt', point)}${sphere(id, 'co', accent)}${sphere(id, 'go', '#F2C14E')}${sphere(id, 'pk', '#F2A7B5')}
<radialGradient id="${id}ce" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="#E4FF9E"/><stop offset="0.55" stop-color="#7DBA3E"/><stop offset="1" stop-color="#2E5A16"/></radialGradient></defs>
<ellipse cx="64" cy="154" rx="30" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf)"/>
<path d="M84 146 Q112 142 108 110 Q106 100 99 102" stroke="url(#${id}fu)" stroke-width="8" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="86" rx="16" ry="14" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="118" rx="23" ry="32" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="118" rx="11" ry="22" fill="url(#${id}ch)"/>
${pointed ? `<ellipse cx="50" cy="104" rx="10" ry="13" fill="url(#${id}pt)" opacity="0.9"/><ellipse cx="80" cy="124" rx="9" ry="11" fill="#7A7068" opacity="0.75"/>` : ''}
${stripe ? `<path d="M42 106 Q47 108 50 104 M41 116 Q47 118 51 114 M42 126 Q47 128 51 124 M86 106 Q81 108 78 104 M87 116 Q81 118 77 114 M86 126 Q81 128 77 124" stroke="${dark(fur, 0.35)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ''}
<rect x="53" y="128" width="9" height="22" rx="4.5" fill="url(#${id}fu)"/><rect x="66" y="128" width="9" height="22" rx="4.5" fill="url(#${id}fu)"/>
<ellipse cx="57.5" cy="149.5" rx="6.5" ry="4" fill="url(#${id}ch)"/><ellipse cx="70.5" cy="149.5" rx="6.5" ry="4" fill="url(#${id}ch)"/>
<path d="M48 93 Q64 99 80 93 L80 98 Q64 104 48 98 Z" fill="url(#${id}co)"/><circle cx="64" cy="103" r="3.6" fill="url(#${id}go)"/>
<ellipse cx="64" cy="94" rx="18" ry="5" fill="#000" opacity="0.25" filter="url(#${id}sf2)"/>
<path d="M39 48 Q38 22 44 18 Q52 24 60 34 Z" fill="url(#${id}${pointed ? 'pt' : 'fu'})"/><path d="M89 48 Q90 22 84 18 Q76 24 68 34 Z" fill="url(#${id}${pointed ? 'pt' : 'fu'})"/>
<path d="M43 42 Q43 28 46 25 Q51 29 55 35 Z" fill="url(#${id}pk)"/><path d="M85 42 Q85 28 82 25 Q77 29 73 35 Z" fill="url(#${id}pk)"/>
<ellipse cx="64" cy="54" rx="27" ry="24" fill="url(#${id}fu)"/>
${stripe ? `<path d="M56 33 L58 42 M64 31 L64 42 M72 33 L70 42 M38 52 L46 53 M38 58 L45 57 M90 52 L82 53 M90 58 L83 57" stroke="${dark(fur, 0.35)}" stroke-width="2.6" stroke-linecap="round"/>` : ''}
${pointed ? `<path d="M64 34 Q50 34 42 44 Q40 56 48 62 Q56 52 64 50 Z" fill="url(#${id}pt)" opacity="0.9"/><path d="M64 34 Q76 34 84 42 Q88 50 84 56 Q74 48 64 50 Z" fill="${dark(point, 0.1)}" opacity="0.55"/>` : ''}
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
