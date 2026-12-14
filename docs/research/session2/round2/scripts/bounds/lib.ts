// Round-2 rules library: board H_4, one-sided pieces, R-dist (min distance 5) and R-sym checks.
import { makeBoard, type Cell } from '../../../../../../src/core/geometry.ts';
import { placements, orientations, shapeKey, normalize, type MoveOpts } from '../../../../../../src/core/pieces.ts';
import { DLX } from '../../../scripts/agent-kbound/dlx.ts';

export const ROT: MoveOpts = { rotate: true, flip: false };
export const B = makeBoard(4);
export const N = B.cells.length; // 96
export const NB = B.neighbors;

/** A piece = one-sided shape; pl = its placements on H_4 as sorted cell-index arrays. */
export interface P { name: string; cells: Cell[]; size: number; key: string; o: number; pl: number[][] }
export function mkPiece(cells: Cell[], name = ''): P {
  const n = normalize(cells);
  return { name, cells: n, size: n.length, key: shapeKey(n, ROT), o: orientations(n, ROT).length, pl: placements(B, n, ROT).map((p) => p.cells) };
}

/** Enumerate all raw solutions (each as array: piece i -> sorted cells). */
export function solveAll(ps: P[], onSol: (sol: number[][]) => boolean | void, nodeCap = Infinity) {
  const rows: [number, number[]][] = []; let cap = 1000;
  ps.forEach((p, i) => p.pl.forEach((c) => { rows.push([i, c]); cap += c.length + 2; }));
  const X = new DLX(N + ps.length, 0, cap);
  rows.forEach(([i, c], r) => X.addRow(r, [...c, N + i]));
  return X.solve((rs) => { const sol: number[][] = ps.map(() => []); for (const r of rs) sol[rows[r][0]] = rows[r][1]; return onSol(sol); }, nodeCap);
}

/** Count refills (cap) of the hole by the given pieces. */
export function refill(hole: Set<number>, pcs: P[], cap = 2): number {
  const cand = pcs.map((p) => p.pl.filter((c) => c.every((x) => hole.has(x))));
  const cells = [...hole].sort((a, b) => a - b);
  let count = 0; const used = pcs.map(() => false); const filled = new Set<number>();
  const rec = () => {
    if (count >= cap) return;
    let first = -1; for (const c of cells) if (!filled.has(c)) { first = c; break; }
    if (first < 0) { count++; return; }
    for (let p = 0; p < pcs.length; p++) {
      if (used[p]) continue;
      for (const pc of cand[p]) {
        if (!pc.includes(first) || pc.some((x) => filled.has(x))) continue;
        used[p] = true; pc.forEach((x) => filled.add(x)); rec(); used[p] = false; pc.forEach((x) => filled.delete(x));
        if (count >= cap) return;
      }
    }
  };
  rec(); return count;
}

/** Rotational symmetry fold of a cell-index set about its own centre: 1 (none), 2, 3 or 6. */
export function fold(cellIdx: Iterable<number>): number {
  const cs = [...cellIdx].map((i) => B.cells[i]); const n = cs.length;
  let sx = 0, sy = 0; for (const c of cs) { sx += c.x; sy += c.y; }
  const d = new Set(cs.map((c) => `${n * c.x - sx},${n * c.y - sy}`));
  const has = (f: (x: number, y: number) => [number, number]) => cs.every((c) => { const [x, y] = f(n * c.x - sx, n * c.y - sy); return d.has(`${x},${y}`); });
  const r2 = has((x, y) => [-x, -y]); const r3 = has((x, y) => [-x - y, x]);
  return r2 && r3 ? 6 : r3 ? 3 : r2 ? 2 : 1;
}

/** Piece adjacency of a solution. */
export function adjacency(sol: number[][]): Set<number>[] {
  const owner = new Int16Array(N).fill(-1); sol.forEach((c, i) => c.forEach((x) => (owner[x] = i)));
  const adj = sol.map(() => new Set<number>());
  for (let x = 0; x < N; x++) if (owner[x] >= 0) for (const y of NB[x]) if (owner[y] >= 0 && owner[y] !== owner[x]) adj[owner[x]].add(owner[y]);
  return adj;
}

export type Viol = { kind: 'dist' | 'sym'; pieces: number[]; info: string };

/** R-dist on one solution: some set Q of 2..4 pieces (|Q| < k) whose hole refills in >= 2 ways. */
export function distViolation(sol: number[][], ps: P[], maxM = 4, must?: number): Viol | null {
  const k = sol.length;
  const idx = sol.map((_, i) => i).filter((i) => sol[i].length);
  const kk = idx.length;
  const test = (Q: number[]): Viol | null => {
    if (Q.length >= k) return null; // whole-board exemption
    if (must !== undefined && !Q.includes(must)) return null;
    const hole = new Set(Q.flatMap((i) => sol[i]));
    return refill(hole, Q.map((i) => ps[i]), 2) >= 2 ? { kind: 'dist', pieces: Q, info: `${Q.length}-swap` } : null;
  };
  for (let a = 0; a < kk; a++) for (let b = a + 1; b < kk; b++) {
    let v = test([idx[a], idx[b]]); if (v) return v;
    if (maxM >= 3) for (let c = b + 1; c < kk; c++) {
      v = test([idx[a], idx[b], idx[c]]); if (v) return v;
      if (maxM >= 4) for (let d = c + 1; d < kk; d++) { v = test([idx[a], idx[b], idx[c], idx[d]]); if (v) return v; }
    }
  }
  return null;
}

/** R-sym on one solution: an edge-connected union of >= 2 pieces, not the whole board, with rotational symmetry. */
export function symViolation(sol: number[][], maxPieces = Infinity, must?: number): Viol | null {
  const k = sol.length; const adj = adjacency(sol);
  const placed = sol.map((c, i) => i).filter((i) => sol[i].length);
  const total = sol.reduce((t, c) => t + c.length, 0);
  const seen = new Set<string>();
  let frontier: number[][] = (must !== undefined ? [must] : placed).map((i) => [i]);
  while (frontier.length) {
    const next: number[][] = [];
    for (const m of frontier) for (const i of m) for (const j of adj[i]) {
      if (m.includes(j)) continue;
      const m2 = [...m, j].sort((a, b) => a - b); const key = m2.join(',');
      if (seen.has(key)) continue; seen.add(key);
      const cells = m2.flatMap((t) => sol[t]);
      if (!(m2.length === k && cells.length === N) && !(cells.length === N)) {
        const f = fold(cells); if (f > 1) return { kind: 'sym', pieces: m2, info: `${m2.length} pieces, ${cells.length} cells, ${f}-fold` };
      }
      if (m2.length < maxPieces) next.push(m2);
    }
    frontier = next;
  }
  void total; return null;
}

export const cellsOf = (txt: string): Cell[] => txt.trim().replace(/^\[\d+\]\s+/, '').split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
export const placedOf = (txt: string): Cell[][] => txt.trim().split('\n').map((l) => [...l.matchAll(/\((-?\d+),(-?\d+)\)/g)].map((m) => ({ x: +m[1], y: +m[2] })));
