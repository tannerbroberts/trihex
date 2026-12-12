import { describe, it, expect } from 'vitest';
import { makeBoard, SYMS, symPerms, cellKey } from '../src/core/geometry.ts';

describe('board', () => {
  it('has 6N² cells for N=1..4', () => {
    for (const n of [1, 2, 3, 4]) expect(makeBoard(n).cells.length).toBe(6 * n * n);
  });
  it('every cell has 1–3 neighbours, hex interior cells have exactly 3', () => {
    const b = makeBoard(3);
    for (const nb of b.neighbors) expect(nb.length).toBeGreaterThanOrEqual(1);
    for (const nb of b.neighbors) expect(nb.length).toBeLessThanOrEqual(3);
    const i = b.index.get(cellKey({ x: 1, y: 1 }))!;
    expect(b.neighbors[i].length).toBe(3);
  });
  it('N=1 cells each have exactly 2 neighbours (ring of 6)', () => {
    for (const nb of makeBoard(1).neighbors) expect(nb.length).toBe(2);
  });
});

describe('symmetry', () => {
  it('has 12 transforms, each a bijection on the board', () => {
    const b = makeBoard(4);
    const perms = symPerms(b);
    expect(perms.length).toBe(12);
    for (const p of perms) expect(new Set(p).size).toBe(b.cells.length);
  });
  it('is closed under composition and all 12 are distinct', () => {
    const b = makeBoard(2);
    const perms = symPerms(b).map((p) => p.join(','));
    expect(new Set(perms).size).toBe(12);
    const P = symPerms(b);
    for (const a of P) for (const c of P) {
      const comp = a.map((v) => c[v]).join(',');
      expect(perms).toContain(comp);
    }
  });
  it('SYMS preserves triangle validity', () => {
    for (const s of SYMS) {
      const t = s({ x: 1, y: 1 });
      expect(((t.x % 3) + 3) % 3).toBe(((t.y % 3) + 3) % 3);
    }
  });
});
