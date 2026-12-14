// Knuth tree-size estimate for the DFS over tilings of H_4 by K distinct one-sided pieces (sizes 2..MAXS),
// pruned by swap persistence (connected <=4 swaps) and symmetric unions containing the newest piece.
// Usage: npx tsx knuth.mts K MAXS PROBES SEED
import { shapes, N, type St, adjOf, swapNew, symUnion, patchViol } from './core.ts';
const PM = +(process.env.PM ?? 4); const K = +process.argv[2], MAXS = +process.argv[3], PROBES = +process.argv[4]; let seed = +(process.argv[5] ?? 1);
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SH = shapes(MAXS);
const sizesSorted = SH.map((s) => s.size).sort((a, b) => a - b);
function budgetOK(used: Uint8Array, m: number, r: number): boolean {
  if (m === 0) return r === 0;
  let lo = 0, c = 0; for (const s of SH) { /* SH sorted by size */ if (!used[s.id]) { lo += s.size; if (++c === m) break; } }
  if (c < m || lo > r) return false;
  let hi = 0; c = 0; for (let i = SH.length - 1; i >= 0; i--) if (!used[SH[i].id]) { hi += SH[i].size; if (++c === m) break; }
  return hi >= r;
}
void sizesSorted;
const depthSum = new Float64Array(K + 2); let leafSum = 0; let t0 = Date.now();
for (let pr = 0; pr < PROBES; pr++) {
  const st: St = { own: new Int16Array(N).fill(-1), placed: [] }; const used = new Uint8Array(SH.length);
  let w = 1, area = 0;
  for (;;) {
    depthSum[st.placed.length] += w;
    let f = 0; while (f < N && st.own[f] >= 0) f++;
    if (f === N) { if (st.placed.length === K) leafSum += w; break; }
    if (st.placed.length >= K) break;
    const kids: [number, number[]][] = [];
    for (const s of SH) {
      if (used[s.id]) continue;
      for (const p of s.plAt[f]) {
        if (p.some((x) => st.own[x] >= 0)) continue;
        used[s.id] = 1;
        if (budgetOK(used, K - st.placed.length - 1, N - area - s.size)) {
          const q = st.placed.length; st.placed.push({ s, cells: p }); for (const x of p) st.own[x] = q;
          const adj = adjOf(st);
          if (!symUnion(st, adj, q) && !(PM >= 5 ? patchViol(st, adj, q, PM) : swapNew(st, adj, q))) kids.push([s.id, p]);
          for (const x of p) st.own[x] = -1; st.placed.pop();
        }
        used[s.id] = 0;
      }
    }
    if (!kids.length) break;
    w *= kids.length;
    const [sid, p] = kids[Math.floor(rnd() * kids.length)];
    const q = st.placed.length; st.placed.push({ s: SH[sid], cells: p }); for (const x of p) st.own[x] = q; used[sid] = 1; area += SH[sid].size;
  }
}
console.log(`K=${K} MAXS=${MAXS} probes=${PROBES} seed time ${Date.now() - t0}ms`);
let tot = 0; for (let d = 0; d <= K; d++) { tot += depthSum[d] / PROBES; console.log(`depth ${d}: ${(depthSum[d] / PROBES).toExponential(2)}`); }
console.log(`nodes ~ ${tot.toExponential(2)}, rigid-ish leaves ~ ${(leafSum / PROBES).toExponential(2)}`);
