// Round 3 (k = 16, 17) evaluator: round-2 orbit-rep enumerator (construct/lib.ts) + the exact fast checkers
// from local/lib.ts (R-sym centre sweep first, then R-dist C4), with an abort after `maxViol` violating reps.
import { type Cell } from '../../../../../../src/core/geometry.ts';
import { makeCtx as cMakeCtx, enumerate, expandRaw, orbitCount, rkey, B, N } from '../../../round2/scripts/construct/lib.ts';
import { makeCtx as lMakeCtx, rsymLocal, rdistLocal, meetMasks, type Sol } from '../../../round2/scripts/local/lib.ts';
import { catalog } from '../../../scripts/agent-kbound/lib.ts';

export { B, N, rkey };
const CAT = catalog(9);
const NAME = new Map(CAT.map((s) => [s.key, s.name]));
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36).slice(0, 5); };
export const shapeName = (cells: Cell[]) => { const k = rkey(cells); return NAME.get(k) ?? `${cells.length}.#${hash(k)}`; };

export interface Viol { kind: 'sym' | 'dist'; pieces: number[]; info: string }
export interface R3Eval { k: number; reps: number; u: number; valid: boolean; score: number; capped: boolean; aborted: boolean; violCount: number; viols: Viol[]; nodes: number; sels: Int32Array[] }

/** Evaluate a set. Stops after maxViol+1 violating reps (aborted) or nodeCap DLX nodes / maxReps reps (capped). */
export function r3eval(ps: Cell[][], opts: { nodeCap?: number; maxViol?: number; maxReps?: number } = {}): R3Eval {
  const k = ps.length;
  const cctx = cMakeCtx(ps);
  const lctx = lMakeCtx(4, ps, B);
  const maxViol = opts.maxViol ?? 0, maxReps = opts.maxReps ?? Infinity;
  const sels: Int32Array[] = []; const viols: Viol[] = []; let aborted = false;
  const own = new Int16Array(N);
  const r = enumerate(cctx, (sel) => {
    const s = Int32Array.from(sel); sels.push(s);
    const cells: number[][] = [];
    for (let p = 0; p < k; p++) { const cs = lctx.pl[p][sel[p]]; cells.push(cs); for (const c of cs) own[c] = p; }
    const adj = new Array(k).fill(0);
    for (let i = 0; i < N; i++) for (const j of B.neighbors[i]) if (own[i] !== own[j]) adj[own[i]] |= 1 << own[j];
    const sol: Sol = { own: Int16Array.from(own), cells, orig: Array.from(sel), adj };
    const sy = rsymLocal(lctx, sol);
    let v: Viol | null = null;
    if (sy) v = { kind: 'sym', pieces: sy.pieces, info: `sym ${sy.fold}-fold ${sy.pieces.length}p ${sy.cells}c` };
    else { const d = rdistLocal(lctx, sol, meetMasks(lctx, sol)); if (d) v = { kind: 'dist', pieces: d.Q, info: `dist ${d.Q.length}${d.comps === 2 ? ' trade' : ''}` }; }
    if (v) { viols.push(v); if (viols.length > maxViol) { aborted = true; return true; } }
    return sels.length >= maxReps;
  }, opts.nodeCap ?? Infinity);
  const capped = r.capped || (!aborted && sels.length >= maxReps);
  const violCount = viols.length;
  if (violCount || capped || sels.length === 0) return { k, reps: sels.length, u: 0, valid: false, score: 0, capped, aborted, violCount, viols, nodes: r.nodes, sels };
  const raw = expandRaw(cctx, sels); const u = orbitCount(cctx, raw);
  return { k, reps: sels.length, u, valid: true, score: k * u, capped: false, aborted: false, violCount: 0, viols, nodes: r.nodes, sels };
}

// ---- partitions ----
export const connected = (cells: number[]) => {
  if (!cells.length) return false;
  const S = new Set(cells); const seen = new Set([cells[0]]); const st = [cells[0]];
  while (st.length) { const c = st.pop()!; for (const n of B.neighbors[c]) if (S.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } }
  return seen.size === cells.length;
};
export const groups = (o: Int8Array, k: number) => { const g: number[][] = Array.from({ length: k }, () => []); for (let i = 0; i < N; i++) g[o[i]].push(i); return g; };
export const toPs = (g: number[][]): Cell[][] => g.map((p) => p.map((i) => B.cells[i]));
export const toJSON = (ps: Cell[][]) => ps.map((p) => p.map((c) => [c.x, c.y]));
export function ownerFromSel(ps: Cell[][], sel: Int32Array): Int8Array {
  const cctx = cMakeCtx(ps, false); const o = new Int8Array(N);
  ps.forEach((_, p) => { for (const c of cctx.pl[p].cells[sel[p]]) o[c] = p; });
  return o;
}
export function ownerFromPlaced(ps: Cell[][]): Int8Array {
  const o = new Int8Array(N).fill(-1);
  ps.forEach((p, i) => { for (const c of p) { const j = B.index.get(`${c.x},${c.y}`); if (j === undefined) throw new Error('off board'); o[j] = i; } });
  if (o.some((v) => v < 0)) throw new Error('not a tiling');
  return o;
}
export function mulberry(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Randomly split the cells of one region into two connected parts (sizes >= 2). Returns the part to relabel, or null. */
export function randomSplit(cells: number[], rnd: () => number, target?: number): Set<number> | null {
  if (cells.length < 4) return null;
  for (let tries = 0; tries < 8; tries++) {
    const start = cells[Math.floor(rnd() * cells.length)]; const inR = new Set(cells); const take = new Set([start]);
    const t = target ?? 2 + Math.floor(rnd() * (cells.length - 3));
    while (take.size < t) { const fr = [...take].flatMap((c) => B.neighbors[c]).filter((n) => inR.has(n) && !take.has(n)); if (!fr.length) break; take.add(fr[Math.floor(rnd() * fr.length)]); }
    const rest = cells.filter((c) => !take.has(c));
    if (take.size >= 2 && rest.length >= 2 && connected(rest)) return take;
  }
  return null;
}
