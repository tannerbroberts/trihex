// Fixed-k repair-then-climb over partitions of H_4 (Round 3, k = 16/17).
// Invalid state: minimise (violating orbit reps, reps) lexicographically, evaluating with a violation budget equal to
// the current count (an abort means "worse": reject). Valid state: maximise k*u, aborting at the first violation.
// Moves keep k fixed: shift 1-2 boundary cells; re-cut two adjacent pieces; split one piece + merge two adjacent.
// Focus: with prob `focus`, the move starts at a cell of a piece involved in the current state's first violation.
// Usage: npx tsx kclimb.mts from=<placed set json> k=16 seed=1 secs=1500 out=<jsonl> cap=3e7 maxReps=400 minS=2 T=0
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { r3eval, shapeName, connected, groups, toPs, toJSON, ownerFromPlaced, mulberry, randomSplit, rkey, B, N, type R3Eval } from './r3lib.ts';

const A = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const K = Number(A.k ?? 16), secs = Number(A.secs ?? 1500), cap = Number(A.cap ?? 3e7), maxReps = Number(A.maxReps ?? 400);
const minS = Number(A.minS ?? 2), focusP = Number(A.focus ?? 0.5), T = Number(A.T ?? 0);
const rnd = mulberry(Number(A.seed ?? 1)); const out = A.out ?? 'kclimb.jsonl';
const tag = `[${A.seed ?? 1}]`;

let own = ownerFromPlaced(JSON.parse(readFileSync(A.from, 'utf8')).map((p: number[][]) => p.map(([x, y]) => ({ x, y }))));
let k = Math.max(...own) + 1;
const valid = (g: number[][]) => g.every((p) => p.length >= minS && connected(p)) && new Set(toPs(g).map(rkey)).size === g.length;
// raise k to K by random splits of large pieces
while (k < K) {
  const g = groups(own, k); const order = [...g.keys()].sort((a, b) => g[b].length - g[a].length);
  const p = order[Math.floor(rnd() * Math.min(8, order.length))];
  const take = randomSplit(g[p], rnd);
  if (!take) continue;
  const o2 = Int8Array.from(own); for (const c of take) o2[c] = k;
  if (valid(groups(o2, k + 1))) { own = o2; k++; }
}
if (k !== K) throw new Error(`seed has k=${k} > ${K}`);

const stats = new Map<string, number>(); // shape name -> count in first violations
const kindStats = new Map<string, number>();
const present = new Map<string, number>(); // shape name -> candidates evaluated that contain it
const note = (e: R3Eval, ps: ReturnType<typeof toPs>) => {
  for (const p of ps) { const n = shapeName(p); present.set(n, (present.get(n) ?? 0) + 1); }
  const v = e.viols[0]; if (!v) return;
  kindStats.set(v.info, (kindStats.get(v.info) ?? 0) + 1);
  for (const q of v.pieces) { const n = shapeName(ps[q]); stats.set(n, (stats.get(n) ?? 0) + 1); }
};
// objective: larger is better. valid: [1, score, 0]; invalid: [0, -viol, -reps]
type F = [number, number, number];
const better = (a: F, b: F) => a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] >= b[2];
// Reps-capped states (>= maxReps reps) are scored by the violations among their first maxReps reps; only a DLX node-cap
// hit with fewer reps is unscorable. (Round-3 fix: before, every reps-capped start froze the chain, see k16-17.md.)
const fOf = (e: R3Eval): F => e.valid ? [1, e.score, 0] : (e.capped && e.reps < maxReps) ? [-1, 0, 0] : [0, -e.violCount, -e.reps];

let ps = toPs(groups(own, k));
let e = r3eval(ps, { nodeCap: cap, maxViol: Infinity, maxReps });
let cur = fOf(e), curViolPieces = e.viols[0]?.pieces ?? [];
note(e, ps);
console.log(tag, 'start', cur, 'k', k, ps.map(shapeName).join(' '), e.viols[0]?.info);
appendFileSync(out, JSON.stringify({ t: 0, f: cur, k, reps: e.reps, pieces: toJSON(ps) }) + '\n');
let bestValid = 0, it = 0, acc = 0; const t0 = Date.now();
const writeStats = () => writeFileSync(out + '.stats.json', JSON.stringify({ it, acc, kinds: Object.fromEntries([...kindStats].sort((a, b) => b[1] - a[1])), shapes: Object.fromEntries([...stats].sort((a, b) => b[1] - a[1])), present: Object.fromEntries([...present].sort((a, b) => b[1] - a[1])) }, null, 1));

const pickCell = (o: Int8Array) => {
  if (curViolPieces.length && rnd() < focusP) {
    const p = curViolPieces[Math.floor(rnd() * curViolPieces.length)];
    const cs: number[] = []; for (let i = 0; i < N; i++) if (o[i] === p) cs.push(i);
    return cs[Math.floor(rnd() * cs.length)];
  }
  return Math.floor(rnd() * N);
};
while ((Date.now() - t0) / 1000 < secs) {
  it++;
  const o2 = Int8Array.from(own); const r = rnd();
  if (r < 0.65) { // boundary shift
    const n = rnd() < 0.7 ? 1 : 2;
    for (let t = 0; t < n; t++) { const c = pickCell(o2); const nbs = B.neighbors[c].filter((x) => o2[x] !== o2[c]); if (nbs.length) o2[c] = o2[nbs[Math.floor(rnd() * nbs.length)]]; }
  } else if (r < 0.9) { // re-cut two adjacent pieces
    const c = pickCell(o2); const nbs = B.neighbors[c].filter((x) => o2[x] !== o2[c]); if (!nbs.length) continue;
    const a = o2[c], b = o2[nbs[Math.floor(rnd() * nbs.length)]];
    const cells: number[] = []; for (let i = 0; i < N; i++) if (o2[i] === a || o2[i] === b) cells.push(i);
    const take = randomSplit(cells, rnd); if (!take) continue;
    for (const x of cells) o2[x] = take.has(x) ? a : b;
  } else { // split one piece, merge two adjacent others
    const c = pickCell(o2); const p = o2[c];
    const cs: number[] = []; for (let i = 0; i < N; i++) if (o2[i] === p) cs.push(i);
    const take = randomSplit(cs, rnd); if (!take) continue;
    const d = Math.floor(rnd() * N); const nb = B.neighbors[d].filter((x) => o2[x] !== o2[d] && o2[x] !== p && o2[d] !== p); if (!nb.length) continue;
    const a = o2[d], b = o2[nb[0]]; const lo = Math.min(a, b), hi = Math.max(a, b);
    for (let i = 0; i < N; i++) if (o2[i] === hi) o2[i] = lo;
    for (const x of take) o2[x] = hi;
  }
  const g = groups(o2, k); if (!valid(g)) continue;
  const ps2 = toPs(g);
  const slack = Number(A.slack ?? 1);
  const budget = cur[0] === 1 ? 0 : -cur[1] + (T > 0 ? slack : 0);
  const e2 = r3eval(ps2, { nodeCap: cap, maxViol: budget, maxReps });
  note(e2, ps2);
  let f2 = fOf(e2);
  if (e2.valid && e2.score > bestValid) {
    bestValid = e2.score;
    console.log(tag, `${((Date.now() - t0) / 1000).toFixed(0)}s it${it} VALID k ${k} u ${e2.u} score ${e2.score}`, ps2.map(shapeName).join(' '));
    appendFileSync(out, JSON.stringify({ t: (Date.now() - t0) / 1000, valid: true, f: f2, k, u: e2.u, score: e2.score, pieces: toJSON(ps2) }) + '\n');
  }
  const drift = Number(A.drift ?? 0.3);
  const accept = better(f2, cur)
    || (f2[0] === 0 && cur[0] === 0 && f2[1] === cur[1] && rnd() < drift)          // same violation count, more reps
    || (T > 0 && f2[0] === 0 && cur[0] === 0 && f2[1] < cur[1] && !e2.aborted && rnd() < T ** (cur[1] - f2[1])); // d more violating reps, prob T^d
  if (accept && e2.aborted) { // an aborted count is only a lower bound: re-evaluate before it becomes the current state
    const e3 = r3eval(ps2, { nodeCap: cap, maxViol: Infinity, maxReps }); f2 = fOf(e3); e2.viols = e3.viols;
  }
  if (accept) {
    if (!better(cur, f2) || f2[0] !== cur[0] || f2[1] !== cur[1]) console.log(tag, `${((Date.now() - t0) / 1000).toFixed(0)}s it${it} f ${f2} ${e2.viols[0]?.info ?? ''}`);
    acc++; own = o2; cur = f2; curViolPieces = e2.viols[0]?.pieces ?? [];
    appendFileSync(out, JSON.stringify({ t: (Date.now() - t0) / 1000, f: f2, k, reps: e2.reps, pieces: toJSON(ps2) }) + '\n');
  }
  if (it % 200 === 0) writeStats();
}
writeStats();
console.log(tag, 'end', cur, 'bestValid', bestValid, 'it', it, 'acc', acc);
