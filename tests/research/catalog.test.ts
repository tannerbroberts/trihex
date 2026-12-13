import { describe, it, expect } from 'vitest';
import { polyiamonds } from '../../research/core/catalog.ts';

describe('polyiamonds', () => {
  it('counts free polyiamonds', () => {
    const p = polyiamonds(9);
    expect(p[0]).toEqual([]);
    expect(p.slice(1).map((s) => s.length)).toEqual([1, 1, 1, 3, 4, 12, 24, 66, 160]);
  });
});
