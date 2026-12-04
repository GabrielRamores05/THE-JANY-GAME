import { BRAND } from '../../../shared/brand.ts';

/** Platform logo + name (Creator chrome). Rebrand in shared/brand.json. */
export function BrandLogo() {
  return (
    <>
      <div className="logo">{BRAND.logo.imageUrl ? <img src={BRAND.logo.imageUrl} alt="" style={{ width: '1em', height: '1em' }} /> : BRAND.logo.emoji}</div>
      <div className="name">{BRAND.productName}</div>
    </>
  );
}

/** Apply brand colours over the CSS defaults in tokens.css, and set favicon/title metadata. */
export function applyBrand() {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(BRAND.colors)) if (k.startsWith('--')) root.setProperty(k, v);
}
