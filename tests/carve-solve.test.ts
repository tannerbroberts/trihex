import { describe, it, expect } from 'vitest';
import { makeBoard, cellKey, type Board, type Cell } from '../src/core/geometry.ts';
import { carve } from '../src/core/carve.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { solve, type SolverEvent } from '../src/core/solver.ts';
import { placements, solutionKey, type Piece } from '../src/core/pieces.ts';

const ALL = { rotate: true, flip: true };

function connected(board: Board, cells: Cell[]) {
  const idx = new Set(cells.map((c) => board.index.get(cellKey(c))!));
  const start = [...idx][0];
  const seen = new Set([start]);
  const st = [start];
  while (st.length) for (const n of board.neighbors[st.pop()!]) if (idx.has(n) && !seen.has(n)) { seen.add(n); st.push(n); }
  return seen.size === idx.size;
}

describe('carve', () => {
  it('covers every cell exactly once with connected pieces, sizes within bounds (+merge slack)', () => {
    for (const n of [1, 2, 3, 4]) for (let seed = 1; seed <= 50; seed++) {
      const b = makeBoard(n);
      const pieces = carve(b, { min: 3, max: 6 }, mulberry32(seed));
      const all = pieces.flatMap((p) => p.cells.map(cellKey));
      expect(all.length).toBe(b.cells.length);
      expect(new Set(all).size).toBe(b.cells.length);
      for (const p of pieces) {
        expect(connected(b, p.cells)).toBe(true);
        expect(p.cells.length).toBeLessThanOrEqual(6 + 2);
        expect(p.cells.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it('keeps preset (manually drawn) pieces untouched', () => {
    const b = makeBoard(2);
    const preset = new Int16Array(b.cells.length).fill(-1);
    preset[0] = 0; preset[b.neighbors[0][0]] = 0;
    const pieces = carve(b, { min: 3, max: 5 }, mulberry32(7), preset);
    const p0 = pieces.find((p) => p.id === 0)!;
    expect(p0.cells.length).toBe(2);
  });
});

function collect(gen: Generator<SolverEvent>, limit = Infinity) {
  const sols: Int16Array[] = [];
  for (const e of gen) { if (e.t === 'solution') { sols.push(e.assign); if (sols.length >= limit) break; } }
  return sols;
}

/** Plain first-empty-cell backtracking, no pruning, no symmetry breaking. */
function bruteKeys(b: Board, pieces: Piece[]) {
  const pl = pieces.map((p) => placements(b, p.cells, ALL));
  const occ = new Int16Array(b.cells.length).fill(-1);
  const used = pieces.map(() => false);
  const keys = new Set<string>();
  const rec = () => {
    const e = occ.indexOf(-1);
    if (e < 0) { keys.add(solutionKey(b, occ)); return; }
    for (let i = 0; i < pieces.length; i++) if (!used[i]) for (const p of pl[i]) {
      if (!p.cells.includes(e) || p.cells.some((c) => occ[c] >= 0)) continue;
      used[i] = true; p.cells.forEach((c) => (occ[c] = i)); rec(); p.cells.forEach((c) => (occ[c] = -1)); used[i] = false;
    }
  };
  rec();
  return keys;
}

describe('solve', () => {
  it('finds a solution for every carved set (N ≤ 3)', () => {
    for (const n of [1, 2, 3]) for (let seed = 1; seed <= 8; seed++) {
      const b = makeBoard(n);
      const pieces = carve(b, { min: 4, max: 7 }, mulberry32(seed));
      expect(collect(solve(b, pieces, { moves: ALL }), 1).length).toBe(1);
    }
  });
  it('distinct-solution set equals brute force on N=2', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const b = makeBoard(2);
      const pieces = carve(b, { min: 3, max: 6 }, mulberry32(seed * 13));
      const mine = new Set(collect(solve(b, pieces, { moves: ALL })).map((a) => solutionKey(b, a)));
      expect([...mine].sort()).toEqual([...bruteKeys(b, pieces)].sort());
    }
  });
  it('each solution is a full valid tiling', () => {
    const b = makeBoard(2);
    const pieces = carve(b, { min: 3, max: 5 }, mulberry32(99));
    for (const a of collect(solve(b, pieces, { moves: ALL }), 5)) expect([...a].every((v) => v >= 0)).toBe(true);
  });
  it('reports a dead region when a single-triangle hole is walled off', () => {
    const b = makeBoard(2);
    const pieces = carve(b, { min: 3, max: 6 }, mulberry32(3));
    const reasons = new Set<string>();
    for (const e of solve(b, pieces, { moves: ALL })) if (e.t === 'dead') reasons.add(e.reason);
    expect(reasons.size).toBeGreaterThan(0);
  });
  const bench = () => [1, 2, 3, 4, 5, 6].map((seed) => {
    const b = makeBoard(3);
    const pieces = carve(b, { min: 4, max: 7 }, mulberry32(seed));
    let raw = 0; let nodes = 0;
    for (const e of solve(b, pieces, { moves: ALL })) { if (e.t === 'solution') raw++; if (e.t === 'done') nodes = e.stats.nodes; }
    return { raw, nodes };
  });
  it('matches old solution counts and prunes far harder than piece-order search', () => {
    const r = bench();
    expect(r.map((x) => x.raw)).toEqual([872, 17, 2795, 738, 608, 1639]);
    const old = [157826, 44384, 803899, 52904, 775588, 1148508];
    const sum = (a: number[]) => a.reduce((t, v) => t + v, 0);
    expect(sum(r.map((x) => x.nodes))).toBeLessThan(sum(old) / 5);
  }, 60_000);
  it('reports an uncoverable triangle', () => {
    const reasons = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const b = makeBoard(2);
      for (const e of solve(b, carve(b, { min: 3, max: 6 }, mulberry32(seed)), { moves: ALL })) if (e.t === 'dead') reasons.add(e.reason);
    }
    expect(reasons.has("triangle can't be covered by any remaining piece")).toBe(true);
  });
  it('identical pieces are not permuted', () => {
    const b = makeBoard(1);
    const singles: Piece[] = b.cells.map((_, i) => ({ id: i, cells: [b.cells[0]] }));
    expect(collect(solve(b, singles, { moves: ALL, symmetryBreak: false })).length).toBe(1);
    const diamond = [b.cells[0], b.cells[b.neighbors[0][0]]];
    const diamonds: Piece[] = [0, 1, 2].map((id) => ({ id, cells: diamond }));
    const sols = collect(solve(b, diamonds, { moves: ALL, symmetryBreak: false }));
    expect(sols.length).toBe(2);
    expect([...new Set(sols.map((a) => solutionKey(b, a)))].sort()).toEqual([...bruteKeys(b, diamonds)].sort());
  });
  it('wrong total still reports coverage', () => {
    const b = makeBoard(2);
    const pieces: Piece[] = b.cells.slice(1).map((c, id) => ({ id, cells: [c] }));
    const ev = [...solve(b, pieces, { moves: ALL })];
    expect(ev[0]).toMatchObject({ t: 'dead', reason: 'pieces cover 23 of 24 triangles' });
    expect(ev[ev.length - 1].t).toBe('done');
  });
  it('symmetryBreak:false matches the old count', () => {
    const b = makeBoard(2);
    const pieces = carve(b, { min: 3, max: 6 }, mulberry32(3));
    expect(collect(solve(b, pieces, { moves: ALL, symmetryBreak: false })).length).toBe(192);
  });
});
