/**
 * Platform branding (owner decision BRD-01, 2026-12-04). Single source: shared/brand.json.
 * Used by the Creator, the Player shell, the server and the launcher — never by the game engine.
 */
import raw from './brand.json' with { type: 'json' };

export type Brand = {
  productName: string;
  shortName: string;
  subtitle: string;
  tagline: { lead: string; emphasis: string };
  description: string;
  logo: { emoji: string; imageUrl: string | null };
  creditLine: string;
  aboutLine: string;
  colors: Record<string, string>;
};

export const BRAND: Brand = raw as Brand;

/** Fill {product} placeholders. */
export const brandText = (s: string) => s.replaceAll('{product}', BRAND.productName);

/** Favicon as an inline SVG data URL (no network). */
export function brandFavicon(): string {
  if (BRAND.logo.imageUrl) return BRAND.logo.imageUrl;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>${BRAND.logo.emoji}</text></svg>`)}`;
}
