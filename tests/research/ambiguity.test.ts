import { describe, it, expect } from 'vitest';
import { makeBoard, type Cell } from '../../src/core/geometry.ts';
import { carve } from '../../src/core/carve.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import { setFromShapes, setFromPieces } from '../../research/core/sets.ts';
import { verifyWitness } from '../../research/core/witness.ts';
import { findWitness } from '../../research/core/ambiguity.ts';
import { evaluate } from '../../research/core/evaluate.ts';

const tri: Cell[] = [{ x: 1, y: 1 }];
const lozenge: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }];
const rep = (s: Cell[], k: number) => Array.from({ length: k }, () => s);

describe('ambiguity finder', () => {
  it('finds diamond ambiguity', () => {
    const set = setFromShapes([lozenge, tri, tri]);
    const r = findWitness(set, { rule: 'A', n: 4 });
    expect(r.status).toBe('found');
    if (r.status === 'found') expect(verifyWitness(r.witness, set, { rule: 'A', n: 4 })).toEqual({ ok: true });
  });
  it('single triangles alone are unambiguous', () => {
    expect(findWitness(setFromShapes(rep(tri, 96)), { rule: 'A', n: 4 }).status).toBe('none');
  });
  it('three lozenges: hexagon exception', () => {
    const set = setFromShapes(rep(lozenge, 3));
    expect(findWitness(set, { rule: 'A', n: 1 }).status).toBe('none');
    expect(findWitness(set, { rule: 'A', n: 2 }).status).toBe('found');
  });
  it('rule B respects the board', () => {
    const set = setFromShapes(rep(lozenge, 3));
    expect(findWitness(set, { rule: 'B', n: 1, board: makeBoard(1) }).status).toBe('none');
    expect(findWitness(set, { rule: 'B', n: 2, board: makeBoard(2) }).status).toBe('found');
  });
  it('cap reports capped, and evaluate maps it to open', () => {
    const set = setFromShapes(rep(lozenge, 3));
    expect(findWitness(set, { rule: 'A', n: 2, nodeCap: 1 }).status).toBe('capped');
    const e = evaluate(makeBoard(1), set, { rules: ['A', 'B'], finderCap: 1 });
    expect(e.rules.A).toBe('open');
    expect(e.rules.B).toBe('open');
  });
  const carved = Array.from({ length: 30 }, (_, i) => setFromPieces(carve(makeBoard(2), { min: 2, max: 4 }, mulberry32(i + 1))));
  it('every found witness verifies', () => {
    let found = 0;
    for (const set of carved) {
      const r = findWitness(set, { rule: 'A', n: 2, nodeCap: 200000 });
      if (r.status === 'found') { found++; expect(verifyWitness(r.witness, set, { rule: 'A', n: 2 })).toEqual({ ok: true }); }
      const rb = findWitness(set, { rule: 'B', n: 2, board: makeBoard(2), nodeCap: 200000 });
      if (rb.status === 'found') expect(verifyWitness(rb.witness, set, { rule: 'B', n: 2, board: makeBoard(2) })).toEqual({ ok: true });
    }
    expect(found).toBeGreaterThan(0);
  });
  it('A ⇒ B ⇒ C on H_2', () => {
    for (const set of carved) {
      const e = evaluate(makeBoard(2), set, { rules: ['A', 'B'], finderCap: 200000, nodeCap: 2_000_000 });
      if (e.rules.A === 'pass' && e.rules.B !== 'open') expect(e.rules.B).toBe('pass');
      if (e.rules.B === 'pass' && e.rules.C !== 'open') expect(e.rules.C).toBe('pass');
    }
  });
});

describe('findWitness with shared placements allowed', () => {
  it('never returns two identical tilings (area(set) > 6n²)', () => {
    const pent = [{ x: 1, y: 1 }, { x: -1, y: 2 }, { x: -2, y: 4 }, { x: 1, y: 4 }, { x: -1, y: 5 }];
    const set = setFromShapes([pent, [{ x: 1, y: 1 }], [{ x: 1, y: 1 }]]);
    const r = findWitness(set, { rule: 'A', n: 1 });
    // pentiamond + tri fill a hexagonal region two ways; the spare tri joins it, so it is not excluded
    expect(r.status).toBe('found');
    if (r.status === 'found') expect(verifyWitness(r.witness, set, { rule: 'A', n: 1 })).toEqual({ ok: true });
  });
});

describe('findWitness around the excluded hexagon', () => {
  const hexPiece = makeBoard(1).cells;
  const tri: Cell[] = [{ x: 1, y: 1 }];
  it('a spare shared piece next to H_1 makes a rule-A witness at n = 1', () => {
    const set = setFromShapes([hexPiece, ...Array.from({ length: 7 }, () => tri)]);
    const r = findWitness(set, { rule: 'A', n: 1 });
    expect(r.status).toBe('found');
    if (r.status === 'found') expect(verifyWitness(r.witness, set, { rule: 'A', n: 1 })).toEqual({ ok: true });
  });
  it('{hexagon, tri×6} has no witness at n = 1 besides two hexagons side by side', () => {
    const set = setFromShapes([hexPiece, ...Array.from({ length: 6 }, () => tri)]);
    const r = findWitness(set, { rule: 'A', n: 1 });
    // X = hexagon + 6 tris over two hexagonal regions, Y = the swap: a genuine (disconnectable) witness
    expect(r.status).toBe('found');
    if (r.status === 'found') expect(verifyWitness(r.witness, set, { rule: 'A', n: 1 })).toEqual({ ok: true });
  });
  it('{hexagon, tri×6} at n = 1 under rule B has none (the only ambiguity is the whole board)', () => {
    const set = setFromShapes([hexPiece, ...Array.from({ length: 6 }, () => tri)]);
    expect(findWitness(set, { rule: 'B', n: 1, board: makeBoard(1) }).status).toBe('none');
  });
});
