import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const server = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
  env: { ...process.env, PORT: '3001' },
  stdio: 'inherit',
});

const vite = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vite', '--config', 'frontend/vite.config.js'],
  {
    env: { ...process.env, API_PORT: '3001' },
    stdio: 'inherit',
  }
);

function shutdown(code = 0) {
  server.kill();
  vite.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
server.on('exit', (code) => {
  if (code) shutdown(code);
});
vite.on('exit', (code) => shutdown(code ?? 0));
