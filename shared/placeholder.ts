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

type PlaceholderInput = Pick<Character, 'id' | 'name' | 'species' | 'color'> & { isHero?: boolean };

const PANTS = ['#3E5A80', '#2F3B4C', '#5B4636', '#4A4E57', '#6B7A8F'];
const EYES = ['#5A3A22', '#3B2A1A', '#2E4A3A', '#2B2030'];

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
  if (species === 'dog') return { x: 64, y: 60, r: 23 };
  if (species === 'cat') return { x: 64, y: 62, r: 21 };
  return { x: 64, y: 33, r: 20 };
}

/** Full-body figure, 128×160 viewBox, natural proportions with soft shading, transparent background. */
export function placeholderSpriteSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const id = 'q' + h.toString(36);
  let body: string;
  if (c.species === 'dog') body = dogSvg(h, accent, id);
  else if (c.species === 'cat') body = catSvg(h, accent, id);
  else body = humanSvg(h, accent, !!c.isHero, id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 160" width="128" height="160">${body}</svg>`;
}

/** Round head-and-shoulders portrait with name banner, 256×256. */
export function placeholderPortraitSvg(c: PlaceholderInput): string {
  const h = hashString(c.id + c.name);
  const accent = c.color ?? pick(PALETTE, h, 3);
  const id = 'p' + h.toString(36);
  const inner = c.species === 'dog' ? dogSvg(h, accent, id) : c.species === 'cat' ? catSvg(h, accent, id) : humanSvg(h, accent, !!c.isHero, id);
  const hc = headCircle(c.species);
  const s = c.species === 'dog' || c.species === 'cat' ? 3.1 : 3.5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><clipPath id="${id}clip"><circle cx="128" cy="118" r="104"/></clipPath>
<radialGradient id="${id}bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${light(accent, 0.55)}"/><stop offset="1" stop-color="${dark(accent, 0.1)}"/></radialGradient></defs>
<circle cx="128" cy="118" r="108" fill="#FFFFFF"/><circle cx="128" cy="118" r="104" fill="url(#${id}bg)"/>
<g clip-path="url(#${id}clip)"><g transform="translate(${128 - hc.x * s},${118 - hc.y * s}) scale(${s})">${inner}</g></g>
<rect x="38" y="206" width="180" height="38" rx="19" fill="#29213F"/>
<text x="128" y="231" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFDC96" text-anchor="middle">${escapeXml(c.name.slice(0, 16))}</text>
</svg>`;
}

/** Shared painterly filter: soft brush texture laid over the figure (rendered once per character). */
function paintFilter(id: string, seed: number) {
  return `<filter id="${id}pt" x="-5%" y="-5%" width="110%" height="110%">
<feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="${seed % 97}" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 -0.12" result="g"/>
<feComposite in="g" in2="SourceGraphic" operator="in" result="tex"/>
<feBlend in="tex" in2="SourceGraphic" mode="overlay"/>
</filter><filter id="${id}sf" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.8"/></filter>`;
}

function humanSvg(h: number, accent: string, hero: boolean, id: string) {
  const skin = pick(SKIN, h, 5);
  const hair = pick(HAIR, h, 7);
  const eye = pick(EYES, h, 15);
  const pants = pick(PANTS, h, 17);
  const long = hero || ((h >>> 9) & 1) === 1;
  const skirt = !hero && long && ((h >>> 19) & 1) === 1;
  const shade = dark(skin, 0.22);
  const rim = '#FFF4DC';
  const defs = `<defs>${paintFilter(id, h)}
<radialGradient id="${id}sk" cx="58%" cy="32%" r="75%"><stop offset="0" stop-color="${light(skin, 0.22)}"/><stop offset="0.65" stop-color="${skin}"/><stop offset="1" stop-color="${dark(skin, 0.18)}"/></radialGradient>
<linearGradient id="${id}sh" x1="0" x2="1"><stop offset="0" stop-color="${dark(accent, 0.3)}"/><stop offset="0.45" stop-color="${accent}"/><stop offset="0.85" stop-color="${light(accent, 0.22)}"/><stop offset="1" stop-color="${light(accent, 0.5)}"/></linearGradient>
<linearGradient id="${id}pa" x1="0" x2="1"><stop offset="0" stop-color="${dark(pants, 0.35)}"/><stop offset="0.7" stop-color="${pants}"/><stop offset="1" stop-color="${light(pants, 0.2)}"/></linearGradient>
<linearGradient id="${id}ha" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${light(hair, 0.3)}"/><stop offset="0.5" stop-color="${hair}"/><stop offset="1" stop-color="${dark(hair, 0.3)}"/></linearGradient>
<linearGradient id="${id}go" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D0"/><stop offset="0.5" stop-color="#F0C75A"/><stop offset="1" stop-color="#A8792A"/></linearGradient>
<linearGradient id="${id}bo" x1="0" x2="1"><stop offset="0" stop-color="#3B2418"/><stop offset="0.7" stop-color="#6B4429"/><stop offset="1" stop-color="#9A6A44"/></linearGradient>
<radialGradient id="${id}ir" cx="50%" cy="65%" r="60%"><stop offset="0" stop-color="${light(eye, 0.55)}"/><stop offset="0.6" stop-color="${eye}"/><stop offset="1" stop-color="${dark(eye, 0.5)}"/></radialGradient>
</defs>`;
  // back hair: layered locks
  const hairBack = long
    ? `<path d="M45 22 Q36 50 40 80 Q44 92 52 88 Q56 72 54 50 Z" fill="url(#${id}ha)"/><path d="M83 22 Q92 50 88 80 Q84 92 76 88 Q72 72 74 50 Z" fill="url(#${id}ha)"/>
<path d="M50 30 Q46 60 50 86 M78 30 Q82 60 78 86" stroke="${dark(hair, 0.35)}" stroke-width="0.8" fill="none" opacity="0.6"/>`
    : '';
  let lower: string;
  if (hero) {
    lower = `<path d="M47 88 Q64 83 81 88 Q88 112 96 146 Q64 155 32 146 Q40 112 47 88 Z" fill="url(#${id}sh)"/>
<path d="M56 96 Q52 120 46 146 M66 96 Q68 122 70 150 M76 96 Q82 120 86 146" stroke="${dark(accent, 0.3)}" stroke-width="1" fill="none" opacity="0.55"/>
<path d="M82 92 Q88 116 94 144" stroke="${rim}" filter="url(#${id}sf)" stroke-width="1.6" fill="none" opacity="0.7"/>
<path d="M33 142 Q64 151 95 142 L96 146 Q64 155 32 146 Z" fill="url(#${id}go)"/>
<ellipse cx="54" cy="152" rx="6" ry="3" fill="#8E3A50"/><ellipse cx="76" cy="152" rx="6" ry="3" fill="#8E3A50"/>`;
  } else if (skirt) {
    lower = `<path d="M54 116 L53 146 L60 146 L61 116 Z M67 116 L68 146 L75 146 L74 116 Z" fill="url(#${id}sk)"/>
<path d="M47 92 L81 92 L90 122 Q64 128 38 122 Z" fill="url(#${id}pa)"/>
<path d="M55 96 L50 122 M64 96 L64 124 M73 96 L78 122" stroke="${dark(pants, 0.4)}" stroke-width="0.9" opacity="0.6"/>
<path d="M51 144 Q52 152 60 152 Q63 150 61 144 Z M67 144 Q66 152 74 152 Q78 150 76 144 Z" fill="url(#${id}bo)"/>`;
  } else {
    lower = `<path d="M48 94 L80 94 L80 144 L67 144 L64.5 106 L62 144 L49 144 Z" fill="url(#${id}pa)"/>
<path d="M56 108 Q57 124 55 140 M73 108 Q72 124 74 140 M64.5 98 L64.5 108" stroke="${dark(pants, 0.45)}" stroke-width="0.9" fill="none" opacity="0.7"/>
<path d="M78 100 L79 142" stroke="${light(pants, 0.35)}" stroke-width="1.2" opacity="0.6"/>
<path d="M47 138 L62 138 L62 147 Q62 153 54 153 Q45 153 46 148 Z" fill="url(#${id}bo)"/><path d="M66 138 L81 138 L82 148 Q83 153 74 153 Q66 153 66 147 Z" fill="url(#${id}bo)"/>
<path d="M48 141 L61 141 M67 141 L80 141" stroke="#2A170F" stroke-width="1.2"/><path d="M75 144 Q79 145 80 149" stroke="#C9965F" stroke-width="1" fill="none" opacity="0.8"/>`;
  }
  const belt = hero
    ? `<path d="M46 66 Q60 80 82 94" stroke="url(#${id}go)" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle cx="64" cy="79" r="2.4" fill="#E0457B" stroke="#FFF6D0" stroke-width="0.6"/>`
    : `<path d="M46 93 Q64 97 82 93 L82 98 Q64 102 46 98 Z" fill="#4A2E1E"/><rect x="60" y="93.5" width="8" height="6" rx="1" fill="none" stroke="#E8C35A" stroke-width="1.4"/>`;
  const tiara = hero
    ? `<circle cx="64" cy="9" r="7" fill="#FFF3B0" opacity="0.35"/>
<path d="M50 16 L54 7 L58.5 13 L64 3 L69.5 13 L74 7 L78 16 Q64 11.5 50 16 Z" fill="url(#${id}go)" stroke="#8E6A24" stroke-width="0.7"/>
<circle cx="64" cy="9.5" r="2" fill="#E0457B"/><circle cx="63.4" cy="8.9" r="0.6" fill="#FFFFFF"/><circle cx="54.5" cy="11" r="1" fill="#7FD3FF"/><circle cx="73.5" cy="11" r="1" fill="#7FD3FF"/>`
    : '';
  const lash = long ? `<path d="M52.6 29.8 L51 28.4 M75.4 29.8 L77 28.4" stroke="#1E1416" stroke-width="0.9" stroke-linecap="round"/>` : '';
  return `${defs}
<ellipse cx="64" cy="154" rx="27" ry="4.5" fill="#000" opacity="0.22"/>
<g filter="url(#${id}pt)">
${hairBack}
${lower}
<path d="M45 63 Q64 55 83 63 L85 98 Q64 104 43 98 Z" fill="url(#${id}sh)"/>
<path d="M49 70 Q53 84 50 96 M58 66 Q60 80 58 98" stroke="${dark(accent, 0.35)}" stroke-width="0.9" fill="none" opacity="0.6"/>
<path d="M83 64 L85 97" stroke="${rim}" filter="url(#${id}sf)" stroke-width="1.6" opacity="0.75"/>
${belt}
<path d="M46 66 Q38 76 39 90 Q40 96 42 100" stroke="url(#${id}sh)" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M82 66 Q90 72 91 84 Q90 92 84 96" stroke="url(#${id}sh)" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M88 72 Q93 80 92 86" stroke="${rim}" filter="url(#${id}sf)" stroke-width="1.3" fill="none" opacity="0.7"/>
<path d="M42 96 L42 103" stroke="url(#${id}sk)" stroke-width="7" stroke-linecap="round"/><circle cx="42" cy="105" r="4.6" fill="url(#${id}sk)"/>
<ellipse cx="81" cy="96" rx="5" ry="4.2" fill="url(#${id}sk)"/>
<rect x="58" y="47" width="12" height="15" rx="4" fill="${dark(skin, 0.1)}"/>
<path d="M58 50 Q64 56 70 50 L70 54 Q64 59 58 54 Z" fill="${shade}" opacity="0.55"/>
<path d="M56 60 L64 70 L72 60 Q64 64 56 60 Z" fill="${dark(accent, 0.25)}"/>
<ellipse cx="46.6" cy="33" rx="3" ry="4.6" fill="${dark(skin, 0.1)}"/><ellipse cx="81.4" cy="33" rx="3" ry="4.6" fill="${skin}"/>
<path d="M47 29 Q46.5 46 55.5 51.5 Q64 55.5 72.5 51.5 Q81.5 46 81 29 Q80.5 12 64 12 Q47.5 12 47 29 Z" fill="url(#${id}sk)"/>
<path d="M48 32 Q49 46 57 51 Q52 44 51.5 34 Z" fill="${shade}" opacity="0.35"/>
<path d="M80.5 28 Q80.6 42 76 48" stroke="${rim}" filter="url(#${id}sf)" stroke-width="1.3" fill="none" opacity="0.8"/>
<path d="M52 29.3 Q56.5 26.4 61 29" stroke="${dark(hair, 0.15)}" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<path d="M67 29 Q71.5 26.4 76 29.3" stroke="${dark(hair, 0.15)}" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<path d="M51.6 34.6 Q56.6 29.2 61.6 34.4 Q56.6 38.6 51.6 34.6 Z" fill="#FFFFFF"/><path d="M66.4 34.4 Q71.4 29.2 76.4 34.6 Q71.4 38.6 66.4 34.4 Z" fill="#FFFFFF"/>
<circle cx="56.9" cy="34.3" r="3.1" fill="url(#${id}ir)"/><circle cx="71.1" cy="34.3" r="3.1" fill="url(#${id}ir)"/>
<circle cx="56.9" cy="34.5" r="1.4" fill="#120C10"/><circle cx="71.1" cy="34.5" r="1.4" fill="#120C10"/>
<circle cx="58" cy="33.1" r="0.95" fill="#FFFFFF"/><circle cx="72.2" cy="33.1" r="0.95" fill="#FFFFFF"/><circle cx="55.9" cy="35.6" r="0.45" fill="#FFFFFF" opacity="0.8"/><circle cx="70.1" cy="35.6" r="0.45" fill="#FFFFFF" opacity="0.8"/>
<path d="M51.4 34.4 Q56.6 28.8 61.8 34" stroke="#1E1416" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M66.2 34 Q71.4 28.8 76.6 34.4" stroke="#1E1416" stroke-width="1.3" fill="none" stroke-linecap="round"/>
${lash}
<path d="M62.6 41.2 Q64.4 42.6 66.2 41.4" stroke="${dark(skin, 0.32)}" stroke-width="0.8" fill="none" stroke-linecap="round"/><path d="M63.4 36 Q62.6 39.6 62.8 41" stroke="${dark(skin, 0.18)}" stroke-width="0.9" fill="none" opacity="0.5" filter="url(#${id}sf)"/>
<path d="M65.4 38 L65.8 40.6" stroke="#FFFFFF" stroke-width="0.6" opacity="0.6"/>
<path d="M58.8 45.2 Q64 49.6 69.2 45.2 Q64 47.2 58.8 45.2 Z" fill="#B24A60"/><path d="M61 46.6 Q64 48 67 46.6" stroke="#FFC2CC" stroke-width="0.6" fill="none" opacity="0.8"/>
<ellipse cx="53.6" cy="41.4" rx="3.8" ry="2.2" fill="#FF7F96" opacity="0.35" filter="url(#${id}sf)"/><ellipse cx="74.4" cy="41.4" rx="3.8" ry="2.2" fill="#FF7F96" opacity="0.35" filter="url(#${id}sf)"/>
<path d="M43.2 37 Q40 7 64 5 Q88 7 84.8 37 Q83.4 26 79.4 20.5 Q77 27.5 70.5 28 Q73.6 22.5 71.6 17.6 Q65 25.6 55.6 25 Q58.6 21.4 57.4 17.6 Q50.6 21.6 48.4 28 Q45.8 31 43.2 37 Z" fill="url(#${id}ha)"/>
${long ? `<path d="M44 30 Q41 46 45.6 58 Q48.6 47 48.4 33 Z" fill="url(#${id}ha)"/><path d="M84 30 Q87 46 82.4 58 Q79.4 47 79.6 33 Z" fill="url(#${id}ha)"/>` : ''}
<path d="M64 7 Q58 14 55.6 24 M64 7 Q68 14 70.5 27 M56 9 Q50 16 48.6 27 M72 9 Q79 14 80 22 M60 6.5 Q54 10 51 15" stroke="${dark(hair, 0.42)}" stroke-width="0.75" fill="none" opacity="0.7"/>
<path d="M50 13.5 Q62 6.4 76 11" stroke="${light(hair, 0.65)}" stroke-width="2.4" fill="none" opacity="0.5" stroke-linecap="round" filter="url(#${id}sf)"/>
<path d="M81 15 Q85.4 22 84.6 33" stroke="${rim}" filter="url(#${id}sf)" stroke-width="1.3" fill="none" opacity="0.65"/>
${tiara}
</g>`;
}

function dogSvg(h: number, accent: string, id: string) {
  const fur = pick(DOG, h, 5);
  const ear = pick(DOG, h, 11);
  const spot = ((h >>> 13) & 1) === 1;
  const chest = light(fur, 0.45);
  return `<defs>${paintFilter(id, h)}
<radialGradient id="${id}fu" cx="62%" cy="28%" r="85%"><stop offset="0" stop-color="${light(fur, 0.28)}"/><stop offset="0.6" stop-color="${fur}"/><stop offset="1" stop-color="${dark(fur, 0.3)}"/></radialGradient>
<radialGradient id="${id}ey" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#6B4A35"/><stop offset="1" stop-color="#140C0A"/></radialGradient>
<linearGradient id="${id}ea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(ear, 0.05)}"/><stop offset="1" stop-color="${dark(ear, 0.3)}"/></linearGradient>
</defs>
<ellipse cx="64" cy="154" rx="34" ry="5" fill="#000" opacity="0.22"/>
<g filter="url(#${id}pt)">
<path d="M90 132 Q112 126 108 102" stroke="${dark(fur, 0.12)}" stroke-width="7" fill="none" stroke-linecap="round"/>
<ellipse cx="42" cy="136" rx="13" ry="15" fill="url(#${id}fu)"/><ellipse cx="86" cy="136" rx="13" ry="15" fill="url(#${id}fu)"/>
<path d="M42 150 Q36 104 52 84 L76 84 Q92 104 86 150 Z" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="112" rx="13" ry="22" fill="${chest}" opacity="0.9"/>
<rect x="50" y="116" width="10" height="34" rx="5" fill="url(#${id}fu)"/><rect x="68" y="116" width="10" height="34" rx="5" fill="url(#${id}fu)"/>
<ellipse cx="55" cy="150" rx="7" ry="4" fill="${light(fur, 0.2)}"/><ellipse cx="73" cy="150" rx="7" ry="4" fill="${light(fur, 0.2)}"/>
<path d="M51 150 L51 147 M55 150.5 L55 147 M59 150 L59 147 M69 150 L69 147 M73 150.5 L73 147 M77 150 L77 147" stroke="${dark(fur, 0.35)}" stroke-width="0.7"/>
<path d="M50 84 Q64 90 78 84 L78 89 Q64 95 50 89 Z" fill="${accent}"/><circle cx="64" cy="94" r="3.6" fill="#E8C35A" stroke="#A8842F" stroke-width="0.7"/>
<ellipse cx="64" cy="58" rx="24" ry="22" fill="url(#${id}fu)"/>
${spot ? `<ellipse cx="74" cy="51" rx="9" ry="8" fill="${ear}" opacity="0.75"/>` : ''}
<path d="M44 44 Q30 46 31 74 Q37 80 45 66 Q46 54 44 44 Z" fill="url(#${id}ea)"/><path d="M84 44 Q98 46 97 74 Q91 80 83 66 Q82 54 84 44 Z" fill="url(#${id}ea)"/>
<ellipse cx="64" cy="70" rx="12.5" ry="9.5" fill="${chest}"/>
<ellipse cx="64" cy="64.5" rx="5.2" ry="3.7" fill="#241C22"/><ellipse cx="62.6" cy="63.4" rx="1.5" ry="0.9" fill="#FFFFFF" opacity="0.5"/>
<path d="M64 68 L64 71.5 M58 72 Q61 75.5 64 72 Q67 75.5 70 72" stroke="#2B2030" stroke-width="1.1" fill="none" stroke-linecap="round"/>
<ellipse cx="64" cy="76.2" rx="2.8" ry="3.2" fill="#E8798E"/>
<ellipse cx="55" cy="54" rx="4.4" ry="4.6" fill="url(#${id}ey)"/><ellipse cx="73" cy="54" rx="4.4" ry="4.6" fill="url(#${id}ey)"/>
<circle cx="56.6" cy="52.4" r="1.5" fill="#FFFFFF"/><circle cx="74.6" cy="52.4" r="1.5" fill="#FFFFFF"/><circle cx="53.9" cy="55.8" r="0.6" fill="#FFFFFF" opacity="0.8"/><circle cx="71.9" cy="55.8" r="0.6" fill="#FFFFFF" opacity="0.8"/>
<path d="M51 48.5 Q55 46.5 58.5 48.6 M69.5 48.6 Q73 46.5 77 48.5" stroke="${dark(fur, 0.35)}" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M44 52 Q42 58 44 64 M84 52 Q86 58 84 64 M52 90 Q50 100 52 110 M76 90 Q78 100 76 110 M58 38 Q60 36 62 38 M66 38 Q68 36 70 38" stroke="${dark(fur, 0.3)}" stroke-width="0.8" fill="none" opacity="0.55"/>
<path d="M84 46 Q89 56 86 66 M80 88 Q88 104 86 140" stroke="#FFF4DC" stroke-width="1.6" fill="none" opacity="0.55" filter="url(#${id}sf)"/>
</g>`;
}

function catSvg(h: number, accent: string, id: string) {
  const fur = pick(CAT, h, 5);
  const stripe = ((h >>> 13) & 1) === 1;
  return `<defs>
${paintFilter(id, h)}
<radialGradient id="${id}fu" cx="62%" cy="28%" r="85%"><stop offset="0" stop-color="${light(fur, 0.28)}"/><stop offset="0.6" stop-color="${fur}"/><stop offset="1" stop-color="${dark(fur, 0.3)}"/></radialGradient>
<radialGradient id="${id}ce" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#C8F08A"/><stop offset="1" stop-color="#4E8A2E"/></radialGradient>
</defs>
<ellipse cx="64" cy="154" rx="30" ry="4.5" fill="#000" opacity="0.22"/>
<g filter="url(#${id}pt)">
<path d="M84 148 Q112 144 108 112 Q106 102 100 104" stroke="${dark(fur, 0.1)}" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M44 150 Q38 108 54 88 L74 88 Q90 108 84 150 Z" fill="url(#${id}fu)"/>
<ellipse cx="64" cy="116" rx="11" ry="20" fill="${light(fur, 0.4)}" opacity="0.85"/>
<rect x="54" y="122" width="8" height="28" rx="4" fill="url(#${id}fu)"/><rect x="66" y="122" width="8" height="28" rx="4" fill="url(#${id}fu)"/>
<ellipse cx="58" cy="150" rx="6" ry="3.4" fill="${light(fur, 0.25)}"/><ellipse cx="70" cy="150" rx="6" ry="3.4" fill="${light(fur, 0.25)}"/>
<path d="M52 88 Q64 93 76 88 L76 92 Q64 97 52 92 Z" fill="${accent}"/><circle cx="64" cy="96" r="3" fill="#E8C35A" stroke="#A8842F" stroke-width="0.7"/>
<path d="M43 54 L45 28 L61 44 Z" fill="url(#${id}fu)"/><path d="M85 54 L83 28 L67 44 Z" fill="url(#${id}fu)"/>
<path d="M47 49 L48 34 L57 44 Z" fill="#F2A7B5"/><path d="M81 49 L80 34 L71 44 Z" fill="#F2A7B5"/>
<ellipse cx="64" cy="62" rx="22" ry="19" fill="url(#${id}fu)"/>
${stripe ? `<path d="M57 45 L58.5 52 M64 43.5 L64 52 M71 45 L69.5 52" stroke="${dark(fur, 0.35)}" stroke-width="2.2" stroke-linecap="round"/>` : ''}
<ellipse cx="64" cy="70" rx="10" ry="7" fill="${light(fur, 0.4)}"/>
<path d="M50 60 Q55.5 54 61 60 Q55.5 65 50 60 Z" fill="url(#${id}ce)"/><path d="M67 60 Q72.5 54 78 60 Q72.5 65 67 60 Z" fill="url(#${id}ce)"/>
<ellipse cx="55.5" cy="60" rx="1.2" ry="3.6" fill="#141014"/><ellipse cx="72.5" cy="60" rx="1.2" ry="3.6" fill="#141014"/>
<circle cx="57" cy="58.4" r="1.1" fill="#FFFFFF"/><circle cx="74" cy="58.4" r="1.1" fill="#FFFFFF"/>
<path d="M50 60 Q55.5 54 61 60 M67 60 Q72.5 54 78 60" stroke="#1E1416" stroke-width="1" fill="none"/>
<path d="M62 67 L66 67 L64 69.4 Z" fill="#E8798E"/>
<path d="M64 69.4 Q61.5 72.6 58.6 71.4 M64 69.4 Q66.5 72.6 69.4 71.4" stroke="#2B2030" stroke-width="0.9" fill="none" stroke-linecap="round"/>
<path d="M44 66 L56 68 M44 71 L56 70 M84 66 L72 68 M84 71 L72 70" stroke="#FFFFFF" stroke-width="0.7" opacity="0.8"/>
<path d="M46 62 Q44 68 47 74 M82 62 Q84 68 81 74 M54 96 Q52 110 54 124 M74 96 Q76 110 74 124" stroke="${dark(fur, 0.3)}" stroke-width="0.8" fill="none" opacity="0.5"/>
<path d="M84 56 Q87 64 83 72 M78 94 Q86 112 84 146" stroke="#FFF4DC" stroke-width="1.6" fill="none" opacity="0.55" filter="url(#${id}sf)"/>
</g>`;
}

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
