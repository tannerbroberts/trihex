// Exhaustive split neighbourhood: every connected 2-split of every piece of a placed set (k -> k+1).
// Usage: npx tsx splitscan.mts <set.json> <out.jsonl> [nodeCap] [shard/nshards]
import { readFileSync, appendFileSync } from 'node:fs';
import { r3eval, shapeName, connected, rkey, toPs, toJSON, B } from './r3lib.ts';
const [file, out, capS, shardS] = process.argv.slice(2);
const cap = Number(capS ?? 5e7); const [sh, ns] = (shardS ?? '0/1').split('/').map(Number);
const placed: number[][][] = JSON.parse(readFileSync(file, 'utf8'));
const g: number[][] = placed.map((p) => p.map(([x, y]) => B.index.get(`${x},${y}`)!));
const baseKeys = toPs(g).map(rkey);
let cand = 0, t0 = Date.now();
for (let p = 0; p < g.length; p++) {
  const cells = g[p]; const n = cells.length; const seen = new Set<string>();
  for (let mask = 1; mask < (1 << n) - 1; mask++) {
    if (!(mask & 1)) continue; // part A contains cells[0]: each split once
    const A = cells.filter((_, i) => mask & (1 << i)), Bp = cells.filter((_, i) => !(mask & (1 << i)));
    if (A.length < 2 || Bp.length < 2 || !connected(A) || !connected(Bp)) continue;
    const g2 = g.map((x, i) => (i === p ? A : x)); g2.push(Bp);
    const ps = toPs(g2); const keys = ps.map(rkey);
    if (new Set(keys).size !== keys.length) continue;
    if (cand++ % ns !== sh) continue;
    const t = Date.now(); const e = r3eval(ps, { nodeCap: cap });
    const rec = { p, split: [shapeName(ps[p]), shapeName(ps[ps.length - 1])], valid: e.valid, u: e.u, score: e.score, reps: e.reps, capped: e.capped,
      viol: e.viols[0] ? { ...e.viols[0], shapes: e.viols[0].pieces.map((q) => shapeName(ps[q])) } : null, ms: Date.now() - t, pieces: e.valid ? toJSON(ps) : undefined };
    appendFileSync(out, JSON.stringify(rec) + '\n');
    if (e.valid) console.log('VALID', rec.split, e.u, e.score);
  }
}
console.log('done', cand, 'candidates', ((Date.now() - t0) / 1000).toFixed(0), 's');
