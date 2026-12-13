import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { makeBoard } from '../../src/core/geometry.ts';
import { carve } from '../../src/core/carve.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import { cellCoverBound, scoreUpperBound } from '../../research/core/bounds.ts';
import { type Lemma, forbiddenBy, loadLemmas } from '../../research/core/lemmas.ts';
import { rawSolutions, setFromPieces, setFromShapes } from '../../research/core/sets.ts';
import { ruleC } from '../../research/core/ruleC.ts';

const tri = [{ x: 1, y: 1 }];
const loz = [{ x: 1, y: 1 }, { x: 2, y: 2 }];

describe('lemmas', () => {
  it('bound holds on C-valid sets', () => {
    let checked = 0;
    for (const [n, seeds] of [[2, 40], [3, 8]] as const)
      for (let seed = 1; seed <= seeds; seed++) {
        const b = makeBoard(n);
        const set = setFromPieces(carve(b, { min: 3, max: 6 }, mulberry32(seed)));
        const { solutions, capped } = rawSolutions(b, set, 200_000);
        if (capped || ruleC(solutions).verdict !== 'pass') continue;
        checked++;
        expect(solutions.length).toBeLessThanOrEqual(cellCoverBound(b, set).bound);
        expect(scoreUpperBound(b, set)).toBeGreaterThanOrEqual(solutions.length);
      }
    expect(checked).toBeGreaterThan(0);
  }, 120_000);

  it('forbiddenBy detects containment', () => {
    const lemma: Lemma = { id: 'T', statement: 'lozenge = 2 triangles', rules: ['A', 'B'], kind: 'forbidden',
      requires: setFromShapes([loz, tri, tri]), checks: ['test'] };
    const big = setFromShapes([loz, tri, tri, tri, tri, tri, [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 4, y: 1 }]]);
    expect(forbiddenBy(big, [lemma], 'A', 4)?.id).toBe('T');
    expect(forbiddenBy(big, [lemma], 'B', 4)?.id).toBe('T');
    expect(forbiddenBy(setFromShapes(Array.from({ length: 96 }, () => tri)), [lemma], 'A', 4)).toBeNull();
    expect(forbiddenBy(big, [{ ...lemma, rules: ['A'] }], 'B', 4)).toBeNull();
  });

  it('hand lemmas present', () => {
    const ids = new Map(loadLemmas().map((l) => [l.id, l]));
    for (const id of ['L-chain', 'L-mono', 'L-noshare', 'L-cover']) {
      const l = ids.get(id);
      expect(l, id).toBeDefined();
      expect(l!.proof!.length).toBeGreaterThan(0);
      expect(l!.checks.length).toBeGreaterThan(0);
    }
  });

  it('lemmas agree with census', () => {
    const lemmas = loadLemmas();
    for (const n of [1, 2]) {
      const file = `research/out/census-N${n}.json`;
      expect(existsSync(file)).toBe(true);
      const census = JSON.parse(readFileSync(file, 'utf8'));
      for (const row of census.rows) {
        if (row.rules.A !== 'pass') continue;
        const set = row.setKey.split('|').map((part: string) => {
          const [count, key] = [Number(part.slice(0, part.indexOf('x'))), part.slice(part.indexOf('x') + 1)];
          const cells = key.split(';').map((c: string) => { const [x, y] = c.split(',').map(Number); return { x, y }; });
          return { key, cells, count };
        });
        expect(forbiddenBy(set, lemmas, 'A', n), row.setKey).toBeNull();
              }
    }
  });
});
