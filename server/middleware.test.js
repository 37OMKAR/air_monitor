import { describe, it, expect, vi, afterEach } from 'vitest';
import { rateLimit } from './middleware.js';
import { call } from './testing/http.js';

afterEach(() => vi.useRealTimers());

describe('security headers', () => {
  it('are set on every response, and the server does not advertise itself', async () => {
    const { headers } = await call('/healthz');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('referrer-policy')).toBe('no-referrer');
    expect(headers.get('permissions-policy')).toMatch(/geolocation=\(self\)/);
    expect(headers.get('x-powered-by')).toBeNull();
  });

  it('send a Content-Security-Policy that blocks framing and foreign scripts', async () => {
    const csp = (await call('/healthz')).headers.get('content-security-policy');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://gibs.earthdata.nasa.gov');
  });

  it('keep API responses out of caches', async () => {
    expect((await call('/api/snapshot?lat=x&lon=1')).headers.get('cache-control')).toBe('no-cache');
  });
});

describe('rateLimit', () => {
  const run = (limiter, req = { ip: '1.2.3.4', path: '/x' }) => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    limiter(req, res, next);
    return { res, next };
  };

  it('lets requests through up to the limit, then answers 429', () => {
    const limiter = rateLimit(2);
    expect(run(limiter).next).toHaveBeenCalled();
    expect(run(limiter).next).toHaveBeenCalled();
    const blocked = run(limiter);
    expect(blocked.next).not.toHaveBeenCalled();
    expect(blocked.res.status).toHaveBeenCalledWith(429);
  });

  it('counts each client and path separately', () => {
    const limiter = rateLimit(1);
    run(limiter, { ip: 'a', path: '/x' });
    expect(run(limiter, { ip: 'b', path: '/x' }).next).toHaveBeenCalled();
    expect(run(limiter, { ip: 'a', path: '/y' }).next).toHaveBeenCalled();
    expect(run(limiter, { ip: 'a', path: '/x' }).next).not.toHaveBeenCalled();
  });

  it('forgets requests once the window has passed', () => {
    vi.useFakeTimers();
    const limiter = rateLimit(1, 60_000);
    run(limiter);
    expect(run(limiter).next).not.toHaveBeenCalled();
    vi.advanceTimersByTime(61_000);
    expect(run(limiter).next).toHaveBeenCalled();
  });

  it('answers 429 from the real endpoints after too many snapshot requests', async () => {
    let status = 200;
    for (let i = 0; i < 40 && status !== 429; i++)
      status = (await call('/api/snapshot?lat=x&lon=1')).status;
    expect(status).toBe(429);
  });
});
