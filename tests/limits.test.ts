import { describe, it, expect } from 'vitest';
import type http from 'node:http';
import { RateLimiter, clientIp } from '../server/limits.ts';

describe('RateLimiter', () => {
  it('allows max hits then refuses within window', () => {
    const l = new RateLimiter(3, 1000);
    expect([0, 1, 2].map((n) => l.hit('k', n))).toEqual([true, true, true]);
    expect(l.hit('k', 3)).toBe(false);
    expect(l.hit('k', 1001)).toBe(true);
  });
  it('prunes keys that have left the window', () => {
    const l = new RateLimiter(1, 1000);
    for (let i = 0; i < 50; i++) l.hit(`k${i}`, 0);
    l.hit('x', 5000);
    expect((l as unknown as { hits: Map<string, number[]> }).hits.size).toBe(1);
  });
});

describe('clientIp', () => {
  const req = { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }, socket: { remoteAddress: '9.9.9.9' } } as unknown as http.IncomingMessage;
  it('honours proxy only when trusted', () => {
    expect(clientIp(req, true)).toBe('10.0.0.1');
    expect(clientIp(req, false)).toBe('9.9.9.9');
  });
  const mk = (xff: string | undefined) => ({ headers: xff === undefined ? {} : { 'x-forwarded-for': xff }, socket: { remoteAddress: '9.9.9.9' } }) as unknown as http.IncomingMessage;
  it('uses the last entry, which the trusted proxy appended', () => {
    expect(clientIp(mk('6.6.6.6, 1.2.3.4'), true)).toBe('1.2.3.4');
    expect(clientIp(mk('6.6.6.6,  1.2.3.4 '), true)).toBe('1.2.3.4');
    expect(clientIp(mk('1.2.3.4'), true)).toBe('1.2.3.4');
  });
  it('falls back to the socket address', () => {
    expect(clientIp(mk(undefined), true)).toBe('9.9.9.9');
    expect(clientIp(mk(' , '), true)).toBe('9.9.9.9');
  });
});
