import { describe, it, expect } from 'vitest';
import { makeBoard, type Cell } from '../../src/core/geometry.ts';
import { setFromShapes, rawSolutions } from '../../research/core/sets.ts';
import { ruleC } from '../../research/core/ruleC.ts';
import { evaluate } from '../../research/core/evaluate.ts';

const tri: Cell[] = [{ x: 1, y: 1 }];
const lozenge: Cell[] = [{ x: 1, y: 1 }, { x: 2, y: 2 }];
const rep = (s: Cell[], k: number) => Array.from({ length: k }, () => s);

describe('rule C', () => {
  it('three lozenges on H_1 pass C', () => {
    const { solutions } = rawSolutions(makeBoard(1), setFromShapes(rep(lozenge, 3)));
    expect(solutions.length).toBe(2);
    expect(ruleC(solutions).verdict).toBe('pass');
  });
  it('single hexagon piece passes C with score 1', () => {
    const e = evaluate(makeBoard(1), setFromShapes([makeBoard(1).cells]));
    expect(e.rules.C).toBe('pass');
    expect(e.score).toBe(1);
    expect(e.candidate).toBe(true);
  });
  it('fails C when a sub-hexagon can be flipped', () => {
    const b = makeBoard(2);
    const { solutions } = rawSolutions(b, setFromShapes([...rep(lozenge, 3), ...rep(tri, 18)]));
    const r = ruleC(solutions);
    expect(r.verdict).toBe('fail');
    if (r.verdict !== 'fail') return;
    expect(r.region.length).toBeGreaterThan(0);
    expect(r.region.length).toBeLessThan(b.cells.length);
  });
  it('capped solve reports open', () => {
    const e = evaluate(makeBoard(2), setFromShapes(rep(lozenge, 12)), { nodeCap: 5 });
    expect(e.capped).toBe(true);
    expect(e.rules.C).toBe('open');
    expect(e.candidate).toBe(false);
  });
  it('non-tiling set is not a candidate', () => {
    const e = evaluate(makeBoard(1), setFromShapes(rep(tri, 5)));
    expect(e.candidate).toBe(false);
    expect(e.score).toBe(0);
  });
});
