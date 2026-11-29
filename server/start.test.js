// Boots the real server as a separate process, the three ways a host might start it, and calls /healthz.
import { describe, it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const children = [];

// The child must not inherit the test runner's flags, or the server would think it is being imported by tests.
const cleanEnv = (extra) => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST') && k !== 'NODE_ENV'),
  );
  return { ...env, ...extra };
};

function start(args, env) {
  const child = spawn(process.execPath, args, {
    cwd: root,
    env: cleanEnv(env),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  const output = [];
  child.stdout.on('data', (d) => output.push(String(d)));
  return { child, output };
}

const freePort = () =>
  new Promise((resolve) => {
    const server = net.createServer().listen(0, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

function get(options, tries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const req = http.get({ path: '/healthz', ...options }, (res) => {
        let body = '';
        res.on('data', (d) => (body += d));
        res.on('end', () => resolve({ status: res.statusCode, body }));
      });
      req.on('error', (error) =>
        left > 0 ? setTimeout(() => attempt(left - 1), 100) : reject(error),
      );
    };
    attempt(tries);
  });
}

afterEach(() => {
  while (children.length) children.pop().kill();
});

describe('starting the server', () => {
  it('listens when run directly (node server.js)', async () => {
    const port = await freePort();
    const { output } = start(['server.js'], { PORT: String(port) });
    const res = await get({ host: '127.0.0.1', port });
    expect(res).toEqual({ status: 200, body: '{"ok":true}' });
    await new Promise((r) => setTimeout(r, 50));
    expect(output.join('')).toMatch(new RegExp(`Saans listening on ${port}`));
  });

  it('listens when a host imports it instead of running it', async () => {
    const port = await freePort();
    start(['-e', "import('./server/index.js')"], { PORT: String(port) });
    expect((await get({ host: '127.0.0.1', port })).status).toBe(200);
  });

  it('listens on a socket path when the host hands over one instead of a port', async () => {
    const socketPath = path.join(os.tmpdir(), `saans-test-${process.pid}.sock`);
    start(['server.js'], { PORT: socketPath });
    expect((await get({ socketPath })).body).toBe('{"ok":true}');
  });

  it('serves the built app when dist/ exists', async () => {
    const port = await freePort();
    start(['server.js'], { PORT: String(port) });
    const res = await get({ host: '127.0.0.1', port, path: '/robots.txt' });
    expect(res.status).toBe(200);
    expect(res.body).toMatch(/User-agent/);
  });
});
