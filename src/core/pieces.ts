import { type Board, type Cell, SYMS, cellKey, isUp, symPerms } from './geometry.ts';

export interface Piece { id: number; cells: Cell[]; color?: string }
export interface MoveOpts { rotate: boolean; flip: boolean }
export interface Placement { cells: number[]; orient: number }

const mod3 = (v: number) => ((v % 3) + 3) % 3;
const byYX = (a: Cell, b: Cell) => a.y - b.y || a.x - b.x;

/** Translate (by a lattice vector) so the first cell in (y,x) order sits at (1,1) or (2,2); sorted. */
export function normalize(cells: Cell[]): Cell[] {
  const s = [...cells].sort(byYX);
  const dx = s[0].x - mod3(s[0].x), dy = s[0].y - mod3(s[0].y);
  return s.map((c) => ({ x: c.x - dx, y: c.y - dy }));
}

const sig = (cells: Cell[]) => cells.map(cellKey).join(';');

export function allowedSyms(o: MoveOpts): number[] {
  if (o.rotate && o.flip) return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  if (o.rotate) return [0, 1, 2, 3, 4, 5];
  if (o.flip) return [0, 6];
  return [0];
}

/** Distinct normalized orientations reachable under the allowed moves (≤12). */
export function orientations(cells: Cell[], o: MoveOpts): Cell[][] {
  const seen = new Map<string, Cell[]>();
  for (const k of allowedSyms(o)) {
    const n = normalize(cells.map(SYMS[k]));
    const s = sig(n);
    if (!seen.has(s)) seen.set(s, n);
  }
  return [...seen.values()];
}

/** Identity of a shape modulo the allowed moves and translation. */
export function shapeKey(cells: Cell[], o: MoveOpts): string {
  return orientations(cells, o).map(sig).sort()[0];
}

/** Every distinct way the piece fits on the board. */
export function placements(board: Board, cells: Cell[], o: MoveOpts): Placement[] {
  const out: Placement[] = [];
  const seen = new Set<string>();
  orientations(cells, o).forEach((shape, orient) => {
    const a = shape[0];
    for (const b of board.cells) {
      if (mod3(b.x) !== mod3(a.x)) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const idx: number[] = [];
      for (const c of shape) {
        const i = board.index.get(cellKey({ x: c.x + dx, y: c.y + dy }));
        if (i === undefined) break;
        idx.push(i);
      }
      if (idx.length !== shape.length) continue;
      idx.sort((p, q) => p - q);
      const s = idx.join(',');
      if (!seen.has(s)) { seen.add(s); out.push({ cells: idx, orient }); }
    }
  });
  return out;
}

const permCache = new WeakMap<Board, number[][]>();
/** Canonical key of a tiling (cell → piece label), invariant to board symmetry and label names. */
export function solutionKey(board: Board, assign: ArrayLike<number>): string {
  let perms = permCache.get(board);
  if (!perms) { perms = symPerms(board); permCache.set(board, perms); }
  let best: string | null = null;
  const img = new Array<number>(assign.length);
  for (const perm of perms) {
    for (let i = 0; i < assign.length; i++) img[perm[i]] = assign[i];
    const relabel = new Map<number, number>();
    const s = img.map((v) => { if (!relabel.has(v)) relabel.set(v, relabel.size); return relabel.get(v)!.toString(36); }).join('.');
    if (best === null || s < best) best = s;
  }
  return best!;
}

/** Which symmetry maps tiling a onto tiling b (labels ignored), or -1. */
export function matchingSym(board: Board, a: ArrayLike<number>, b: ArrayLike<number>): number {
  const perms = permCache.get(board) ?? symPerms(board);
  const canon = (arr: ArrayLike<number>) => { const m = new Map<number, number>(); return Array.from(arr, (v) => { if (!m.has(v)) m.set(v, m.size); return m.get(v)!; }).join('.'); };
  const target = canon(b);
  const img = new Array<number>(a.length);
  for (let k = 0; k < perms.length; k++) {
    for (let i = 0; i < a.length; i++) img[perms[k][i]] = a[i];
    if (canon(img) === target) return k;
  }
  return -1;
}

/** Translate a shape so its first cell lands on board cell `anchor`. Returns board indices, or null if off-board / wrong parity. */
export function translateTo(board: Board, cells: Cell[], anchor: number): number[] | null {
  const a = board.cells[anchor];
  if (!a || cells.length === 0 || isUp(a) !== isUp(cells[0])) return null;
  const dx = a.x - cells[0].x, dy = a.y - cells[0].y;
  const out: number[] = [];
  for (const c of cells) {
    const i = board.index.get(cellKey({ x: c.x + dx, y: c.y + dy }));
    if (i === undefined) return null;
    out.push(i);
  }
  return out;
}
