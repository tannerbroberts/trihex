import { type Cell, isUp, makeBoard } from '../../src/core/geometry.ts';
import { shapeKey } from '../../src/core/pieces.ts';
import { polyiamonds } from './catalog.ts';
import { scoreUpperBound } from './bounds.ts';
import { censusEvaluate } from './census.ts';
import type { Evaluation } from './evaluate.ts';
import { type Lemma, forbiddenBy, loadLemmas } from './lemmas.ts';
import { ALL, type ShapeClass, type ShapeSet, setKey } from './sets.ts';

export interface RatchetOpts { k: number; maxPieceSize: number; nodeCap: number; finderCap: number; deadline?: number; lemmas?: Lemma[] }
export interface Cut { prefix: string; reason: string; lemma?: string }
export interface RatchetResult {
  n: number; rule: 'A' | 'B' | 'C'; k: number; maxPieceSize: number; status: 'proven' | 'open';
  best: Evaluation | null; cuts: Cut[]; cutCounts: Record<string, number>; openLeaves: string[];
  leaves: number; evaluated: number;
}

/** At most this many cuts are logged one by one; `cutCounts` always has the full tally. */
export const CUT_LOG_LIMIT = 2000;

interface Shape { cls: ShapeClass; size: number; imbalance: number }
const shapeCache = new Map<number, Shape[]>();
function shapesUpTo(maxSize: number): Shape[] {
  let s = shapeCache.get(maxSize);
  if (s) return s;
  const out: Shape[] = [];
  const cat = polyiamonds(maxSize);
  for (let size = maxSize; size >= 1; size--)
    for (const cells of cat[size]) {
      const key = shapeKey(cells, ALL);
      const canon: Cell[] = key.split(';').map((c) => { const [x, y] = c.split(',').map(Number); return { x, y }; });
      const up = canon.filter(isUp).length;
      out.push({ cls: { key, cells: canon, count: 1 }, size, imbalance: Math.abs(2 * up - size) });
    }
  shapeCache.set(maxSize, (s = out));
  return s;
}

/** Up/down balance: each piece contributes ±imbalance (a 60° turn swaps up and down cells); the board is balanced. */
function balanceable(imb: number[]): boolean {
  const total = imb.reduce((a, b) => a + b, 0);
  if (total % 2) return false;
  const half = total / 2;
  const can = new Uint8Array(half + 1); can[0] = 1;
  for (const d of imb) for (let v = half; v >= d; v--) if (can[v - d]) can[v] = 1;
  return can[half] === 1;
}

/**
 * Every multiset of exactly k catalog shapes (each ≤ maxPieceSize) with area 6n², enumerated as
 * non-increasing index sequences. Prefixes are cut by area and, for rules A and B, by forbidden
 * lemmas (monotone by L-mono, so safe on prefixes). Leaves are cut by the up/down balance (no
 * tiling exists) or by L-cover (score bound ≤ incumbent); the rest are evaluated. Under rule C only
 * tiling and bound cuts are used. 'proven' iff no leaf was capped and the deadline was not reached.
 */
export function ratchet(n: number, rule: 'A' | 'B' | 'C', opts: RatchetOpts): RatchetResult {
  const board = makeBoard(n);
  const A = board.cells.length;
  const shapes = shapesUpTo(opts.maxPieceSize);
  const lemmas = rule === 'C' ? [] : (opts.lemmas ?? loadLemmas());
  const res: RatchetResult = { n, rule, k: opts.k, maxPieceSize: opts.maxPieceSize, status: 'proven', best: null,
    cuts: [], cutCounts: {}, openLeaves: [], leaves: 0, evaluated: 0 };
  const cut = (set: ShapeSet, reason: string, lemma?: string) => {
    res.cutCounts[reason] = (res.cutCounts[reason] ?? 0) + 1;
    if (res.cuts.length < CUT_LOG_LIMIT) res.cuts.push(lemma ? { prefix: setKey(set), reason, lemma } : { prefix: setKey(set), reason });
  };
  const chosen: number[] = [];
  const toSet = (): ShapeSet => {
    const m = new Map<number, number>();
    for (const i of chosen) m.set(i, (m.get(i) ?? 0) + 1);
    return [...m].map(([i, count]) => ({ ...shapes[i].cls, count }))
      .sort((a, b) => b.cells.length - a.cells.length || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  };
  let timedOut = false;

  const leaf = () => {
    res.leaves++;
    const set = toSet();
    if (!balanceable(chosen.map((i) => shapes[i].imbalance))) { cut(set, 'tiling: up/down imbalance', undefined); return; }
    const incumbent = res.best?.score ?? 0;
    const ub = scoreUpperBound(board, set);
    if (ub <= incumbent) { cut(set, ub === 0 ? 'tiling: uncovered cell' : 'bound: L-cover ≤ incumbent', ub === 0 ? undefined : 'L-cover'); return; }
    if (opts.deadline !== undefined && Date.now() > opts.deadline) { timedOut = true; return; }
    const e = censusEvaluate(board, set, { nodeCap: opts.nodeCap, finderCap: opts.finderCap, rules: rule === 'C' ? [] : [rule] });
    res.evaluated++;
    if (e.capped || e.rules[rule] === 'open') res.openLeaves.push(e.setKey);
    if (e.rules[rule] === 'pass' && e.score > incumbent) res.best = e;
  };

  let ticks = 0;
  const rec = (start: number, area: number) => {
    if (timedOut) return;
    if (opts.deadline !== undefined && (++ticks & 4095) === 0 && Date.now() > opts.deadline) { timedOut = true; return; }
    const r = opts.k - chosen.length;
    if (r === 0) { if (area === A) leaf(); return; }
    for (let i = start; i < shapes.length; i++) {
      const s = shapes[i].size;
      const rem = A - area - s;
      // remaining r-1 pieces each have size in [1, s]
      if (rem < r - 1) continue;
      if (rem > (r - 1) * s) break; // shapes are sorted by size descending: later ones are no larger
      chosen.push(i);
      if (rule !== 'C') {
        const set = toSet();
        const l = forbiddenBy(set, lemmas, rule, n);
        if (l) { cut(set, `forbidden: contains ${setKey(l.requires!)}`, l.id); chosen.pop(); continue; }
      }
      rec(i, area + s);
      chosen.pop();
    }
  };
  rec(0, 0);
  if (timedOut || res.openLeaves.length) res.status = 'open';
  return res;
}
