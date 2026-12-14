import { describe, it, expect } from 'vitest';
import { goneCopy, pendingKey } from '../src/client/play/requests.ts';

describe('goneCopy', () => {
  it('maps each error code to its friendly copy', () => {
    expect(goneCopy('not_found')).toMatchObject({ title: 'That table has ended', own: true, home: true, retry: false });
    expect(goneCopy('full').title).toBe('That table is full');
    for (const c of ['busy', 'rate_limited'] as const) expect(goneCopy(c)).toMatchObject({ title: 'Trihex is busy. Try again in a minute', retry: true });
  });
  it('falls back to the given message, then a friendly default', () => {
    expect(goneCopy(undefined, 'You left the room.').title).toBe('You left the room.');
    expect(goneCopy().title).toBe("That table isn't available");
  });
});

describe('pendingKey', () => {
  it('changes only when the list changes', () => {
    const a = [{ id: 'x', name: 'Bo' }];
    expect(pendingKey(a)).toBe(pendingKey([{ id: 'x', name: 'Bo' }]));
    expect(pendingKey(a)).not.toBe(pendingKey([...a, { id: 'y', name: 'Cy' }]));
  });
});
