import { type Board, type Cell, cellKey, isUp } from '../../src/core/geometry.ts';
import { orientations } from '../../src/core/pieces.ts';
import { ALL, type ShapeSet } from './sets.ts';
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
 * Any witness has a differing component D (an overlap-graph component filled differently) whose two
 * fillings share no placement; D alone is a witness unless it is excluded (rule A: congruent to H_n;
 * rule B: the whole board). So the core search looks only for placement-disjoint pairs: the root is
 * side X's piece on the lowest cell r of the region, no cell below r is used, and the lowest cell
 * covered by exactly one side must next be covered by the other side.
 *
 * When D is the excluded hexagon (rule A), a witness still exists iff D can be joined by more of the
 * region: a spare piece both sides can still afford (placed on both sides), or a second differing
 * component built from the leftover budgets (any shape, hexagon included). Those extras are placed
 * at a far translation, so the region is disconnected; a spare piece or a second component can always
 * be slid to touch D instead, so connectivity does not change the verdict. Under rule B the excluded
 * region is the whole board, which leaves no room for more.
 * 'none' is only returned when the tree is exhausted.
 */
export function findWitness(set: ShapeSet, opts: FinderOpts): FinderResult {
  const cap = opts.nodeCap ?? Infinity;
  const board = opts.rule === 'B' ? opts.board : undefined;
  if (opts.rule === 'B' && !board) throw new Error('rule B needs a board');
  const classes = set.map((c) => ({ count: c.count, orients: orientations(c.cells, ALL) }));
  const onBoard = board ? new Set(board.cells.map((c) => K(c.x, c.y))) : null;
  let nodes = 0;
  const FAR = 3 * 200;

  const shift = (w: Witness, dx: number): Witness => ({
    x: w.x.map((p) => p.map((c) => ({ x: c.x + dx, y: c.y }))),
    y: w.y.map((p) => p.map((c) => ({ x: c.x + dx, y: c.y }))),
  });

  /** Placement-disjoint pair search with per-side budgets; `exclude` applies the rule's exception. */
  const search = (budget: number[][], exclude: boolean): Witness | null => {
    interface Placed { cls: number; cells: Cell[]; keys: number[]; sig: string }
    const sides = [0, 1].map((s) => ({
      cover: new Set<number>(), used: classes.map(() => 0), placed: [] as Placed[], sigs: new Set<string>(),
      left: classes.reduce((a, c, i) => a + budget[s][i] * c.orients[0].length, 0),
    }));
    const diff = new Set<number>();
    let rootKey = 0;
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
    /** D is excluded: try to join it with a spare shared piece or a second differing component. */
    const extend = (w: Witness): Witness | null => {
      if (opts.rule !== 'A') return null;
      const rest = [0, 1].map((s) => classes.map((_, i) => budget[s][i] - sides[s].used[i]));
      for (let i = 0; i < classes.length; i++)
        if (rest[0][i] > 0 && rest[1][i] > 0) {
          const spare = classes[i].orients[0].map((c) => ({ x: c.x + FAR, y: c.y }));
          return { x: [...w.x, spare], y: [...w.y, spare] };
        }
      const second = search(rest, false);
      return second ? { x: [...w.x, ...shift(second, FAR).x], y: [...w.y, ...shift(second, FAR).y] } : null;
    };

    const rec = (): Witness | null => {
      if (++nodes > cap) throw new Capped();
      if (diff.size === 0) {
        const w = { x: sides[0].placed.map((p) => p.cells), y: sides[1].placed.map((p) => p.cells) };
        if (!exclude) return w;
        const region = w.x.flat();
        const excluded = opts.rule === 'A' ? isHexagonRegion(region, opts.n) : region.length === board!.cells.length;
        return excluded ? extend(w) : w;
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
        if (S.used[ci] >= budget[s][ci]) continue;
        for (const o of classes[ci].orients)
          for (const a of o) {
            if (isUp(a) !== fUp) continue;
            const dx = fx - a.x, dy = fy - a.y;
            const p = makePlaced(ci, o.map((c) => ({ x: c.x + dx, y: c.y + dy })));
            if (!p || p.keys.some((k) => S.cover.has(k)) || T.sigs.has(p.sig)) continue;
            place(s, p);
            const w = rec();
            unplace(s);
            if (w) return w;
          }
      }
      return null;
    };

    const anchors: Cell[] = board ? board.cells : [{ x: 1, y: 1 }, { x: 2, y: 2 }];
    for (const r of anchors)
      for (let ci = 0; ci < classes.length; ci++) {
        if (budget[0][ci] === 0) continue;
        for (const o of classes[ci].orients) {
          // o is normalized: o[0] is its lowest cell, at (1,1) or (2,2)
          if (isUp(o[0]) !== isUp(r)) continue;
          rootKey = K(r.x, r.y);
          const p = makePlaced(ci, o.map((c) => ({ x: c.x + r.x - o[0].x, y: c.y + r.y - o[0].y })));
          if (!p) continue;
          place(0, p);
          const w = rec();
          unplace(0);
          if (w) return w;
        }
      }
    return null;
  };

  try {
    const counts = classes.map((c) => c.count);
    const w = search([counts, counts], true);
    return w ? { status: 'found', witness: w, nodes } : { status: 'none', nodes };
  } catch (e) {
    if (e instanceof Capped) return { status: 'capped', nodes };
    throw e;
  }
}

export const cellsKey = (cells: Cell[]) => cells.map(cellKey).join(';');
