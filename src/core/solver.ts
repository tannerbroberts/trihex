import type { Board } from './geometry.ts';
import { type MoveOpts, type Piece, type Placement, allowedSyms, placements, shapeKey } from './pieces.ts';
import { symPerms } from './geometry.ts';

export type SolverEvent =
  | { t: 'place'; piece: number; cells: number[] }
  | { t: 'remove'; piece: number; cells: number[] }
  | { t: 'dead'; reason: string; cells: number[] }
  | { t: 'solution'; assign: Int16Array }
  | { t: 'done'; stats: SolverStats };

export interface SolverStats { nodes: number; dead: number; solutions: number }
export interface SolveOpts { moves: MoveOpts; symmetryBreak?: boolean }

/**
 * Exhaustive search in a fixed piece order (largest first). After every placement the empty
 * board is split into regions; a region is a contradiction if its size can't be summed from the
 * remaining pieces, or if it must hold exactly one piece and matches no remaining shape.
 * `piece` in events is the index into `pieces`.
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
  const keys = pieces.map((p) => shapeKey(p.cells, opts.moves));
  const order = pieces.map((_, i) => i).sort((a, b) => pieces[b].cells.length - pieces[a].cells.length || keys[a].localeCompare(keys[b]) || a - b);
  const classPl = new Map<string, Placement[]>();
  const pl = order.map((i) => {
    if (!classPl.has(keys[i])) classPl.set(keys[i], placements(board, pieces[i].cells, opts.moves));
    return classPl.get(keys[i])!;
  });
  // identical shapes: force increasing placement index (kills permutation duplicates)
  const prevSame = order.map((pi, d) => (d > 0 && keys[order[d - 1]] === keys[pi] ? d - 1 : -1));

  // symmetry breaking: a piece whose shape is unique only takes one placement per orbit
  if (opts.symmetryBreak !== false) {
    const counts = new Map<string, number>();
    keys.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
    const d = order.findIndex((pi) => counts.get(keys[pi]) === 1);
    if (d >= 0) {
      const perms = allowedSyms(opts.moves).map((k) => symPerms(board)[k]);
      const sig = (cells: number[]) => [...cells].sort((a, b) => a - b).join(',');
      pl[d] = pl[d].filter((p) => {
        const me = sig(p.cells);
        return perms.every((perm) => sig(p.cells.map((c) => perm[c])) >= me);
      });
    }
  }

  const occ = new Int16Array(N).fill(-1);
  const remainingSizes = (from: number) => order.slice(from).map((pi) => pieces[pi].cells.length);
  const regionShapeKey = (cells: number[]) => shapeKey(cells.map((c) => board.cells[c]), opts.moves);
  const chosen = new Int32Array(order.length).fill(-1);

  function check(depth: number): { reason: string; cells: number[] } | null {
    const sizes = remainingSizes(depth);
    if (!sizes.length) return null;
    const minSize = Math.min(...sizes);
    const reach = new Uint8Array(N + 1);
    reach[0] = 1;
    for (const s of sizes) for (let v = N; v >= s; v--) if (reach[v - s]) reach[v] = 1;
    const seen = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (occ[i] >= 0 || seen[i]) continue;
      const region = [i];
      seen[i] = 1;
      for (let k = 0; k < region.length; k++)
        for (const n of board.neighbors[region[k]]) if (occ[n] < 0 && !seen[n]) { seen[n] = 1; region.push(n); }
      const s = region.length;
      if (s < minSize) return { reason: `pocket of ${s} smaller than smallest piece (${minSize})`, cells: region };
      if (!reach[s]) return { reason: `pocket of ${s} can't be summed from remaining pieces`, cells: region };
      if (s < 2 * minSize) {
        const rk = regionShapeKey(region);
        if (!order.slice(depth).some((pi) => keys[pi] === rk))
          return { reason: `pocket of ${s} matches no remaining shape`, cells: region };
      }
    }
    return null;
  }

  function* rec(depth: number): Generator<SolverEvent> {
    if (depth === order.length) {
      stats.solutions++;
      yield { t: 'solution', assign: Int16Array.from(occ) };
      return;
    }
    const pi = order[depth];
    const list = pl[depth];
    const start = prevSame[depth] >= 0 ? chosen[prevSame[depth]] + 1 : 0;
    for (let j = start; j < list.length; j++) {
      const cells = list[j].cells;
      let ok = true;
      for (const c of cells) if (occ[c] >= 0) { ok = false; break; }
      if (!ok) continue;
      stats.nodes++;
      for (const c of cells) occ[c] = pi;
      chosen[depth] = j;
      yield { t: 'place', piece: pi, cells };
      const bad = check(depth + 1);
      if (bad) { stats.dead++; yield { t: 'dead', ...bad }; }
      else yield* rec(depth + 1);
      for (const c of cells) occ[c] = -1;
      yield { t: 'remove', piece: pi, cells };
    }
  }

  yield* rec(0);
  yield { t: 'done', stats };
}
