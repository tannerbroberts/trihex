import { type Board, type Cell, cellKey } from '../../src/core/geometry.ts';
import { type MoveOpts, type Piece, orientations, shapeKey, solutionKey } from '../../src/core/pieces.ts';
import { solve } from '../../src/core/solver.ts';

export const ALL: MoveOpts = { rotate: true, flip: true };

/** One shape of a piece set; `cells` is the normalized orientation whose signature is `key`. */
export interface ShapeClass { key: string; cells: Cell[]; count: number }
/** A multiset of shapes, sorted by size descending, then key. */
export type ShapeSet = ShapeClass[];

const sig = (cells: Cell[]) => cells.map(cellKey).join(';');

export function setFromShapes(shapes: Cell[][]): ShapeSet {
  const byKey = new Map<string, ShapeClass>();
  for (const s of shapes) {
    const key = shapeKey(s, ALL);
    const c = byKey.get(key);
    if (c) c.count++;
    else byKey.set(key, { key, cells: orientations(s, ALL).find((o) => sig(o) === key)!, count: 1 });
  }
  return [...byKey.values()].sort((a, b) => b.cells.length - a.cells.length || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

export const setFromPieces = (pieces: Piece[]): ShapeSet => setFromShapes(pieces.map((p) => p.cells));

export function setToPieces(set: ShapeSet): Piece[] {
  const out: Piece[] = [];
  for (const c of set) for (let i = 0; i < c.count; i++) out.push({ id: out.length, cells: c.cells });
  return out;
}

export const setKey = (set: ShapeSet) => set.map((c) => `${c.count}x${c.key}`).join('|');
export const pieceCount = (set: ShapeSet) => set.reduce((s, c) => s + c.count, 0);
export const area = (set: ShapeSet) => set.reduce((s, c) => s + c.count * c.cells.length, 0);

/** Per-shape counts of `big` are all ≥ those of `small`. */
export function contains(big: ShapeSet, small: ShapeSet): boolean {
  const have = new Map(big.map((c) => [c.key, c.count]));
  return small.every((c) => (have.get(c.key) ?? 0) >= c.count);
}

/** Every tiling of the board by the whole set (fixed position; symmetric images distinct). */
export function rawSolutions(board: Board, set: ShapeSet, nodeCap = Infinity): { solutions: Int16Array[]; capped: boolean } {
  if (area(set) !== board.cells.length) return { solutions: [], capped: false };
  const solutions: Int16Array[] = [];
  let nodes = 0;
  for (const e of solve(board, setToPieces(set), { moves: ALL, symmetryBreak: false })) {
    if (e.t === 'solution') solutions.push(e.assign);
    else if (e.t === 'place' && ++nodes > nodeCap) return { solutions, capped: true };
  }
  return { solutions, capped: false };
}

export function scoreOf(board: Board, solutions: Int16Array[], set: ShapeSet): { raw: number; unique: number; score: number } {
  const unique = new Set(solutions.map((s) => solutionKey(board, s))).size;
  return { raw: solutions.length, unique, score: pieceCount(set) * unique };
}
