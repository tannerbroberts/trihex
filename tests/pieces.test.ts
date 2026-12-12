import { describe, it, expect } from 'vitest';
import { makeBoard, symPerms, isUp, type Cell } from '../src/core/geometry.ts';
import { orientations, placements, shapeKey, solutionKey, normalize, translateTo } from '../src/core/pieces.ts';

const ALL = { rotate: true, flip: true };
const one: Cell[] = [{ x: 1, y: 1 }];
const hex6: Cell[] = [{ x: 1, y: 1 }, { x: -2, y: 1 }, { x: 1, y: -2 }, { x: -1, y: 2 }, { x: 2, y: -1 }, { x: -1, y: -1 }];
const bar4: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 1 }, { x: 5, y: 2 }];

describe('orientations', () => {
  it('single triangle has 2', () => expect(orientations(one, ALL).length).toBe(2));
  it('hexagon has 1', () => expect(orientations(hex6, ALL).length).toBe(1));
  it('bar of 4 has 6 with flip, 3 rotate-only, 1 with neither', () => {
    expect(orientations(bar4, ALL).length).toBe(6);
    expect(orientations(bar4, { rotate: true, flip: false }).length).toBe(3);
    expect(orientations(bar4, { rotate: false, flip: false }).length).toBe(1);
  });
  it('normalize is translation invariant', () => {
    const moved = bar4.map((c) => ({ x: c.x + 9, y: c.y - 6 }));
    expect(normalize(moved)).toEqual(normalize(bar4));
  });
  it('shapeKey equal for rotated copy only when rotation allowed', () => {
    const r = orientations(bar4, ALL)[1];
    expect(shapeKey(r, ALL)).toBe(shapeKey(bar4, ALL));
    expect(shapeKey(r, { rotate: false, flip: false })).not.toBe(shapeKey(bar4, { rotate: false, flip: false }));
  });
});

describe('placements', () => {
  it('hexagon fits 7 unique places on N=2', () => {
    const b = makeBoard(2);
    const p = placements(b, hex6, ALL);
    expect(p.length).toBe(7);
    expect(new Set(p.map((x) => x.cells.join(','))).size).toBe(7);
  });
  it('single triangle fits every cell of N=3 exactly once', () => {
    const b = makeBoard(3);
    expect(placements(b, one, ALL).length).toBe(54);
    expect(placements(b, one, { rotate: false, flip: false }).length).toBe(27);
  });
});

describe('solutionKey', () => {
  const b = makeBoard(2);
  const assign = Int16Array.from(b.cells.map((_, i) => (i < 5 ? 0 : i < 13 ? 1 : 2)));
  it('is equal for every rotated/reflected image', () => {
    const k = solutionKey(b, assign);
    for (const perm of symPerms(b)) {
      const img = new Int16Array(assign.length);
      assign.forEach((v, i) => (img[perm[i]] = v));
      expect(solutionKey(b, img)).toBe(k);
    }
  });
  it('ignores piece ids (swapping labels gives same key)', () => {
    const swapped = assign.map((v) => (v === 0 ? 2 : v === 2 ? 0 : v));
    expect(solutionKey(b, swapped)).toBe(solutionKey(b, assign));
  });
  it('differs for a different partition', () => {
    const other = Int16Array.from(b.cells.map((_, i) => (i < 6 ? 0 : i < 13 ? 1 : 2)));
    expect(solutionKey(b, other)).not.toBe(solutionKey(b, assign));
  });
});

import { matchingSym } from '../src/core/pieces.ts';
describe('matchingSym', () => {
  it('finds the symmetry relating two tilings, -1 if none', () => {
    const b = makeBoard(2);
    const a = Int16Array.from(b.cells.map((_, i) => (i < 5 ? 0 : i < 13 ? 1 : 2)));
    const perm = symPerms(b)[7];
    const img = new Int16Array(a.length); a.forEach((v, i) => (img[perm[i]] = v));
    expect(matchingSym(b, a, img)).toBeGreaterThanOrEqual(0);
    const other = Int16Array.from(b.cells.map((_, i) => (i < 6 ? 0 : 1)));
    expect(matchingSym(b, a, other)).toBe(-1);
  });
});

describe('translateTo', () => {
  const board = makeBoard(2);
  const domino = normalize([{ x: 1, y: 1 }, { x: 2, y: 2 }]); // up + down sharing an edge
  it('places the first cell on the anchor and returns board indices', () => {
    const up = board.cells.findIndex((c, i) => isUp(c) && translateTo(board, domino, i) !== null);
    const r = translateTo(board, domino, up)!;
    expect(r).toHaveLength(2);
    expect(r).toContain(up);
  });
  it('rejects an anchor of the wrong parity', () => {
    const down = board.cells.findIndex((c) => !isUp(c));
    expect(translateTo(board, domino, down)).toBeNull();
  });
  it('rejects placements hanging off the board', () => {
    const offs = board.cells.map((c, i) => (isUp(c) ? translateTo(board, domino, i) : 'skip')).filter((r) => r === null);
    expect(offs.length).toBeGreaterThan(0);
  });
});
