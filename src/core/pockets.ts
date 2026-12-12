import type { Board } from './geometry.ts';
import { type MoveOpts, shapeKey } from './pieces.ts';

export interface ClassLeft { key: string; size: number; left: number }
export type Contradiction = { reason: string; cells: number[] };

/**
 * Can `pieceSizes` be split into groups whose sums are exactly `pocketSizes`?
 * Exhausting the search budget answers true, so callers never prune a feasible board.
 */
export function partitionable(pocketSizes: number[], pieceSizes: number[], budget = 20000): boolean {
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  if (sum(pocketSizes) !== sum(pieceSizes)) return false;
  const pieces = [...pieceSizes].sort((a, b) => b - a);
  const rooms = [...pocketSizes];
  let nodes = 0;
  const rec = (i: number): boolean => {
    if (i === pieces.length) return true;
    if (++nodes > budget) throw nodes;
    const p = pieces[i];
    const minAfter = i + 1 < pieces.length ? pieces[pieces.length - 1] : 0;
    const tried = new Set<number>();
    for (let j = 0; j < rooms.length; j++) {
      const r = rooms[j];
      if (r < p || tried.has(r)) continue;
      tried.add(r);
      if (r - p !== 0 && r - p < minAfter) continue;
      rooms[j] -= p;
      const ok = rec(i + 1);
      rooms[j] += p;
      if (ok) return true;
    }
    return false;
  };
  try { return rec(0); } catch { return true; }
}

/**
 * Joint feasibility of the empty pockets against the remaining piece classes: every pocket must be
 * at least the smallest piece, small pockets (< 2×min, so exactly one piece) each claim a copy of
 * their own shape, and the rest must be exactly fillable by the remaining sizes together.
 */
export function checkPockets(board: Board, pockets: number[][], classes: ClassLeft[], moves: MoveOpts): Contradiction | null {
  if (!pockets.length) return null;
  const live = classes.filter((c) => c.left > 0);
  const min = Math.min(...live.map((c) => c.size));
  for (const p of pockets)
    if (p.length < min) return { reason: `pocket of ${p.length} smaller than smallest piece (${min})`, cells: p };
  const left = new Map(live.map((c) => [c.key, c.left]));
  const big: number[][] = [];
  for (const p of pockets) {
    if (p.length >= 2 * min) { big.push(p); continue; }
    const k = shapeKey(p.map((c) => board.cells[c]), moves);
    const n = left.get(k) ?? 0;
    if (n <= 0) return { reason: `pocket of ${p.length} matches no remaining shape`, cells: p };
    left.set(k, n - 1);
  }
  if (!big.length) return null;
  const sizes: number[] = [];
  for (const c of live) for (let i = 0; i < left.get(c.key)!; i++) sizes.push(c.size);
  if (!partitionable(big.map((p) => p.length), sizes))
    return { reason: "pockets can't be filled by the remaining pieces together", cells: big.flat() };
  return null;
}
