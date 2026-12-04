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

function humanSvg(h: number, accent: string, hero: boolean, id: string) {
  const skin = pick(SKIN, h, 5);
  const hair = pick(HAIR, h, 7);
  const eye = pick(EYES, h, 15);
  const pants = pick(PANTS, h, 17);
  const long = hero || ((h >>> 9) & 1) === 1;
  const skirt = !hero && long && ((h >>> 19) & 1) === 1;
  const defs = `<defs>
<radialGradient id="${id}sk" cx="42%" cy="35%" r="70%"><stop offset="0" stop-color="${light(skin, 0.18)}"/><stop offset="1" stop-color="${dark(skin, 0.12)}"/></radialGradient>
<linearGradient id="${id}sh" x1="0" x2="1"><stop offset="0" stop-color="${light(accent, 0.2)}"/><stop offset="0.55" stop-color="${accent}"/><stop offset="1" stop-color="${dark(accent, 0.28)}"/></linearGradient>
<linearGradient id="${id}pa" x1="0" x2="1"><stop offset="0" stop-color="${light(pants, 0.12)}"/><stop offset="1" stop-color="${dark(pants, 0.3)}"/></linearGradient>
<linearGradient id="${id}ha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light(hair, 0.22)}"/><stop offset="1" stop-color="${dark(hair, 0.15)}"/></linearGradient>
<linearGradient id="${id}go" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1C4"/><stop offset="1" stop-color="#C9A24A"/></linearGradient>
</defs>`;
  const hairBack = long ? `<path d="M44 24 Q38 58 43 86 Q64 93 85 86 Q90 58 84 24 Z" fill="url(#${id}ha)"/>` : '';
  let lower: string;
  if (hero) {
    // the celebrant wears a flowing gown with a golden hem and sash
    lower = `<path d="M47 90 Q64 86 81 90 L94 146 Q64 154 34 146 Z" fill="url(#${id}sh)"/>
<path d="M36 142 Q64 150 92 142 L94 146 Q64 154 34 146 Z" fill="url(#${id}go)"/>
<path d="M54 152 m-5 0 a5 3 0 1 0 10 0 a5 3 0 1 0 -10 0 M80 152 m-5 0 a5 3 0 1 0 10 0 a5 3 0 1 0 -10 0" fill="#B0475E"/>`;
  } else if (skirt) {
    lower = `<rect x="53" y="112" width="8" height="36" rx="4" fill="url(#${id}sk)"/><rect x="67" y="112" width="8" height="36" rx="4" fill="url(#${id}sk)"/>
<path d="M47 94 L81 94 L89 122 Q64 127 39 122 Z" fill="url(#${id}pa)"/>
<ellipse cx="56" cy="150" rx="7" ry="4" fill="#3A2E2A"/><ellipse cx="72" cy="150" rx="7" ry="4" fill="#3A2E2A"/>`;
  } else {
    lower = `<path d="M48 96 L80 96 L79 148 L67 148 L64 108 L61 148 L49 148 Z" fill="url(#${id}pa)"/>
<path d="M64 108 L64 146" stroke="${dark(pants, 0.35)}" stroke-width="1"/>
<ellipse cx="55" cy="150" rx="8" ry="4.2" fill="#3A2E2A"/><ellipse cx="73" cy="150" rx="8" ry="4.2" fill="#3A2E2A"/>
<ellipse cx="53" cy="148.6" rx="3" ry="1.2" fill="#FFFFFF" opacity="0.25"/><ellipse cx="71" cy="148.6" rx="3" ry="1.2" fill="#FFFFFF" opacity="0.25"/>`;
  }
  const tiara = hero
    ? `<path d="M51 15 L55 7 L59 13 L64 4 L69 13 L73 7 L77 15 Q64 11 51 15 Z" fill="url(#${id}go)" stroke="#A8842F" stroke-width="0.8"/><circle cx="64" cy="10" r="1.8" fill="#E0457B"/>`
    : '';
  return `${defs}
<ellipse cx="64" cy="154" rx="26" ry="4.5" fill="#000" opacity="0.18"/>
${hairBack}
${lower}
<path d="M46 62 Q64 55 82 62 L84 100 Q64 104 44 100 Z" fill="url(#${id}sh)"/>
${hero ? `<path d="M47 66 L81 94" stroke="url(#${id}go)" stroke-width="4" opacity="0.9"/>` : ''}
<path d="M46 66 Q40 74 40 86" stroke="url(#${id}sh)" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M82 66 Q88 74 88 86" stroke="url(#${id}sh)" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M40 86 L40 100" stroke="url(#${id}sk)" stroke-width="7" stroke-linecap="round"/><path d="M88 86 L88 100" stroke="url(#${id}sk)" stroke-width="7" stroke-linecap="round"/>
<circle cx="40" cy="103" r="4.6" fill="${skin}"/><circle cx="88" cy="103" r="4.6" fill="${skin}"/>
<rect x="58.5" y="48" width="11" height="13" rx="4" fill="${dark(skin, 0.12)}"/>
<path d="M57 60 L64 69 L71 60 Z" fill="${dark(skin, 0.06)}"/>
<ellipse cx="46.5" cy="35" rx="3" ry="4.6" fill="${dark(skin, 0.08)}"/><ellipse cx="81.5" cy="35" rx="3" ry="4.6" fill="${dark(skin, 0.08)}"/>
<ellipse cx="64" cy="33" rx="17.5" ry="20.5" fill="url(#${id}sk)"/>
<path d="M46 34 Q44 11 64 10 Q84 11 82 34 Q80 21 71 19 Q62 24 52 21 Q47 25 46 34 Z" fill="url(#${id}ha)"/>
<path d="M54 15 Q64 11.5 74 15" stroke="${light(hair, 0.45)}" stroke-width="1.4" fill="none" opacity="0.6" stroke-linecap="round"/>
${tiara}
<path d="M52.5 27.5 Q56.5 25.6 60.5 27.4 M67.5 27.4 Q71.5 25.6 75.5 27.5" stroke="${dark(hair, 0.1)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<ellipse cx="57" cy="32.5" rx="3.7" ry="2.7" fill="#FFFFFF"/><ellipse cx="71" cy="32.5" rx="3.7" ry="2.7" fill="#FFFFFF"/>
<circle cx="57.4" cy="32.6" r="2.1" fill="${eye}"/><circle cx="71.4" cy="32.6" r="2.1" fill="${eye}"/>
<circle cx="57.4" cy="32.6" r="1" fill="#141014"/><circle cx="71.4" cy="32.6" r="1" fill="#141014"/>
<circle cx="58.1" cy="31.9" r="0.6" fill="#FFFFFF"/><circle cx="72.1" cy="31.9" r="0.6" fill="#FFFFFF"/>
<path d="M53.5 30.6 Q57 29.2 60.6 30.8 M67.4 30.8 Q71 29.2 74.5 30.6" stroke="#2B2030" stroke-width="0.8" fill="none" opacity="0.7"/>
<path d="M63.2 33.5 Q62.6 37.5 62.4 39" stroke="${dark(skin, 0.14)}" stroke-width="0.8" fill="none" opacity="0.6"/><path d="M61.8 39.8 Q64 41.4 66.2 39.8" stroke="${dark(skin, 0.3)}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
<path d="M59.2 44.3 Q64 47.8 68.8 44.3 Q64 46.2 59.2 44.3 Z" fill="#B4566A" stroke="#9A4458" stroke-width="0.7"/>
<ellipse cx="53.5" cy="40" rx="3.4" ry="2" fill="#FF8FA3" opacity="0.28"/><ellipse cx="74.5" cy="40" rx="3.4" ry="2" fill="#FF8FA3" opacity="0.28"/>`;
}

function dogSvg(h: number, accent: string, id: string) {
  const fur = pick(DOG, h, 5);
  const ear = pick(DOG, h, 11);
  const spot = ((h >>> 13) & 1) === 1;
  const chest = light(fur, 0.45);
  return `<defs>
<radialGradient id="${id}fu" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="${light(fur, 0.22)}"/><stop offset="1" stop-color="${dark(fur, 0.22)}"/></radialGradient>
<linearGradient id="${id}ea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(ear, 0.05)}"/><stop offset="1" stop-color="${dark(ear, 0.3)}"/></linearGradient>
</defs>
<ellipse cx="64" cy="154" rx="34" ry="5" fill="#000" opacity="0.18"/>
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
<ellipse cx="55" cy="54" rx="3.4" ry="3.6" fill="#2A1E1A"/><ellipse cx="73" cy="54" rx="3.4" ry="3.6" fill="#2A1E1A"/>
<circle cx="56.1" cy="52.8" r="1.1" fill="#FFFFFF"/><circle cx="74.1" cy="52.8" r="1.1" fill="#FFFFFF"/>
<path d="M51 48.5 Q55 46.5 58.5 48.6 M69.5 48.6 Q73 46.5 77 48.5" stroke="${dark(fur, 0.35)}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
}

function catSvg(h: number, accent: string, id: string) {
  const fur = pick(CAT, h, 5);
  const stripe = ((h >>> 13) & 1) === 1;
  return `<defs>
<radialGradient id="${id}fu" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="${light(fur, 0.22)}"/><stop offset="1" stop-color="${dark(fur, 0.22)}"/></radialGradient>
</defs>
<ellipse cx="64" cy="154" rx="30" ry="4.5" fill="#000" opacity="0.18"/>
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
<ellipse cx="55.5" cy="60" rx="4.4" ry="3.6" fill="#7BAE4E"/><ellipse cx="72.5" cy="60" rx="4.4" ry="3.6" fill="#7BAE4E"/>
<ellipse cx="55.5" cy="60" rx="1.1" ry="3.2" fill="#141014"/><ellipse cx="72.5" cy="60" rx="1.1" ry="3.2" fill="#141014"/>
<circle cx="56.6" cy="58.8" r="0.8" fill="#FFFFFF"/><circle cx="73.6" cy="58.8" r="0.8" fill="#FFFFFF"/>
<path d="M62 67 L66 67 L64 69.4 Z" fill="#E8798E"/>
<path d="M64 69.4 Q61.5 72.6 58.6 71.4 M64 69.4 Q66.5 72.6 69.4 71.4" stroke="#2B2030" stroke-width="0.9" fill="none" stroke-linecap="round"/>
<path d="M44 66 L56 68 M44 71 L56 70 M84 66 L72 68 M84 71 L72 70" stroke="#FFFFFF" stroke-width="0.7" opacity="0.8"/>`;
}

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
