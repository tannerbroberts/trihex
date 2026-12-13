import { type Board, type Cell, makeBoard } from '../../src/core/geometry.ts';
import { shapeKey } from '../../src/core/pieces.ts';
import { solve } from '../../src/core/solver.ts';
import { type Evaluation, evaluate } from './evaluate.ts';
import { ruleC } from './ruleC.ts';
import { ALL, type ShapeSet, area, pieceCount, scoreOf, setFromShapes, setKey, setToPieces } from './sets.ts';

/** A census row: an Evaluation, or `early` when enumeration stopped at the first rule-C violation. */
export type CensusRow = Evaluation & { early?: true };

/**
 * Evaluate with an early exit: solutions are streamed and each new one is checked against every
 * earlier one; the first rule-C violation ends the search. A C violation between two tilings of the
 * board is a differing region smaller than the board, hence a rule-B and a rule-A witness too
 * (L-chain), so A and B are 'fail' without running the finder. raw/unique are then lower bounds.
 * Sets that pass C are fully evaluated, with the finder for A and B.
 */
export function censusEvaluate(board: Board, set: ShapeSet, opts: { finderCap: number; nodeCap: number; rules?: ('A' | 'B')[] }): CensusRow {
  const ev = { rules: opts.rules ?? ['A', 'B'] as ('A' | 'B')[], finderCap: opts.finderCap, nodeCap: opts.nodeCap };
  if (area(set) !== board.cells.length) return evaluate(board, set, ev);
  const sols: Int16Array[] = [];
  let nodes = 0;
  for (const e of solve(board, setToPieces(set), { moves: ALL, symmetryBreak: false })) {
    if (e.t === 'place' && ++nodes > opts.nodeCap) break;
    if (e.t !== 'solution') continue;
    const sol = e.assign;
    sols.push(sol);
    if (sols.length > 1 && ruleC(sols).verdict === 'fail') {
      const sc = scoreOf(board, sols, set);
      return { n: board.n, setKey: setKey(set), pieces: pieceCount(set), raw: sc.raw, unique: sc.unique, score: 0,
        candidate: true, capped: false, rules: { A: 'fail', B: 'fail', C: 'fail' }, early: true };
    }
  }
  // No tiling at all: not a candidate, score 0, and no ambiguity check is worth running.
  if (nodes <= opts.nodeCap && sols.length === 0)
    return { n: board.n, setKey: setKey(set), pieces: pieceCount(set), raw: 0, unique: 0, score: 0,
      candidate: false, capped: false, rules: { C: 'pass' } };
  return evaluate(board, set, ev);
}

/**
 * Every partition of the board into edge-connected parts, each exactly once.
 * Root = lowest unassigned cell index; enumerate each connected part containing it
 * (Redelmeier: every connected subset of the free cells grown from the root exactly once), recurse.
 * Labels are the part's lowest cell index. The yielded array is reused: copy it to keep it.
 */
export function* connectedPartitions(board: Board): Generator<Int16Array> {
  const N = board.cells.length;
  const label = new Int16Array(N).fill(-1);
  const nb = board.neighbors;

  function* partsFrom(root: number, part: number[], untried: number[], seen: Uint8Array): Generator<void> {
    // `part` is connected and contains root; `untried` are free neighbours not yet considered.
    while (untried.length) {
      const c = untried.pop()!;
      part.push(c); label[c] = root;
      const added: number[] = [];
      for (const d of nb[c]) if (label[d] === -1 && !seen[d]) { seen[d] = 1; added.push(d); }
      yield* partsFrom(root, part, [...untried, ...added], seen);
      for (const d of added) seen[d] = 0;
      part.pop(); label[c] = -1;
      // c stays marked seen for the rest of this level (excluded from later siblings)
    }
    yield* rest();
  }

  function* rest(): Generator<void> {
    let r = 0;
    while (r < N && label[r] !== -1) r++;
    if (r === N) { yield; return; }
    // r is the next root only after the current part is closed; handled by start()
    yield* start(r);
  }

  function* start(root: number): Generator<void> {
    label[root] = root;
    const seen = new Uint8Array(N);
    seen[root] = 1;
    for (let i = 0; i < N; i++) if (label[i] !== -1) seen[i] = 1;
    const untried: number[] = [];
    for (const d of nb[root]) if (!seen[d]) { seen[d] = 1; untried.push(d); }
    yield* partsFrom(root, [root], untried, seen);
    label[root] = -1;
  }

  for (const _ of rest()) yield label;
}

export interface RuleBest { score: number; setKeys: string[]; status: 'proven' | 'open' }
export interface CensusResult {
  n: number; partitions: number; distinct: number; unevaluated: number; sets: CensusRow[];
  best: Record<'A' | 'B' | 'C', RuleBest>;
}

/**
 * Distinct piece multisets that tile H_n with edge-connected parts, by memoized DP over
 * "assigned cells" masks (the partition root is always the lowest free cell). Each multiset is a
 * sorted string of shape ids. Also returns the exact number of connected partitions.
 */
export function tilingMultisets(board: Board): { partitions: number; multisets: Cell[][][] } {
  const N = board.cells.length;
  if (N > 52) throw new Error('board too large for mask DP');
  const full = 2 ** N - 1;
  const bit = (i: number) => 2 ** i;
  const has = (mask: number, i: number) => Math.floor(mask / bit(i)) % 2 === 1;
  const shapeIds = new Map<string, number>();
  const shapeCells: Cell[][] = [];
  const partId = new Map<number, number>();
  const idOf = (part: number): number => {
    let id = partId.get(part);
    if (id !== undefined) return id;
    const cells: Cell[] = [];
    for (let i = 0; i < N; i++) if (has(part, i)) cells.push(board.cells[i]);
    const k = shapeKeyCached(cells);
    id = shapeIds.get(k);
    if (id === undefined) { id = shapeCells.length; shapeIds.set(k, id); shapeCells.push(cells); }
    partId.set(part, id);
    return id;
  };
  const insert = (ms: string, ch: string) => {
    let i = 0; while (i < ms.length && ms[i] < ch) i++;
    return ms.slice(0, i) + ch + ms.slice(i);
  };
  const memo = new Map<number, { count: number; sets: Set<string> }>();
  const solve = (mask: number): { count: number; sets: Set<string> } => {
    if (mask === full) return { count: 1, sets: new Set(['']) };
    const m = memo.get(mask);
    if (m) return m;
    let r = 0; while (has(mask, r)) r++;
    let count = 0;
    const sets = new Set<string>();
    const free = (i: number) => !has(mask, i);
    const rec = (part: number, untried: number[], seen: Set<number>) => {
      const u = untried.slice();
      while (u.length) {
        const c = u.pop()!;
        const added: number[] = [];
        for (const d of board.neighbors[c]) if (free(d) && !seen.has(d)) { seen.add(d); added.push(d); }
        rec(part + bit(c), [...u, ...added], seen);
        for (const d of added) seen.delete(d);
      }
      const child = solve(mask + part);
      count += child.count;
      const ch = String.fromCharCode(256 + idOf(part));
      for (const ms of child.sets) sets.add(insert(ms, ch));
    };
    const seen = new Set<number>([r]);
    const un: number[] = [];
    for (const d of board.neighbors[r]) if (free(d)) { seen.add(d); un.push(d); }
    rec(bit(r), un, seen);
    const res = { count, sets };
    memo.set(mask, res);
    return res;
  };
  const root = solve(0);
  const multisets = [...root.sets].map((ms) => [...ms].map((ch) => shapeCells[ch.charCodeAt(0) - 256]));
  return { partitions: root.count, multisets };
}

export interface RuleBest { score: number; setKeys: string[]; status: 'proven' | 'open' }
export interface CensusResult {
  n: number; partitions: number; distinct: number; unevaluated: number; sets: CensusRow[];
  best: Record<'A' | 'B' | 'C', RuleBest>;
}

/** Every distinct piece multiset that tiles H_n, each evaluated under A, B, C. */
export function census(n: number, opts: { finderCap: number; nodeCap: number; deadline?: number; onProgress?: (done: number, total: number) => void }): CensusResult {
  const board = makeBoard(n);
  const { partitions, multisets } = tilingMultisets(board);
  const sets: Evaluation[] = [];
  let unevaluated = 0;
  for (const shapes of multisets) {
    if (opts.deadline !== undefined && Date.now() > opts.deadline) { unevaluated++; continue; }
    sets.push(censusEvaluate(board, setFromShapes(shapes), opts));
    opts.onProgress?.(sets.length, multisets.length);
  }
  const best = {} as CensusResult['best'];
  for (const rule of ['A', 'B', 'C'] as const) {
    let score = 0; let setKeys: string[] = []; let open = false;
    for (const e of sets) {
      const v = e.rules[rule];
      if (e.capped || v === 'open') open = true;
      if (v !== 'pass') continue;
      if (e.score > score) { score = e.score; setKeys = [e.setKey]; }
      else if (e.score === score && score > 0) setKeys.push(e.setKey);
    }
    best[rule] = { score, setKeys, status: open || unevaluated > 0 ? 'open' : 'proven' };
  }
  return { n, partitions, distinct: multisets.length, unevaluated, sets, best };
}

const keyCache = new Map<string, string>();
function shapeKeyCached(cells: Cell[]): string {
  const raw = cells.map((c) => `${c.x},${c.y}`).join(';');
  let k = keyCache.get(raw);
  if (!k) { k = shapeKey(cells, ALL); keyCache.set(raw, k); }
  return k;
}
