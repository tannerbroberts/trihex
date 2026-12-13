import type { Board } from '../../src/core/geometry.ts';
import { placements } from '../../src/core/pieces.ts';
import { ALL, type ShapeSet, pieceCount } from './sets.ts';

const placementCache = new Map<string, number[][]>();
/** Number of placements of the set's shapes (on the board) covering each cell. */
export function coverCounts(board: Board, set: ShapeSet): number[] {
  const cnt = new Array<number>(board.cells.length).fill(0);
  for (const c of set) {
    const k = `${board.n}:${c.key}`;
    let pl = placementCache.get(k);
    if (!pl) { pl = placements(board, c.cells, ALL).map((p) => p.cells); placementCache.set(k, pl); }
    for (const p of pl) for (const i of p) cnt[i]++;
  }
  return cnt;
}

/**
 * L-cover: distinct raw solutions of a C-valid set share no placement, so each covers cell c with a
 * different placement: raw ≤ min_c P(c). Hence score ≤ |M| · min_c P(c) for every C-valid set
 * (and so for A- and B-valid sets, by A ⇒ B ⇒ C).
 */
export function cellCoverBound(board: Board, set: ShapeSet): { bound: number; cell: number } {
  const cnt = coverCounts(board, set);
  let cell = 0;
  for (let i = 1; i < cnt.length; i++) if (cnt[i] < cnt[cell]) cell = i;
  return { bound: cnt[cell], cell };
}
export const scoreUpperBound = (board: Board, set: ShapeSet) => pieceCount(set) * cellCoverBound(board, set).bound;
