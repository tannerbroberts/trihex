// Random flip miner. A legal flip: a connected region R (not rotationally symmetric) with two tilings by the same
// m >= 5 distinct one-sided pieces, every piece moving (minimal), such that within R:
//   - every pair of tilings is at distance >= 5 (no 2..4-piece re-tiling of a sub-hole), and
//   - no tiling contains an edge-connected union of >= 2 pieces with rotational symmetry (R itself included).
// Method: grow a random region R inside H_4, cut it into m random connected parts, count tilings of R by the parts.
// Usage: npx tsx flips.mts m=5 lo=20 hi=36 secs=600 seed=1 out=flips.jsonl
import { appendFileSync } from 'node:fs';
import { B, N, placeAll, rkey, symFold, maskOf, type PL } from './lib.ts';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const minP = Number(args.minP ?? 2);
const m = Number(args.m ?? 5), lo = Number(args.lo ?? 20), hi = Number(args.hi ?? 36), secs = Number(args.secs ?? 600);
let seed = Number(args.seed ?? 1) >>> 0; const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const out = args.out ?? 'flips.jsonl';
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

function grow(size: number): number[] {
  const S = new Set<number>([Math.floor(rnd() * N)]);
  while (S.size < size) { const fr = [...S].flatMap((c) => B.neighbors[c]).filter((n) => !S.has(n)); if (!fr.length) break; S.add(pick(fr)); }
  return [...S];
}
function cut(R: number[], parts: number): number[][] | null {
  const own = new Map<number, number>(); const seeds = [...R].sort(() => rnd() - 0.5).slice(0, parts);
  seeds.forEach((c, i) => own.set(c, i));
  let guard = 0;
  while (own.size < R.length && guard++ < 10000) {
    const c = pick([...own.keys()]); const p = own.get(c)!;
    const fr = B.neighbors[c].filter((n) => R.includes(n) && !own.has(n)); if (fr.length) own.set(pick(fr), p);
  }
  if (own.size < R.length) return null;
  const g: number[][] = Array.from({ length: parts }, () => []); for (const [c, p] of own) g[p].push(c);
  return g;
}
const Rcells = (cells: number[]) => cells.map((i) => B.cells[i]);
/** all tilings of region mask by pieces (placement lists restricted to region) */
function tilings(pls: PL[], R: number[], cap = 50): number[][] {
  const [r0, r1, r2] = maskOf(R);
  const lists = pls.map((P) => { const l: number[] = []; for (let j = 0; j < P.n; j++) if (!((P.m[3 * j] & ~r0) | (P.m[3 * j + 1] & ~r1) | (P.m[3 * j + 2] & ~r2))) l.push(j); return l; });
  const res: number[][] = []; const sel = new Array(pls.length).fill(-1);
  // first-empty-cell over region cells sorted
  const order = [...R].sort((a, b) => a - b);
  let u0 = 0, u1 = 0, u2 = 0, used = 0;
  const rec = (): boolean => {
    let c = -1; for (const x of order) if (!((((x >> 5) === 0 ? u0 : (x >> 5) === 1 ? u1 : u2) >>> (x & 31)) & 1)) { c = x; break; }
    if (c < 0) { res.push([...sel]); return res.length >= cap; }
    for (let p = 0; p < pls.length; p++) { if (used & (1 << p)) continue; const P = pls[p];
      for (const j of lists[p]) { if (P.cells[j][0] !== c) continue; const a = P.m[3 * j], b = P.m[3 * j + 1], d = P.m[3 * j + 2]; if ((a & u0) | (b & u1) | (d & u2)) continue;
        u0 |= a; u1 |= b; u2 |= d; used |= 1 << p; sel[p] = j; const s = rec(); u0 ^= a; u1 ^= b; u2 ^= d; used ^= 1 << p; sel[p] = -1; if (s) return true; } }
    return false;
  };
  rec(); return res;
}
function symSub(pls: PL[], t: number[]): string | null {
  const k = pls.length; const owner = new Map<number, number>();
  t.forEach((j, p) => { for (const c of pls[p].cells[j]) owner.set(c, p); });
  const adj = new Array(k).fill(0);
  for (const [c, p] of owner) for (const n of B.neighbors[c]) { const q = owner.get(n); if (q !== undefined && q !== p) adj[p] |= 1 << q; }
  for (let mask = 1; mask < 1 << k; mask++) {
    if ((mask & (mask - 1)) === 0) continue;
    // connected?
    let reach = mask & -mask, prev = 0; while (reach !== prev) { prev = reach; for (let p = 0; p < k; p++) if (reach & (1 << p)) reach |= adj[p] & mask; }
    if (reach !== mask) continue;
    const cells: number[] = []; for (let p = 0; p < k; p++) if (mask & (1 << p)) cells.push(...pls[p].cells[t[p]]);
    const [a, b, d] = maskOf(cells); const f = symFold(cells, a, b, d); if (f) return `${f}-fold union of ${cells.length} cells`;
  }
  return null;
}
const t0 = Date.now(); let tries = 0, multi = 0, legal = 0;
while ((Date.now() - t0) / 1000 < secs) {
  tries++;
  const size = lo + Math.floor(rnd() * (hi - lo + 1));
  const R = grow(size); if (R.length < size) continue;
  const parts = cut(R, m); if (!parts || parts.some((p) => p.length < minP)) continue;
  const shapes = parts.map(Rcells); if (new Set(shapes.map(rkey)).size !== m) continue;
  const pls = shapes.map(placeAll);
  const ts = tilings(pls, R);
  if (ts.length < 2) continue;
  multi++;
  // pairwise distances within R; all must be >= 5 (= m when m=5) and no tiling may have a symmetric sub-union
  let minD = 99; for (let a = 0; a < ts.length; a++) for (let b = a + 1; b < ts.length; b++) { let d = 0; for (let p = 0; p < m; p++) if (ts[a][p] !== ts[b][p]) d++; minD = Math.min(minD, d); }
  if (minD < 5) continue;
  const sym = ts.map((t) => symSub(pls, t)).find((x) => x);
  if (sym) continue;
  legal++;
  const rec = { m, size: R.length, tilings: ts.length, minD, region: Rcells(R).map((c) => [c.x, c.y]), pieces: shapes.map((s) => s.map((c) => [c.x, c.y])), sizes: shapes.map((s) => s.length).sort((a, b) => a - b), all: ts.map((t) => t.map((j, p) => Array.from(pls[p].cells[j]))) };
  appendFileSync(out, JSON.stringify(rec) + '\n');
  if (legal <= 5 || legal % 20 === 0) console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s legal ${legal} multi ${multi} tries ${tries} size ${R.length} tilings ${ts.length} sizes ${rec.sizes}`);
}
console.log('end tries', tries, 'multi-tiling', multi, 'legal flips', legal);
