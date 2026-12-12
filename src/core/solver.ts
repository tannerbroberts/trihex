import type { Board } from './geometry.ts';
import { type MoveOpts, type Piece, type Placement, allowedSyms, placements, shapeKey } from './pieces.ts';
import { symPerms } from './geometry.ts';
import { type ClassLeft, checkPockets } from './pockets.ts';

export type SolverEvent =
  | { t: 'place'; piece: number; cells: number[] }
  | { t: 'remove'; piece: number; cells: number[] }
  | { t: 'dead'; reason: string; cells: number[] }
  | { t: 'solution'; assign: Int16Array }
  | { t: 'done'; stats: SolverStats };

export interface SolverStats { nodes: number; dead: number; solutions: number }
export interface SolveOpts { moves: MoveOpts; symmetryBreak?: boolean }

/**
 * Exhaustive exact-cover search. Pieces with the same shape form one class with a copy count, so
 * identical pieces are never permuted. Each step branches on the empty triangle with the fewest
 * live placements (a triangle with none is a dead end), and after every placement the empty
 * pockets are checked jointly against the remaining pieces (see `checkPockets`).
 * `piece` in events is the index into `pieces`; a class hands out its lowest unused index.
 */
export function* solve(board: Board, pieces: Piece[], opts: SolveOpts): Generator<SolverEvent> {
  const N = board.cells.length;
  const stats: SolverStats = { nodes: 0, dead: 0, solutions: 0 };
  const total = pieces.reduce((s, p) => s + p.cells.length, 0);
  if (total !== N) {
    yield { t: 'dead', reason: `pieces cover ${total} of ${N} triangles`, cells: [] };
    yield { t: 'done', stats };
    return;
  }
  interface Cls { key: string; size: number; idx: number[]; used: number; pl: Placement[] }
  const byKey = new Map<string, Cls>();
  pieces.forEach((p, i) => {
    const key = shapeKey(p.cells, opts.moves);
    let c = byKey.get(key);
    if (!c) byKey.set(key, (c = { key, size: p.cells.length, idx: [], used: 0, pl: placements(board, p.cells, opts.moves) }));
    c.idx.push(i);
  });
  const classes = [...byKey.values()].sort((a, b) => b.size - a.size || a.key.localeCompare(b.key));

  // symmetry breaking: the first class with a single copy only takes one placement per orbit, and
  // is placed first so the cut applies at the root rather than after the rest of the board is built
  let anchor: Cls | undefined;
  if (opts.symmetryBreak !== false) {
    const c = (anchor = classes.find((k) => k.idx.length === 1));
    if (c) {
      const perms = allowedSyms(opts.moves).map((k) => symPerms(board)[k]);
      const sig = (cells: number[]) => [...cells].sort((a, b) => a - b).join(',');
      c.pl = c.pl.filter((p) => {
        const me = sig(p.cells);
        return perms.every((perm) => sig(p.cells.map((x) => perm[x])) >= me);
      });
    }
  }

  const cover: { c: Cls; cells: number[] }[][] = board.cells.map(() => []);
  for (const c of classes) for (const p of c.pl) for (const x of p.cells) cover[x].push({ c, cells: p.cells });

  const occ = new Int16Array(N).fill(-1);
  let filled = 0;
  const fits = (cells: number[]) => { for (const x of cells) if (occ[x] >= 0) return false; return true; };
  const live = (k: { c: Cls; cells: number[] }) => k.c.used < k.c.idx.length && fits(k.cells);

  function pockets(): number[][] {
    const seen = new Uint8Array(N);
    const out: number[][] = [];
    for (let i = 0; i < N; i++) {
      if (occ[i] >= 0 || seen[i]) continue;
      const region = [i];
      seen[i] = 1;
      for (let k = 0; k < region.length; k++)
        for (const n of board.neighbors[region[k]]) if (occ[n] < 0 && !seen[n]) { seen[n] = 1; region.push(n); }
      out.push(region);
    }
    return out;
  }
  const left = (): ClassLeft[] => classes.map((c) => ({ key: c.key, size: c.size, left: c.idx.length - c.used }));

  function* tryPlace(k: { c: Cls; cells: number[] }): Generator<SolverEvent> {
    const pi = k.c.idx[k.c.used++];
    for (const x of k.cells) occ[x] = pi;
    filled += k.cells.length;
    stats.nodes++;
    yield { t: 'place', piece: pi, cells: k.cells };
    const bad = checkPockets(board, pockets(), left(), opts.moves);
    if (bad) { stats.dead++; yield { t: 'dead', ...bad }; }
    else yield* rec();
    for (const x of k.cells) occ[x] = -1;
    filled -= k.cells.length;
    k.c.used--;
    yield { t: 'remove', piece: pi, cells: k.cells };
  }

  function* rec(): Generator<SolverEvent> {
    if (filled === N) {
      stats.solutions++;
      yield { t: 'solution', assign: Int16Array.from(occ) };
      return;
    }
    let best = -1, bestCount = Infinity;
    for (let i = 0; i < N && bestCount > 0; i++) {
      if (occ[i] >= 0) continue;
      let n = 0;
      for (const k of cover[i]) if (live(k) && ++n >= bestCount) break;
      if (n < bestCount) { best = i; bestCount = n; }
    }
    if (bestCount === 0) {
      stats.dead++;
      yield { t: 'dead', reason: "triangle can't be covered by any remaining piece", cells: [best] };
      return;
    }
    for (const k of cover[best].filter(live)) yield* tryPlace(k);
  }

  if (anchor) for (const p of anchor.pl) yield* tryPlace({ c: anchor, cells: p.cells });
  else yield* rec();
  yield { t: 'done', stats };
}
