/**
 * QA (acceptance #18): private names never end up in git-tracked files.
 * Names are read from the gitignored private seed at test time, so they are never written into the repo.
 *  - family/pet names: must not appear in ANY tracked file
 *  - celebrant name: must not be hard-coded in engine/platform source (it is the project's codename in docs/launcher)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '../..');
const seed = path.join(root, 'private/jany/jany.project.json');
const escapeRe = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
const wordRe = (s: string) => new RegExp('\\b' + escapeRe(s) + '\\b', 'i');

function load() {
  const pkg = JSON.parse(fs.readFileSync(seed, 'utf8'));
  const hero: string = pkg.project.settings.heroCharacterId;
  const chars: { id: string; name: string }[] = pkg.project.characters;
  const family = chars.filter((c) => c.id !== hero).map((c) => c.name);
  const celebrant = [pkg.project.profile.celebrantName as string, ...chars.filter((c) => c.id === hero).map((c) => c.name)];
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root })
    .toString()
    .split(/\r?\n/)
    .filter((f) => f && !/\.(png|jpe?g|webp|gif|ico|zip)$/i.test(f) && f !== 'package-lock.json');
  const scan = (names: string[], fileFilter: (f: string) => boolean) => {
    const hits: string[] = [];
    for (const f of files.filter(fileFilter)) {
      const text = fs.readFileSync(path.join(root, f), 'utf8');
      for (const n of new Set(names.filter((x) => x && x.length >= 3))) if (wordRe(n).test(text)) hits.push(`${f}: ${n}`);
    }
    return hits;
  };
  return { family, celebrant, scan };
}

describe('privacy', () => {
  it('private/ and data/ are ignored by git', () => {
    const out = execFileSync('git', ['check-ignore', 'private/jany/jany.project.json', 'data/giftquest.sqlite', 'data/media/x/y.png'], { cwd: root }).toString();
    expect(out.trim().split(/\r?\n/)).toHaveLength(3);
  });

  it.skipIf(!fs.existsSync(seed))('no family/pet names in any tracked file', () => {
    const { family, scan } = load();
    expect(scan(family, () => true)).toEqual([]);
  });

  it.skipIf(!fs.existsSync(seed))('celebrant name not hard-coded in engine/platform source', () => {
    const { celebrant, scan } = load();
    expect(scan(celebrant, (f) => /^(engine|shared|backend|frontend|fixtures)\//.test(f))).toEqual([]);
  });
});
