import { type Board, type Cell, cellKey, isUp } from '../../src/core/geometry.ts';
import { orientations } from '../../src/core/pieces.ts';
import { ALL, type ShapeSet, area } from './sets.ts';
import { type Witness, isHexagonRegion } from './witness.ts';

export type FinderResult =
  | { status: 'found'; witness: Witness; nodes: number }
  | { status: 'none'; nodes: number }
  | { status: 'capped'; nodes: number };
export interface FinderOpts { rule: 'A' | 'B'; n: number; board?: Board; nodeCap?: number }

const OFF = 1 << 11;
/** Numeric cell key ordered like (y, x): smaller key = lower cell. */
const K = (x: number, y: number) => (y + OFF) * (1 << 12) + (x + OFF);
class Capped { }

/**
 * Search for two different tilings of one region by sub-multisets of `set`.
 *
 * The minimal witness region R has a lowest cell r (in (y, x) order). Side X's piece covering r is
 * the root; no cell below r may ever be used. Then the lowest cell covered by exactly one side must
 * be covered by the other, which fixes the next branch. Both sides draw independently on the set's
 * copies. Placements identical to one on the other side are skipped: shared pieces can be removed
 * from a witness without making it invalid (the guard below keeps that sound when a set has more
 * area than the hexagon the exception protects). 'none' is only returned when the tree is exhausted.
 */
export function findWitness(set: ShapeSet, opts: FinderOpts): FinderResult {
  const cap = opts.nodeCap ?? Infinity;
  const board = opts.rule === 'B' ? opts.board : undefined;
  if (opts.rule === 'B' && !board) throw new Error('rule B needs a board');
  const hexArea = 6 * opts.n * opts.n;
  const skipShared = opts.rule === 'B' || area(set) <= hexArea;
  const classes = set.map((c) => ({ count: c.count, size: c.cells.length, orients: orientations(c.cells, ALL) }));
  const onBoard = board ? new Set(board.cells.map((c) => K(c.x, c.y))) : null;

  interface Placed { cls: number; cells: Cell[]; keys: number[]; sig: string }
  const sides = [0, 1].map(() => ({
    cover: new Set<number>(), used: classes.map(() => 0), placed: [] as Placed[], sigs: new Set<string>(),
    left: area(set),
  }));
  const diff = new Set<number>();
  let rootKey = 0;
  let nodes = 0;

  const place = (s: number, p: Placed) => {
    const S = sides[s], T = sides[1 - s];
    S.used[p.cls]++; S.placed.push(p); S.sigs.add(p.sig); S.left -= p.keys.length;
    for (const k of p.keys) { S.cover.add(k); if (T.cover.has(k)) diff.delete(k); else diff.add(k); }
  };
  const unplace = (s: number) => {
    const S = sides[s], T = sides[1 - s];
    const p = S.placed.pop()!;
    S.used[p.cls]--; S.sigs.delete(p.sig); S.left += p.keys.length;
    for (const k of p.keys) { S.cover.delete(k); if (T.cover.has(k)) diff.add(k); else diff.delete(k); }
  };
  const makePlaced = (cls: number, cells: Cell[]): Placed | null => {
    const keys = cells.map((c) => K(c.x, c.y));
    for (const k of keys) if (k < rootKey || (onBoard && !onBoard.has(k))) return null;
    return { cls, cells, keys, sig: [...keys].sort((a, b) => a - b).join(',') };
  };

  const excluded = (region: Cell[]) =>
    opts.rule === 'A' ? isHexagonRegion(region, opts.n) : region.length === board!.cells.length;

  const rec = (): Witness | null => {
    if (++nodes > cap) throw new Capped();
    if (diff.size === 0) {
      const w = { x: sides[0].placed.map((p) => p.cells), y: sides[1].placed.map((p) => p.cells) };
      return excluded(w.x.flat()) ? null : w;
    }
    // area bound: each side must still be able to cover what only the other side covers
    let onlyX = 0;
    for (const k of diff) if (sides[0].cover.has(k)) onlyX++;
    if (onlyX > sides[1].left || diff.size - onlyX > sides[0].left) return null;
    let f = Infinity;
    for (const k of diff) if (k < f) f = k;
    const s = sides[0].cover.has(f) ? 1 : 0; // the side that must cover f
    const S = sides[s], T = sides[1 - s];
    const fx = (f % (1 << 12)) - OFF, fy = Math.floor(f / (1 << 12)) - OFF;
    const fUp = isUp({ x: fx, y: fy });
    for (let ci = 0; ci < classes.length; ci++) {
      if (S.used[ci] >= classes[ci].count) continue;
      for (const o of classes[ci].orients)
        for (const a of o) {
          if (isUp(a) !== fUp) continue;
          const dx = fx - a.x, dy = fy - a.y;
          const cells = o.map((c) => ({ x: c.x + dx, y: c.y + dy }));
          const p = makePlaced(ci, cells);
          if (!p || p.keys.some((k) => S.cover.has(k))) continue;
          if (skipShared && T.sigs.has(p.sig)) continue;
          place(s, p);
          const w = rec();
          unplace(s);
          if (w) return w;
        }
    }
    return null;
  };

  const anchors: Cell[] = board ? board.cells : [{ x: 1, y: 1 }, { x: 2, y: 2 }];
  try {
    for (const r of anchors)
      for (let ci = 0; ci < classes.length; ci++)
        for (const o of classes[ci].orients) {
          // o is normalized: o[0] is its lowest cell, at (1,1) or (2,2)
          if (isUp(o[0]) !== isUp(r)) continue;
          const dx = r.x - o[0].x, dy = r.y - o[0].y;
          rootKey = K(r.x, r.y);
          const p = makePlaced(ci, o.map((c) => ({ x: c.x + dx, y: c.y + dy })));
          if (!p) continue;
          place(0, p);
          const w = rec();
          unplace(0);
          if (w) return { status: 'found', witness: w, nodes };
        }
  } catch (e) {
    if (e instanceof Capped) return { status: 'capped', nodes };
    throw e;
  }
  return { status: 'none', nodes };
}

export const cellsKey = (cells: Cell[]) => cells.map(cellKey).join(';');
