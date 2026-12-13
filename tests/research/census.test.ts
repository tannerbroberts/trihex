import { describe, it, expect } from 'vitest';
import { makeBoard } from '../../src/core/geometry.ts';
import { census, censusEvaluate, connectedPartitions, tilingMultisets } from '../../research/core/census.ts';
import { setFromShapes } from '../../research/core/sets.ts';

function* setPartitions(items: number[]): Generator<number[][]> {
  if (!items.length) { yield []; return; }
  const [first, ...rest] = items;
  for (const p of setPartitions(rest)) {
    yield [[first], ...p];
    for (let i = 0; i < p.length; i++) yield [...p.slice(0, i), [first, ...p[i]], ...p.slice(i + 1)];
  }
}

function connected(block: number[], nb: number[][]): boolean {
  const inBlock = new Set(block);
  const seen = new Set([block[0]]);
  const stack = [block[0]];
  while (stack.length) for (const d of nb[stack.pop()!]) if (inBlock.has(d) && !seen.has(d)) { seen.add(d); stack.push(d); }
  return seen.size === block.length;
}

describe('census', () => {
  it('partitions of H_1 match brute force', () => {
    const b = makeBoard(1);
    const all = [...setPartitions([0, 1, 2, 3, 4, 5])];
    expect(all.length).toBe(203);
    const expected = all.filter((p) => p.every((blk) => connected(blk, b.neighbors))).length;
    const seen = new Set<string>();
    let count = 0;
    for (const lab of connectedPartitions(b)) {
      count++;
      seen.add(Array.from(lab).join(','));
      // labels are the part's lowest cell index
      lab.forEach((l, i) => expect(l).toBeLessThanOrEqual(i));
    }
    expect(count).toBe(expected);
    expect(seen.size).toBe(expected);
    expect(tilingMultisets(b).partitions).toBe(expected);
  });

  it('census H_1', () => {
    const r = census(1, { finderCap: 200000, nodeCap: 2_000_000 });
    for (const rule of ['A', 'B', 'C'] as const) {
      expect(r.best[rule].score).toBe(6);
      expect(r.best[rule].status).toBe('proven');
      expect(r.best[rule].setKeys).toHaveLength(1);
      expect(r.best[rule].setKeys[0].startsWith('6x')).toBe(true);
    }
  });

  it('distinct multisets', () => {
    const r = census(1, { finderCap: 200000, nodeCap: 2_000_000 });
    const keys = r.sets.map((e) => e.setKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(tilingMultisets(makeBoard(1)).multisets.length);
  });

  it('a set that cannot tile is scored 0 without running the finder', () => {
    // three hexagon-ish 8-cell bars cannot tile H_2 (each straight octiamond is too long)
    const bar = Array.from({ length: 8 }, (_, i) => (i % 2 ? { x: 3 * ((i - 1) / 2) + 2, y: 2 } : { x: 3 * (i / 2) + 1, y: 1 }));
    const set = setFromShapes([bar, bar, bar]);
    const e = censusEvaluate(makeBoard(2), set, { finderCap: 2_000_000, nodeCap: 20_000_000 });
    expect(e.candidate).toBe(false);
    expect(e.score).toBe(0);
    expect(e.rules.A).toBeUndefined();
    expect(e.rules.B).toBeUndefined();
  });

  it('runs only the requested rules', () => {
    const tri = [{ x: 1, y: 1 }];
    const e = censusEvaluate(makeBoard(1), setFromShapes(Array.from({ length: 6 }, () => tri)), { finderCap: 1000, nodeCap: 100000, rules: ['B'] });
    expect(e.rules.B).toBe('pass');
    expect(e.rules.A).toBeUndefined();
  });
});
