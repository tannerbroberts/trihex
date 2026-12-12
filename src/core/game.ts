import { type Board, SYMS, makeBoard } from './geometry.ts';
import { type MoveOpts, type Piece, allowedSyms, normalize, orientations } from './pieces.ts';
import { carve } from './carve.ts';
import { type Rng, pick, shuffle } from './rng.ts';
import { cellKey } from './geometry.ts';

export interface RoomSettings {
  n: number; min: number; max: number; missing: number; connected: boolean;
  rotate: boolean; flip: boolean; rounds: number;
}
export const DEFAULT_SETTINGS: RoomSettings = { n: 3, min: 4, max: 6, missing: 4, connected: true, rotate: true, flip: true, rounds: 3 };

export function sanitizeSettings(s: Partial<RoomSettings>): RoomSettings {
  const c = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v as number))) : d);
  const n = c(s.n, 1, 4, DEFAULT_SETTINGS.n);
  const min = c(s.min, 1, 12, DEFAULT_SETTINGS.min);
  return {
    n, min, max: Math.max(min, c(s.max, 1, 16, DEFAULT_SETTINGS.max)),
    missing: c(s.missing, 1, 99, DEFAULT_SETTINGS.missing),
    connected: s.connected ?? DEFAULT_SETTINGS.connected,
    rotate: s.rotate ?? DEFAULT_SETTINGS.rotate,
    flip: s.flip ?? DEFAULT_SETTINGS.flip,
    rounds: c(s.rounds, 1, 20, DEFAULT_SETTINGS.rounds),
  };
}

export interface Round {
  n: number;
  /** cell index → fixed piece id, or -1 for a hole */
  fixed: number[];
  /** pieces to place, in their presented orientation */
  tray: Piece[];
  moves: MoveOpts;
  /** piece id → its cells in the generated solution (server only) */
  solution: Record<number, number[]>;
}

export function makeRound(s: RoomSettings, rng: Rng): Round {
  const board = makeBoard(s.n);
  const pieces = carve(board, { min: s.min, max: s.max }, rng);
  const owner = new Array<number>(board.cells.length).fill(-1);
  pieces.forEach((p) => p.cells.forEach((c) => (owner[board.index.get(cellKey(c))!] = p.id)));
  const k = Math.min(s.missing, pieces.length);

  let removed: number[];
  if (s.connected) {
    const adj = new Map<number, Set<number>>(pieces.map((p) => [p.id, new Set()]));
    owner.forEach((v, i) => board.neighbors[i].forEach((n) => { if (owner[n] !== v) adj.get(v)!.add(owner[n]); }));
    const set = new Set([pick(rng, pieces).id]);
    while (set.size < k) {
      const frontier = [...set].flatMap((id) => [...adj.get(id)!]).filter((id) => !set.has(id));
      set.add(pick(rng, frontier));
    }
    removed = [...set];
  } else {
    removed = shuffle(rng, pieces.map((p) => p.id)).slice(0, k);
  }
  const rm = new Set(removed);
  const moves = { rotate: s.rotate, flip: s.flip };
  const syms = allowedSyms(moves);
  const solution: Record<number, number[]> = {};
  owner.forEach((v, i) => { if (rm.has(v)) (solution[v] ??= []).push(i); });
  const tray = shuffle(rng, pieces.filter((p) => rm.has(p.id))).map((p) => ({
    id: p.id,
    cells: normalize(p.cells.map(SYMS[pick(rng, syms)])),
  }));
  return { n: s.n, fixed: owner.map((v) => (rm.has(v) ? -1 : v)), tray, moves, solution };
}

export interface FillPlacement { piece: number; cells: number[] }
export interface FillResult { valid: boolean; complete: boolean; filled: number; holes: number; reason?: string }

export function validFill(board: Board, round: Pick<Round, 'fixed' | 'tray' | 'moves'>, fill: FillPlacement[]): FillResult {
  const occ = Int16Array.from(round.fixed);
  const holes = round.fixed.filter((v) => v < 0).length;
  const used = new Set<number>();
  let filled = 0;
  const fail = (reason: string): FillResult => ({ valid: false, complete: false, filled: 0, holes, reason });
  for (const f of fill) {
    const piece = round.tray.find((p) => p.id === f.piece);
    if (!piece) return fail('unknown piece');
    if (used.has(f.piece)) return fail('piece used twice');
    used.add(f.piece);
    if (f.cells.length !== piece.cells.length) return fail('wrong size');
    for (const c of f.cells) {
      if (!Number.isInteger(c) || c < 0 || c >= occ.length) return fail('off board');
      if (occ[c] >= 0) return fail('overlap');
      occ[c] = f.piece;
    }
    const placed = normalize(f.cells.map((c) => board.cells[c])).map(cellKey).join(';');
    if (!orientations(piece.cells, round.moves).some((o) => o.map(cellKey).join(';') === placed)) return fail('orientation not allowed');
    filled += f.cells.length;
  }
  return { valid: true, complete: filled === holes, filled, holes };
}

/** times[i] = finish time or null; returns points = players − rank + 1 for finishers. */
export function scoreRound(players: number, times: (number | null)[]): number[] {
  const order = times.map((t, i) => [t, i] as const).filter(([t]) => t !== null).sort((a, b) => a[0]! - b[0]!);
  const pts = times.map(() => 0);
  order.forEach(([, i], rank) => (pts[i] = players - rank));
  return pts;
}
