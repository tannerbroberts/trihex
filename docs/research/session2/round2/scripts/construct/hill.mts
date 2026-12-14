// Hill-climb / anneal over partitions of H_4 under the round-2 rules (R-dist d>=5, R-sym).
// Moves: shift one boundary cell to a neighbouring piece; split a piece; merge two adjacent pieces.
// Objective: valid -> k*u ; invalid -> -(violating orbit reps) (graded repair mode).
// Usage: npx tsx hill.mts from=<file.json: [[[x,y],...],...]> seed=1 secs=1200 out=<jsonl> cap=3e7 T=0.0
import { readFileSync, appendFileSync } from 'node:fs';
import { type Cell } from '../../../../../../src/core/geometry.ts';
import { B, N, evaluate, rkey, toCells, makeCtx } from './lib.ts';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const secs = Number(args.secs ?? 600), cap = Number(args.cap ?? 3e7), T = Number(args.T ?? 0);
const splitP = Number(args.split ?? 0.08), mergeP = Number(args.merge ?? 0.04);
const minK = Number(args.minK ?? 5), maxK = Number(args.maxK ?? 19);
let seed = Number(args.seed ?? 1) >>> 0; const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const out = args.out ?? 'hill.jsonl';
const ps0: Cell[][] = JSON.parse(readFileSync(args.from, 'utf8')).map(toCells);

const connected = (cells: number[]) => {
  const S = new Set(cells); const seen = new Set([cells[0]]); const st = [cells[0]];
  while (st.length) { const c = st.pop()!; for (const n of B.neighbors[c]) if (S.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } }
  return seen.size === cells.length;
};
const groups = (o: Int8Array, k: number) => { const g: number[][] = Array.from({ length: k }, () => []); for (let i = 0; i < N; i++) g[o[i]].push(i); return g; };
const soft = Number(args.soft ?? 0); // soft>0: f = k*(reps - soft*violReps), walk through invalid sets
const fObj = (e: ReturnType<typeof evaluate>) => soft > 0 ? (e.capped ? -1e9 : e.k * (e.reps - soft * e.violCount)) : (e.valid ? e.score : e.capped ? -1e9 : -e.violCount);
let bestValid = 0;

let e = evaluate(ps0, { nodeCap: cap, abort: false });
const ctx0 = makeCtx(ps0);
let own = new Int8Array(N); { const s = e.sols[0]; ps0.forEach((_, p) => { for (const c of ctx0.pl[p].cells[s[p]]) own[c] = p; }); }
let k = ps0.length, cur = fObj(e), best = cur;
console.log('start f', cur, 'k', k, 'u', e.u, 'viol', e.violCount, e.viol);
appendFileSync(out, JSON.stringify({ t: 0, f: cur, k, u: e.u, valid: e.valid, pieces: groups(own, k).map((g) => g.map((i) => [B.cells[i].x, B.cells[i].y])) }) + '\n');
const t0 = Date.now(); let it = 0, acc = 0;
while ((Date.now() - t0) / 1000 < secs) {
  it++;
  const o2 = Int8Array.from(own); let k2 = k;
  const r = rnd();
  if (r < splitP && k < maxK) {
    const p = Math.floor(rnd() * k); const cells = [...Array(N).keys()].filter((i) => o2[i] === p); if (cells.length < 4) continue;
    const start = cells[Math.floor(rnd() * cells.length)]; const take = new Set([start]); const target = 2 + Math.floor(rnd() * (cells.length - 3));
    while (take.size < target) { const fr = [...take].flatMap((c) => B.neighbors[c]).filter((n) => o2[n] === p && !take.has(n)); if (!fr.length) break; take.add(fr[Math.floor(rnd() * fr.length)]); }
    for (const c of take) o2[c] = k; k2 = k + 1;
  } else if (r < splitP + mergeP && k > minK) {
    const c = Math.floor(rnd() * N); const nbs = B.neighbors[c].filter((n) => o2[n] !== o2[c]); if (!nbs.length) continue;
    const a = o2[c], b = o2[nbs[Math.floor(rnd() * nbs.length)]]; const lo = Math.min(a, b), hi = Math.max(a, b);
    for (let i = 0; i < N; i++) { if (o2[i] === hi) o2[i] = lo; }
    for (let i = 0; i < N; i++) if (o2[i] === k - 1) o2[i] = hi; // relabel last into hole
    k2 = k - 1;
  } else {
    const nMove = rnd() < 0.7 ? 1 : 2;
    for (let t = 0; t < nMove; t++) { const c = Math.floor(rnd() * N); const nbs = B.neighbors[c].filter((n) => o2[n] !== o2[c]); if (!nbs.length) continue; o2[c] = o2[nbs[Math.floor(rnd() * nbs.length)]]; }
  }
  const g = groups(o2, k2);
  if (g.some((p) => p.length < 2 || !connected(p))) continue;
  const ps = g.map((p) => p.map((i) => B.cells[i]));
  if (new Set(ps.map(rkey)).size !== k2) continue;
  const e2 = evaluate(ps, { nodeCap: cap, abort: soft > 0 ? false : cur > 0 });
  const f2 = fObj(e2);
  if (soft === 0 && cur > 0 && f2 <= 0) continue;
  if (e2.valid && e2.score > bestValid) { bestValid = e2.score; console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s it${it} VALID ${e2.score} k ${k2} u ${e2.u}`); appendFileSync(out, JSON.stringify({ t: (Date.now() - t0) / 1000, f: e2.score, k: k2, u: e2.u, raw: e2.raw, valid: true, pieces: ps.map((p) => p.map((c) => [c.x, c.y])) }) + '\n'); }
  const accept = f2 >= cur || (T > 0 && cur > 0 && rnd() < Math.exp((f2 - cur) / (T * Math.abs(cur))));
  if (accept) {
    acc++; own = o2; k = k2;
    if (f2 > best && soft === 0) {
      best = f2;
      console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s it${it} f ${f2} k ${k2} u ${e2.u} raw ${e2.raw} viol ${e2.violCount}`);
      appendFileSync(out, JSON.stringify({ t: (Date.now() - t0) / 1000, f: f2, k: k2, u: e2.u, raw: e2.raw, valid: e2.valid, pieces: ps.map((p) => p.map((c) => [c.x, c.y])) }) + '\n');
    }
    cur = f2;
  }
}
console.log('end best', best, 'bestValid', bestValid, 'iters', it, 'accepted', acc);
