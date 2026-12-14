// Design-driven construction: put r disjoint catalogued flips (each a region of H_4 with two legal tilings by
// 5 distinct pieces) on the board, cut the rest into a random frame of distinct pieces, evaluate under round-2 rules.
// By the flip-product lemma every valid result has u >= 2^r (frame holds an asymmetric piece).
// Usage: npx tsx design.mts flips=<jsonl> r=2 frameMax=9 secs=600 seed=1 out=<jsonl>
import { readFileSync, appendFileSync } from 'node:fs';
import { B, N, rkey, evaluate, PERMS, cellAt } from './lib.ts';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const r = Number(args.r ?? 2), secs = Number(args.secs ?? 600), frameLo = Number(args.frameLo ?? 2), frameHi = Number(args.frameHi ?? 9);
let seed = Number(args.seed ?? 1) >>> 0; const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const flips = readFileSync(args.flips, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const out = args.out ?? 'design.jsonl';
const cellsOfIdx = (ix: number[]) => ix.map((i) => B.cells[i]);
const t0 = Date.now(); let tries = 0, built = 0, valid = 0, best = 0;
const stat: Record<string, number> = {};
while ((Date.now() - t0) / 1000 < secs) {
  tries++;
  const own = new Int16Array(N).fill(-1); const pieces: number[][] = []; let ok = true;
  for (let i = 0; i < r && ok; i++) {
    const f = pick(flips); const t0f: number[][] = f.all[Math.floor(rnd() * 2)];
    // random board symmetry + lattice translation that keeps the flip inside H_4 and off earlier flips
    let placed: number[][] | null = null;
    for (let tr = 0; tr < 60 && !placed; tr++) {
      const g = Math.floor(rnd() * 6), dx = 3 * (Math.floor(rnd() * 9) - 4), dy = 3 * (Math.floor(rnd() * 9) - 4);
      const cand = t0f.map((cs) => cs.map((c) => { const q = B.cells[PERMS[g][c]]; return cellAt(q.x + dx, q.y + dy); }));
      if (cand.every((cs) => cs.every((c) => c >= 0 && own[c] < 0))) placed = cand;
    }
    if (!placed) { ok = false; break; }
    for (const cs of placed) { for (const c of cs) own[c] = pieces.length; pieces.push(cs); }
  }
  if (!ok) continue;
  // frame: Voronoi-style growth from ~free/avg seeds; leftover singletons join a neighbour frame part
  const freeL = [...Array(N).keys()].filter((i) => own[i] < 0);
  const avg = frameLo + rnd() * (frameHi - frameLo);
  const nSeeds = Math.max(1, Math.round(freeL.length / avg));
  const fo = new Int16Array(N).fill(-1); const base = pieces.length;
  freeL.sort(() => rnd() - 0.5).slice(0, nSeeds).forEach((c, i) => { fo[c] = i; });
  let changed = true;
  while (changed) { changed = false; const order = freeL.filter((c) => fo[c] >= 0).sort(() => rnd() - 0.5);
    for (const c of order) { const fr = B.neighbors[c].filter((n) => own[n] < 0 && fo[n] < 0); if (fr.length) { fo[pick(fr)] = fo[c]; changed = true; } } }
  if (freeL.some((c) => fo[c] < 0)) { stat.unreached = (stat.unreached ?? 0) + 1; continue; }
  for (let i = 0; i < nSeeds; i++) pieces.push(freeL.filter((c) => fo[c] === i));
  void base;
  // merge size-1 parts into a neighbour piece
  const ownAll = new Int16Array(N); pieces.forEach((p, i) => p.forEach((c) => (ownAll[c] = i)));
  const sizes = pieces.map((p) => p.length);
  if (sizes.some((s) => s < 2)) { stat.tiny = (stat.tiny ?? 0) + 1; continue; }
  const ps = pieces.map(cellsOfIdx);
  if (new Set(ps.map(rkey)).size !== ps.length) { stat.dup = (stat.dup ?? 0) + 1; continue; }
  if (ps.length > 19) { stat.big = (stat.big ?? 0) + 1; continue; }
  built++;
  const e = evaluate(ps, { nodeCap: 3e7 });
  if (!e.valid) { const why = e.capped ? 'capped' : e.viol!.split(':')[0]; stat[why] = (stat[why] ?? 0) + 1; continue; }
  valid++;
  appendFileSync(out, JSON.stringify({ f: e.score, k: e.k, u: e.u, raw: e.raw, r, pieces: ps.map((p) => p.map((c) => [c.x, c.y])) }) + '\n');
  if (e.score > best) { best = e.score; console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s valid ${valid}/${built} best ${best} k ${e.k} u ${e.u}`); }
}
console.log('end tries', tries, 'built', built, 'valid', valid, 'best', best, JSON.stringify(stat));
