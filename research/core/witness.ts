import { type Board, type Cell, cellKey, makeBoard } from '../../src/core/geometry.ts';
import { normalize, shapeKey } from '../../src/core/pieces.ts';
import { ALL, type ShapeSet, setFromShapes } from './sets.ts';

/** Two tilings of one region, as placed pieces in absolute lattice coordinates. */
export interface Witness { x: Cell[][]; y: Cell[][] }
export interface WitnessOpts { rule: 'A' | 'B'; n: number; board?: Board }

const regionSig = (cells: Cell[]) => normalize(cells).map(cellKey).join(';');

/** True iff `cells` is a translate of the side-n hexagon (which is fully symmetric, so translation suffices). */
export function isHexagonRegion(cells: Cell[], n: number): boolean {
  const hex = makeBoard(n).cells;
  return cells.length === hex.length && regionSig(cells) === regionSig(hex);
}

/** Per-shape maximum of the two sides' multisets: what a piece set must contain to exhibit the witness. */
export function requiredMultiset(w: Witness): ShapeSet {
  const x = setFromShapes(w.x), y = setFromShapes(w.y);
  const need = new Map<string, Cell[]>();
  const counts = new Map<string, number>();
  for (const c of [...x, ...y]) {
    counts.set(c.key, Math.max(counts.get(c.key) ?? 0, c.count));
    need.set(c.key, c.cells);
  }
  return setFromShapes([...need].flatMap(([k, cells]) => Array.from({ length: counts.get(k)! }, () => cells)));
}

/**
 * Independent check that `w` is a genuine ambiguity witness for `set` under the rule. Deliberately
 * shares no code with the finder: every claim the finder makes is re-derived here from cells.
 */
export function verifyWitness(w: Witness, set: ShapeSet, opts: WitnessOpts): { ok: true } | { ok: false; reason: string } {
  const avail = new Map(set.map((c) => [c.key, c.count]));
  const side = (pieces: Cell[][], name: string): Set<string> | string => {
    if (!pieces.length) return `side ${name} is empty`;
    const used = new Map<string, number>();
    const cover = new Set<string>();
    for (const p of pieces) {
      const key = shapeKey(p, ALL);
      if (!avail.has(key)) return `side ${name} has a piece that is no placed copy of any class`;
      used.set(key, (used.get(key) ?? 0) + 1);
      if (used.get(key)! > avail.get(key)!) return `side ${name} uses more copies of a shape than the set holds`;
      for (const c of p) {
        const k = cellKey(c);
        if (cover.has(k)) return `side ${name} has overlapping pieces`;
        cover.add(k);
      }
    }
    return cover;
  };
  const cx = side(w.x, 'x');
  if (typeof cx === 'string') return { ok: false, reason: cx };
  const cy = side(w.y, 'y');
  if (typeof cy === 'string') return { ok: false, reason: cy };
  if (cx.size !== cy.size || [...cx].some((k) => !cy.has(k))) return { ok: false, reason: 'the two sides cover different regions' };
  const part = (pieces: Cell[][]) => pieces.map((p) => p.map(cellKey).sort().join(';')).sort().join('|');
  if (part(w.x) === part(w.y)) return { ok: false, reason: 'the two tilings are identical' };
  const region = w.x.flat();
  if (opts.rule === 'A' && isHexagonRegion(region, opts.n)) return { ok: false, reason: 'region is congruent to the board hexagon' };
  if (opts.rule === 'B') {
    if (!opts.board) return { ok: false, reason: 'rule B needs a board' };
    if (region.some((c) => !opts.board!.index.has(cellKey(c)))) return { ok: false, reason: 'region leaves the board' };
    if (region.length === opts.board.cells.length) return { ok: false, reason: 'region is the whole board' };
  }
  return { ok: true };
}
