// Development mode: API (watch) on 127.0.0.1:4223 + Vite UI on 127.0.0.1:5173 (proxies /api). Ctrl+C stops both.
import { spawn } from 'node:child_process';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const kids = ['dev:api', 'dev:web'].map((s) => spawn(npm, ['run', s], { stdio: 'inherit', shell: process.platform === 'win32' }));
const stop = () => kids.forEach((k) => k.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
kids.forEach((k) => k.on('exit', (c) => { stop(); process.exitCode = c ?? 0; }));
