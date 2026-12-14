import { describe, it, expect } from 'vitest';
import { goneCopy, pendingKey, bannerRow } from '../src/client/play/requests.ts';

describe('goneCopy', () => {
  it('maps each error code to its friendly copy', () => {
    expect(goneCopy('not_found')).toMatchObject({ title: 'That table has ended', own: true, home: true, retry: false });
    expect(goneCopy('full').title).toBe('That table is full');
    for (const c of ['busy', 'rate_limited'] as const) expect(goneCopy(c)).toMatchObject({ title: 'Trihex is busy. Try again in a minute', retry: true });
  });
  it('maps host_busy and left, and never shows raw server text', () => {
    expect(goneCopy('host_busy')).toMatchObject({ title: 'The host has a few requests waiting. Try again in a moment.', retry: true });
    expect(goneCopy('left').title).toBe('You left the room.');
    expect(goneCopy().title).toBe('Something went wrong. Try again.');
    expect(goneCopy(undefined).retry).toBe(true);
  });
});

describe('pendingKey', () => {
  it('changes only when the list changes', () => {
    const a = [{ id: 'x', name: 'Bo' }];
    expect(pendingKey(a)).toBe(pendingKey([{ id: 'x', name: 'Bo' }]));
    expect(pendingKey(a)).not.toBe(pendingKey([...a, { id: 'y', name: 'Cy' }]));
  });
});

describe('bannerRow', () => {
  const q = (id: string) => ({ id, name: id });
  it('is null with nobody waiting', () => expect(bannerRow([])).toBeNull());
  it('shows the oldest request and counts the rest', () => {
    expect(bannerRow([q('a')])).toEqual({ first: q('a'), more: 0 });
    expect(bannerRow([q('a'), q('b'), q('c')])).toEqual({ first: q('a'), more: 2 });
  });
});
