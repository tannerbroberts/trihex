// Round 2 fast evaluator for H_4 piece sets under the current rules:
//   R-dist: no two raw solutions at placement distance 1..4 (k >= 5; distance < k).
//   R-sym : no solution contains an edge-connected union of >= 2 pieces (not the whole board)
//           with a non-trivial rotational symmetry (180 or 120 degrees; 60 implies both).
// Pieces are one-sided (rotation only). Masks are 3 x 32-bit words (96 cells).
import { type Cell, makeBoard, symPerms, isUp } from '../../../../../../src/core/geometry.ts';
import { placements, shapeKey, orientations, normalize } from '../../../../../../src/core/pieces.ts';

export const ROT = { rotate: true, flip: false };
export const B = makeBoard(4);
export const N = B.cells.length; // 96
export const PERMS = symPerms(B);
const OFF = 40, W = 81;
const GRID = new Int16Array(W * W).fill(-1);
B.cells.forEach((c, i) => { GRID[(c.x + OFF) * W + (c.y + OFF)] = i; });
export const cellAt = (x: number, y: number) => (x < -OFF || y < -OFF || x > OFF || y > OFF ? -1 : GRID[(x + OFF) * W + (y + OFF)]);
const CX = Int32Array.from(B.cells.map((c) => c.x)), CY = Int32Array.from(B.cells.map((c) => c.y));

export const rkey = (cells: Cell[]) => shapeKey(cells, ROT);
export const mirror = (cells: Cell[]) => normalize(cells.map((c) => ({ x: c.y, y: c.x })));
export const nOrient = (cells: Cell[]) => orientations(cells, ROT).length;
export function isMirrorClosed(ps: Cell[][]) { const ks = new Set(ps.map(rkey)); return ps.every((p) => ks.has(rkey(mirror(p)))); }

export interface PL { m: Uint32Array; cells: Int16Array[]; n: number }
export function placeAll(cells: Cell[]): PL {
  const pls = placements(B, cells, ROT);
  const m = new Uint32Array(3 * pls.length);
  pls.forEach((p, j) => { for (const c of p.cells) m[3 * j + (c >> 5)] |= 1 << (c & 31); });
  return { m, cells: pls.map((p) => Int16Array.from(p.cells)), n: pls.length };
}
export function maskOf(cells: ArrayLike<number>): [number, number, number] {
  const r: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < cells.length; i++) r[cells[i] >> 5] |= 1 << (cells[i] & 31);
  return r;
}
const ctz = (x: number) => 31 - Math.clz32(x & -x);

/** Rotational symmetry test of a cell-index set about its own centroid. Returns fold (2,3,6) or 0. */
export function symFold(cells: ArrayLike<number>, m0: number, m1: number, m2: number): number {
  const n = cells.length; let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += CX[cells[i]]; sy += CY[cells[i]]; }
  const inSet = (j: number) => j >= 0 && (((j >> 5) === 0 ? m0 : (j >> 5) === 1 ? m1 : m2) >>> (j & 31)) & 1;
  let has2 = false, has3 = false;
  // 180: p' = 2c - p
  if ((2 * sx) % n === 0 && (2 * sy) % n === 0) {
    const tx = (2 * sx) / n, ty = (2 * sy) / n; has2 = true;
    for (let i = 0; i < n && has2; i++) if (!inSet(cellAt(tx - CX[cells[i]], ty - CY[cells[i]]))) has2 = false;
  }
  // 120: R2(x,y) = (-x-y, x); p' = R2 p + (2cx+cy, cy-cx)
  if ((2 * sx + sy) % n === 0 && (sy - sx) % n === 0) {
    const tx = (2 * sx + sy) / n, ty = (sy - sx) / n; has3 = true;
    for (let i = 0; i < n && has3; i++) { const x = CX[cells[i]], y = CY[cells[i]]; if (!inSet(cellAt(-x - y + tx, x + ty))) has3 = false; }
  }
  return has2 && has3 ? 6 : has3 ? 3 : has2 ? 2 : 0;
}

export interface Ctx { ps: Cell[][]; k: number; pl: PL[]; anchor: number; byMin: Int32Array[]; mc: boolean }
export function makeCtx(ps: Cell[][], symBreak = true): Ctx {
  const k = ps.length; const pl = ps.map(placeAll);
  // anchor: an asymmetric piece (6 orientations), largest; else the largest piece
  let anchor = -1;
  if (symBreak) {
    let best = -1;
    ps.forEach((p, i) => { const s = (nOrient(p) === 6 ? 1000 : 0) + p.length; if (s > best) { best = s; anchor = i; } });
  }
  const lists: number[][] = Array.from({ length: N }, () => []);
  for (let p = 0; p < k; p++) { if (p === anchor) continue; for (let j = 0; j < pl[p].n; j++) lists[pl[p].cells[j][0]].push(p * 65536 + j); }
  // cells arrays from repo placements are sorted ascending so cells[0] is the min cell
  for (const l of lists) l.sort((a, b) => ps[(b / 65536) | 0].length - ps[(a / 65536) | 0].length);
  return { ps, k, pl, anchor, byMin: lists.map((l) => Int32Array.from(l)), mc: isMirrorClosed(ps) };
}
function anchorReps(ctx: Ctx): number[] {
  const P = ctx.pl[ctx.anchor]; const out: number[] = [];
  for (let j = 0; j < P.n; j++) {
    const me = Array.from(P.cells[j]).join(',');
    let ok = true;
    for (let g = 1; g < 6 && ok; g++) { const s = Array.from(P.cells[j], (x) => PERMS[g][x]).sort((a, b) => a - b).join(','); if (s < me) ok = false; }
    if (ok) out.push(j);
  }
  return out;
}

/** Enumerate solutions (orbit reps if anchored). onSol gets sel[p] = placement index; return true to stop. */
export function enumerate(ctx: Ctx, onSol: (sel: Int32Array) => boolean, nodeCap = Infinity): { nodes: number; capped: boolean; stopped: boolean } {
  const { k, pl, byMin } = ctx; const sel = new Int32Array(k).fill(-1);
  let m0 = 0, m1 = 0, m2 = 0, used = 0, nodes = 0, stop = false, capped = false;
  const rec = (depth: number): void => {
    if (depth === k) { if (onSol(sel)) stop = true; return; }
    let c: number;
    if (~m0) c = ctz(~m0); else if (~m1) c = 32 + ctz(~m1); else c = 64 + ctz(~m2);
    const L = byMin[c];
    for (let t = 0; t < L.length; t++) {
      const v = L[t]; const p = (v / 65536) | 0; if (used & (1 << p)) continue;
      const j = v & 65535; const M = pl[p].m; const a = M[3 * j], b = M[3 * j + 1], d = M[3 * j + 2];
      if ((a & m0) | (b & m1) | (d & m2)) continue;
      if (++nodes > nodeCap) { capped = true; stop = true; return; }
      m0 |= a; m1 |= b; m2 |= d; used |= 1 << p; sel[p] = j;
      rec(depth + 1);
      m0 ^= a; m1 ^= b; m2 ^= d; used ^= 1 << p; sel[p] = -1;
      if (stop) return;
    }
  };
  if (ctx.anchor >= 0) {
    const P = pl[ctx.anchor];
    for (const j of anchorReps(ctx)) {
      m0 = P.m[3 * j]; m1 = P.m[3 * j + 1]; m2 = P.m[3 * j + 2]; used = 1 << ctx.anchor; sel[ctx.anchor] = j;
      rec(1); if (stop) break;
    }
  } else rec(0);
  return { nodes, capped, stopped: stop && !capped };
}

/** 4-rigidity: first subset (2..4 pieces, < k) whose hole has a second tiling by the same pieces, else null. */
export function rigid4(ctx: Ctx, sel: Int32Array, maxD = 4): number[] | null {
  const { k, pl } = ctx;
  const pm = (p: number) => { const j = sel[p], M = pl[p].m; return [M[3 * j], M[3 * j + 1], M[3 * j + 2]]; };
  const own = Array.from({ length: k }, (_, p) => pm(p));
  const inside = (p: number, h0: number, h1: number, h2: number): number[] => {
    const M = pl[p].m, out: number[] = [];
    for (let j = 0; j < pl[p].n; j++) if (!((M[3 * j] & ~h0) | (M[3 * j + 1] & ~h1) | (M[3 * j + 2] & ~h2))) out.push(j);
    return out;
  };
  const countTilings = (I: number[], lists: number[][]): number => {
    let cnt = 0, u0 = 0, u1 = 0, u2 = 0;
    const rec = (i: number): boolean => {
      if (i === I.length) return ++cnt >= 2;
      const M = pl[I[i]].m;
      for (const j of lists[i]) { const a = M[3 * j], b = M[3 * j + 1], d = M[3 * j + 2]; if ((a & u0) | (b & u1) | (d & u2)) continue; u0 |= a; u1 |= b; u2 |= d; const s = rec(i + 1); u0 ^= a; u1 ^= b; u2 ^= d; if (s) return true; }
      return false;
    };
    rec(0); return cnt;
  };
  const D = Math.min(maxD, k - 1);
  const sub: number[] = [];
  const go = (start: number, size: number): number[] | null => {
    if (sub.length === size) {
      let h0 = 0, h1 = 0, h2 = 0; for (const p of sub) { h0 |= own[p][0]; h1 |= own[p][1]; h2 |= own[p][2]; }
      const lists: number[][] = [];
      for (const p of sub) { const l = inside(p, h0, h1, h2); if (l.length < 2) return null; lists.push(l); }
      return countTilings(sub, lists) >= 2 ? [...sub] : null;
    }
    for (let p = start; p < k; p++) { sub.push(p); const r = go(p + 1, size); sub.pop(); if (r) return r; }
    return null;
  };
  for (let s = 2; s <= D; s++) { const r = go(0, s); if (r) return r; }
  return null;
}

/** Symmetric edge-connected union of 2..k-1 pieces in this solution, or null. Returns piece list + fold. */
export function symUnion(ctx: Ctx, sel: Int32Array, minPieces = 2): { pieces: number[]; fold: number; cells: number } | null {
  const { k, pl } = ctx;
  const owner = new Int8Array(N);
  for (let p = 0; p < k; p++) for (const c of pl[p].cells[sel[p]]) owner[c] = p;
  const adj = new Int32Array(k);
  for (let i = 0; i < N; i++) for (const j of B.neighbors[i]) if (owner[i] !== owner[j]) adj[owner[i]] |= 1 << owner[j];
  const full = (1 << k) - 1;
  const seen = new Uint8Array(1 << k);
  let frontier: number[] = []; for (let p = 0; p < k; p++) { frontier.push(1 << p); seen[1 << p] = 1; }
  const cellBuf = new Int16Array(N);
  while (frontier.length) {
    const next: number[] = [];
    for (const m of frontier) {
      let nb = 0; for (let p = 0; p < k; p++) if (m & (1 << p)) nb |= adj[p];
      nb &= ~m;
      for (let p = 0; p < k; p++) {
        if (!(nb & (1 << p))) continue;
        const m2 = m | (1 << p); if (seen[m2]) continue; seen[m2] = 1;
        if (m2 === full) continue;
        let n = 0, a = 0, b = 0, d = 0, cntP = 0;
        for (let q = 0; q < k; q++) if (m2 & (1 << q)) { cntP++; const cs = pl[q].cells[sel[q]]; for (let t = 0; t < cs.length; t++) cellBuf[n++] = cs[t]; const M = pl[q].m, j = sel[q]; a |= M[3 * j]; b |= M[3 * j + 1]; d |= M[3 * j + 2]; }
        if (cntP >= minPieces) { const f = symFold(cellBuf.subarray(0, n), a, b, d); if (f) { const ps: number[] = []; for (let q = 0; q < k; q++) if (m2 & (1 << q)) ps.push(q); return { pieces: ps, fold: f, cells: n }; } }
        next.push(m2);
      }
    }
    frontier = next;
  }
  return null;
}

/** Expand orbit reps to all raw solutions (rotation images), deduped; each raw sol = per-piece sorted cell key. */
export function expandRaw(ctx: Ctx, reps: Int32Array[]): string[][] {
  const seen = new Map<string, string[]>();
  for (const sel of reps) for (let g = 0; g < 6; g++) {
    const keys = ctx.ps.map((_, p) => Array.from(ctx.pl[p].cells[sel[p]], (x) => PERMS[g][x]).sort((a, b) => a - b).join(','));
    const s = keys.join('|'); if (!seen.has(s)) seen.set(s, keys);
  }
  return [...seen.values()];
}
export function orbitCount(ctx: Ctx, raw: string[][]): number {
  const G = PERMS.slice(0, ctx.mc ? 12 : 6);
  const canon = new Set<string>();
  for (const sol of raw) {
    let best: string | null = null;
    for (const perm of G) {
      const blocks = sol.map((s) => s.split(',').map((x) => perm[+x]).sort((a, b) => a - b).join(',')).sort().join('|');
      if (best === null || blocks < best) best = blocks;
    }
    canon.add(best!);
  }
  return canon.size;
}
export function pairHist(raw: string[][]): Record<number, number> {
  const h: Record<number, number> = {}; const k = raw[0]?.length ?? 0;
  for (let a = 0; a < raw.length; a++) for (let b = a + 1; b < raw.length; b++) { let d = 0; for (let i = 0; i < k; i++) if (raw[a][i] !== raw[b][i]) d++; h[d] = (h[d] ?? 0) + 1; }
  return h;
}

export interface Eval { k: number; reps: number; raw: number; u: number; valid: boolean; score: number; capped: boolean; nodes: number; viol: string | null; violCount: number; sols: Int32Array[] }
/** Evaluate a set. abort=true stops at first violation. */
export function evaluate(ps: Cell[][], opts: { nodeCap?: number; abort?: boolean; maxReps?: number } = {}): Eval {
  const ctx = makeCtx(ps);
  const reps: Int32Array[] = []; let viol: string | null = null, violCount = 0;
  const abort = opts.abort ?? true;
  const r = enumerate(ctx, (sel) => {
    const s = Int32Array.from(sel); reps.push(s);
    const sw = rigid4(ctx, s);
    let v: string | null = null;
    if (sw) v = `dist<=${sw.length}: pieces ${sw.join(',')}`;
    else { const su = symUnion(ctx, s); if (su) v = `sym ${su.fold}-fold: ${su.pieces.length} pieces ${su.cells} cells`; }
    if (v) { violCount++; viol ??= v; if (abort) return true; }
    return !!opts.maxReps && reps.length >= opts.maxReps;
  }, opts.nodeCap ?? Infinity);
  const capped = r.capped || (!!opts.maxReps && reps.length >= opts.maxReps);
  if (viol || capped || reps.length === 0) return { k: ps.length, reps: reps.length, raw: 0, u: 0, valid: false, score: 0, capped, nodes: r.nodes, viol, violCount, sols: reps };
  const raw = expandRaw(ctx, reps); const u = orbitCount(ctx, raw);
  return { k: ps.length, reps: reps.length, raw: raw.length, u, valid: true, score: ps.length * u, capped, nodes: r.nodes, viol, violCount, sols: reps };
}
export const toCells = (arr: number[][]): Cell[] => arr.map(([x, y]) => ({ x, y }));
export { isUp };
