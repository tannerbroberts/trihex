import { describe, it, expect } from 'vitest';
import { makeBoard, type Cell } from '../../src/core/geometry.ts';
import { setFromShapes, area, pieceCount, contains, rawSolutions, scoreOf, setKey } from '../../research/core/sets.ts';

const tri: Cell[] = [{ x: 1, y: 1 }];
const lozenge: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }];
const strip: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 1 }, { x: 5, y: 2 }];
const mirror = (cs: Cell[]) => cs.map((c) => ({ x: c.y, y: c.x }));
const rep = (s: Cell[], k: number) => Array.from({ length: k }, () => s);

function scoreSet(n: number, shapes: Cell[][]) {
  const b = makeBoard(n);
  const set = setFromShapes(shapes);
  const { solutions, capped } = rawSolutions(b, set);
  expect(capped).toBe(false);
  return scoreOf(b, solutions, set);
}

describe('set model and scoring', () => {
  it('scores 6 single triangles on H_1', () => {
    expect(scoreSet(1, rep(tri, 6))).toEqual({ raw: 1, unique: 1, score: 6 });
  });
  it('scores the single hexagon piece on H_1', () => {
    expect(scoreSet(1, [makeBoard(1).cells])).toEqual({ raw: 1, unique: 1, score: 1 });
  });
  it('scores three lozenges on H_1', () => {
    expect(scoreSet(1, rep(lozenge, 3))).toEqual({ raw: 2, unique: 1, score: 3 });
  });
  it('scores 96 single triangles on H_4', () => {
    expect(scoreSet(4, rep(tri, 96)).score).toBe(96);
  });
  it('treats mirror shapes as one class', () => {
    const set = setFromShapes([strip, mirror(strip)]);
    expect(set.length).toBe(1);
    expect(set[0].count).toBe(2);
    expect(pieceCount(set)).toBe(2);
    expect(area(set)).toBe(8);
  });
  it('contains compares per-shape counts', () => {
    const big = setFromShapes([tri, tri, lozenge]);
    expect(contains(big, setFromShapes([tri, lozenge]))).toBe(true);
    expect(contains(big, setFromShapes([tri, tri, tri]))).toBe(false);
  });
  it('setKey is order independent', () => {
    expect(setKey(setFromShapes([tri, lozenge, tri]))).toBe(setKey(setFromShapes([lozenge, tri, tri])));
  });
  it('area mismatch yields no solutions without throwing', () => {
    expect(rawSolutions(makeBoard(1), setFromShapes(rep(tri, 5)))).toEqual({ solutions: [], capped: false });
  });
});
