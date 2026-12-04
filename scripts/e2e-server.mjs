// Starts an isolated GIFTQUEST server for Playwright: fresh temp data dir, synthetic demo project, port 4299.
// Never touches the real data/ folder. Optional: E2E_SEED_JANY=1 also imports the private seed (local only).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(root, 'test-results', 'e2e-data');
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });
const env = { ...process.env, GIFTQUEST_DATA_DIR: dataDir, GIFTQUEST_PORT: '4299' };
const seeds = ['fixtures/demo-rosa-60.project.json'];
if (process.env.E2E_SEED_JANY === '1' && fs.existsSync(path.join(root, 'private/jany/jany.project.json'))) seeds.push('private/jany/jany.project.json');
for (const s of seeds) execFileSync(process.execPath, ['backend/src/cli.ts', 'import', s], { cwd: root, env, stdio: 'inherit' });
const child = spawn(process.execPath, ['backend/src/main.ts'], { cwd: root, env, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill());
child.on('exit', (code) => process.exit(code ?? 0));
