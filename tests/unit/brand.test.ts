/** BRD-01: platform branding is centralised in shared/brand.json; the engine never depends on it. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BRAND, brandText } from '../../shared/brand.ts';

const root = path.resolve(__dirname, '../..');
const tracked = (dir: string) =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard', dir], { cwd: root }).toString().split(/\r?\n/).filter((f) => /\.(ts|tsx|html)$/.test(f));
/** string literals only (comments are allowed to name the platform) */
const literals = (src: string) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(/(['"`])(?:\.|(?!\1).)*\1/g) ?? [];

describe('branding (BRD-01)', () => {
  it('brand.json is complete and valid', () => {
    expect(BRAND.productName.length).toBeGreaterThan(0);
    expect(BRAND.tagline.lead && BRAND.tagline.emphasis).toBeTruthy();
    expect(BRAND.logo.emoji || BRAND.logo.imageUrl).toBeTruthy();
    for (const [k, v] of Object.entries(BRAND.colors)) {
      expect(k).toMatch(/^--[a-z0-9-]+$/);
      expect(v).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(brandText('x {product} y')).toBe(`x ${BRAND.productName} y`);
  });

  it('engine never reads branding (rebranding needs no engine change)', () => {
    for (const f of tracked('engine')) expect(fs.readFileSync(path.join(root, f), 'utf8'), f).not.toMatch(/brand(\.json|\.ts)|BRAND\b/);
  });

  it('no hard-coded product name in UI/engine/server string literals', () => {
    const name = BRAND.productName;
    const hits: string[] = [];
    for (const f of [...tracked('frontend'), ...tracked('engine'), ...tracked('backend/src')]) {
      if (f.endsWith('.html')) continue; // index.html uses %BRAND_*% placeholders (checked below)
      for (const lit of literals(fs.readFileSync(path.join(root, f), 'utf8'))) {
        // technical format identifiers stay fixed on purpose (file formats, env vars, data file names)
        const cleaned = lit.replace(/giftquest[._-][a-z0-9_.-]*|GIFTQUEST_[A-Z_]+|'giftquest'|giftquest\.sqlite/gi, '');
        if (cleaned.includes(name)) hits.push(`${f}: ${lit.slice(0, 60)}`);
      }
    }
    expect(hits).toEqual([]);
    const html = fs.readFileSync(path.join(root, 'frontend/index.html'), 'utf8');
    expect(html).toContain('%BRAND_NAME%');
    expect(html).not.toContain(`<title>${name}</title>`);
  });
});
