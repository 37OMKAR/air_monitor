// Runs after `npm install` (the "postinstall" script) so hosts that only run `npm install` and then start the
// server (for example Hostinger's Node.js apps) get a built front end without committing build output to git.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const viteInstalled = existsSync('node_modules/vite');
const sourcePresent = existsSync('index.html') && existsSync('src');

if (!viteInstalled || !sourcePresent) {
  // A production-only install (no dev dependencies) or an install before the source was copied (Docker layers).
  console.log(
    '[saans] Skipping the front-end build: run `npm run build` once vite and the source are present.',
  );
  process.exit(0);
}

console.log('[saans] Building the front end…');
const build = spawnSync('npx', ['vite', 'build'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(build.status ?? 1);
