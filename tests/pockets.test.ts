import { describe, expect, it } from 'vitest';
import { makeBoard, type Board } from '../src/core/geometry.ts';
import { shapeKey } from '../src/core/pieces.ts';
import { checkPockets, partitionable } from '../src/core/pockets.ts';

const ALL = { rotate: true, flip: true };
const key = (b: Board, cells: number[]) => shapeKey(cells.map((c) => b.cells[c]), ALL);

describe('partitionable', () => {
  it('rejects pocket sizes the pieces can only fill one at a time', () => {
    expect(partitionable([2, 2, 5], [2, 3, 4])).toBe(false);
  });
  it('accepts exact groupings', () => {
    expect(partitionable([5, 3], [2, 3, 3])).toBe(true);
    expect(partitionable([], [])).toBe(true);
    expect(partitionable([6], [1, 1, 1, 1, 1, 1])).toBe(true);
  });
  it('treats an exhausted budget as feasible', () => {
    expect(partitionable([7, 7], [3, 4, 2, 5], 1)).toBe(true);
  });
});

describe('checkPockets', () => {
  const b = makeBoard(2);
  const pair = (c: number) => [c, b.neighbors[c][0]];
  // two disjoint diamonds + five other cells
  const A = pair(0);
  const x = b.cells.findIndex((_, i) => !A.includes(i) && !A.includes(b.neighbors[i][0]) && !A.some((a) => b.neighbors[a].includes(i)));
  const B = pair(x);
  const rest = b.cells.map((_, i) => i).filter((i) => !A.includes(i) && !B.includes(i)).slice(0, 5);
  const dk = key(b, A);

  it('fails two diamond pockets with only one diamond left', () => {
    const r = checkPockets(b, [A, B, rest], [{ key: dk, size: 2, left: 1 }, { key: 'k3', size: 3, left: 1 }, { key: 'k4', size: 4, left: 1 }], ALL);
    expect(r?.reason).toBe('pocket of 2 matches no remaining shape');
  });
  it('passes when there are two diamonds', () => {
    expect(checkPockets(b, [A, B, rest], [{ key: dk, size: 2, left: 2 }, { key: 'k5', size: 5, left: 1 }], ALL)).toBeNull();
  });
  it('fails a pocket smaller than the smallest piece', () => {
    expect(checkPockets(b, [[0]], [{ key: dk, size: 2, left: 1 }], ALL)?.reason).toBe('pocket of 1 smaller than smallest piece (2)');
  });
  it('fails pockets the remaining sizes cannot fill together', () => {
    const six = b.cells.map((_, i) => i).slice(0, 6);
    const r = checkPockets(b, [six], [{ key: 'k2', size: 2, left: 1 }, { key: 'k3', size: 3, left: 1 }], ALL);
    expect(r?.reason).toBe("pockets can't be filled by the remaining pieces together");
    expect(r?.cells.length).toBe(6);
  });
  it('accepts single-triangle pieces', () => {
    expect(checkPockets(b, [[0]], [{ key: key(b, [0]), size: 1, left: 1 }], ALL)).toBeNull();
  });
});
