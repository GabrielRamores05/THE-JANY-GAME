// Pre-push audit (DEV-016 / owner authorisation 2026-12-04). Run before every push:  node scripts/prepush-audit.mjs
// Fails (exit 1) unless ALL of these hold:
//   1. the 'origin' remote is a PRIVATE GitHub repository (checked with the gh CLI);
//   2. no forbidden path (private/, data/, DBs, media, archives, transfer files, env/keys, node_modules, dist) was EVER committed;
//   3. no family/pet name from the gitignored private seed appears in ANY commit, and the celebrant's name is not in
//      engine/shared/backend/frontend/fixtures in any commit (names are read at run time, never written to the repo);
//   4. no secret-looking strings in history; 5. no committed blob larger than 5 MB.
// Prints only counts and file paths, never the matched private names.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 512 * 1024 * 1024 }).toString();
const problems = [];
const ok = (m) => console.log('  OK   ' + m);

// 1. remote visibility
let remote = '';
try { remote = git('remote', 'get-url', 'origin').trim(); } catch { problems.push('No "origin" remote configured.'); }
if (remote) {
  const m = remote.match(/github\.com[/:]([^/]+)\/([^/.]+?)(?:\.git)?$/);
  if (!m) problems.push(`origin is not a GitHub repository: ${remote}`);
  else {
    try {
      const v = JSON.parse(execFileSync('gh', ['repo', 'view', `${m[1]}/${m[2]}`, '--json', 'isPrivate,visibility']).toString());
      if (v.isPrivate !== true) problems.push(`Repository ${m[1]}/${m[2]} is ${v.visibility}, not PRIVATE.`);
      else ok(`origin ${m[1]}/${m[2]} is PRIVATE`);
    } catch (e) { problems.push(`Could not verify repository visibility with gh: ${e.message.split('\n')[0]}`); }
  }
}

// 2. forbidden paths anywhere in history
const allPaths = [...new Set(git('log', '--all', '--pretty=format:', '--name-only').split(/\r?\n/).filter(Boolean))];
const forbidden = /(^|\/)(private|data|node_modules|dist|test-results|transfer|backups?)\/|\.(sqlite|sqlite3|db|zip|gqtransfer|pem|key|pfx|p12|jpe?g|heic|mp3|mp4|m4a|wav|ogg|webm|mov)$|(^|\/)\.env/i;
const bad = allPaths.filter((p) => forbidden.test(p));
if (bad.length) problems.push(`Forbidden paths in history: ${bad.join(', ')}`); else ok(`${allPaths.length} paths ever committed, none forbidden`);

// 3. private names across history
const seed = path.join(root, 'private/jany/jany.project.json');
if (!fs.existsSync(seed)) problems.push('Private seed not found: cannot check names (run on the machine that holds private/).');
else {
  const p = JSON.parse(fs.readFileSync(seed, 'utf8')).project;
  const hero = p.settings.heroCharacterId;
  const esc = (s) => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  const family = [...new Set(p.characters.filter((c) => c.id !== hero).map((c) => c.name).filter((n) => n && n.length >= 3))];
  const celeb = [...new Set([p.profile.celebrantName, ...p.characters.filter((c) => c.id === hero).map((c) => c.name)].filter((n) => n && n.length >= 3))];
  const scanHistory = (names, pathspec) => {
    const hits = new Set();
    for (const n of names) {
      const args = ['log', '--all', '-i', '--perl-regexp', '-G', `\\b${esc(n)}\\b`, '--pretty=format:', '--name-only', '--', ...pathspec];
      for (const f of git(...args).split(/\r?\n/).filter(Boolean)) hits.add(f);
    }
    // -G also matches lines REMOVED from a file; only flag files that still contain a name in some commit's tree
    const real = [];
    for (const f of hits) {
      const shas = git('log', '--all', '--pretty=format:%H', '--', f).split(/\r?\n/).filter(Boolean);
      const found = shas.some((h) => { try { const t = git('show', `${h}:${f}`); return names.some((n) => new RegExp(`\\b${esc(n)}\\b`, 'i').test(t)); } catch { return false; } });
      if (found) real.push(f);
    }
    return real;
  };
  const fh = scanHistory(family, ['.', ':(exclude)package-lock.json']);
  if (fh.length) problems.push(`Family/pet names found in history in: ${fh.join(', ')}`); else ok(`${family.length} family/pet names: absent from all ${git('rev-list', '--all', '--count').trim()} commits`);
  const ch = scanHistory(celeb, ['engine', 'shared', 'backend', 'frontend', 'fixtures']);
  if (ch.length) problems.push(`Celebrant name in platform source history: ${ch.join(', ')}`); else ok('celebrant name absent from platform source in all commits');
}

// 4. secrets
const secretRe = /gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|sk-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}/;
const patch = git('log', '--all', '-p', '--no-color', '--format='); // diffs only (author headers are commit metadata, reported separately)
if (secretRe.test(patch)) problems.push('Secret-looking string found in history (git log -p | grep the patterns in this script).'); else ok('no secret-looking strings in history');
if (/[a-z0-9._%+-]+@gmail\.com/i.test(patch)) problems.push('A personal e-mail address appears in committed content.'); else ok('no personal e-mail addresses in committed content');

// 5. big blobs
const big = git('rev-list', '--objects', '--all').split(/\r?\n/).filter(Boolean).map((l) => l.split(' ')).filter(([sha, name]) => name && Number(git('cat-file', '-s', sha).trim()) > 5 * 1024 * 1024);
if (big.length) problems.push(`Blobs > 5 MB: ${big.map((b) => b[1]).join(', ')}`); else ok('no committed file larger than 5 MB');

if (problems.length) { console.error('\nPRE-PUSH AUDIT FAILED:'); for (const p of problems) console.error('  - ' + p); process.exit(1); }
console.log('\nPre-push audit passed.');
