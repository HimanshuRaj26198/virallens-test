// Starts the backend and frontend together with one command (`npm run dev` / `npm start`),
// prefixing each line of output with the app's name. If either exits, the other is stopped,
// so a crash is never hidden behind a half-running app.
import { spawn, spawnSync } from 'node:child_process';

const script = process.argv[2];
if (script !== 'dev' && script !== 'start') {
  console.error('Usage: node scripts/run-both.mjs <dev|start>');
  process.exit(1);
}

const apps = [
  { name: 'backend ', dir: 'backend', color: 36 },
  { name: 'frontend', dir: 'frontend', color: 35 },
];

const children = apps.map(({ name, dir, color }) => {
  const child = spawn('npm', ['--prefix', dir, 'run', script], {
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  });
  const label = `\x1b[${color}m[${name}]\x1b[0m `;
  for (const stream of [child.stdout, child.stderr]) {
    let pending = '';
    stream.on('data', (data) => {
      const lines = (pending + data).split(/\r?\n/);
      pending = lines.pop() ?? '';
      for (const line of lines) process.stdout.write(label + line + '\n');
    });
  }
  child.on('exit', (code) => {
    process.stdout.write(`${label}exited with code ${code ?? 'null'}\n`);
    shutdown(code ?? 1);
  });
  return child;
});

let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    // On Windows the child is a shell; killing it alone would leave the servers running.
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill();
    }
  }
  process.exitCode = code;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
