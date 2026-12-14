import { readFileSync } from 'node:fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/';
const TIES = process.env.TIES === '1';
const MAXS = Number(process.argv[2] ?? 8); const USE_TRI = process.argv[3] !== 'notri'; const AREA = Number(process.argv[4] ?? 96);
const extraTri = process.argv[5] ? JSON.parse(readFileSync(process.argv[5], 'utf8')) as number[][] : [];
const d = JSON.parse(readFileSync(D + 'pairs-8.json', 'utf8'));
const S = (d.shapes as any[]).filter((s) => s.size <= MAXS); const N = S.length; const W = MAXS + 1;
const pairBad = S.map(() => new Set<number>());
for (const [a, b] of d.forb) if (a < N && b < N) { pairBad[a].add(b); pairBad[b].add(a); }
const triOf = new Map<string, number[]>();
const tris = [...(USE_TRI ? JSON.parse(readFileSync(D + 'dissect-8.json', 'utf8')) : []), ...extraTri].filter((t: number[]) => t.every((x) => x < N));
for (const [a, b, c] of tris) for (const [x, y, z] of [[a, b, c], [a, c, b], [b, c, a]]) { const k = x < y ? `${x},${y}` : `${y},${x}`; (triOf.get(k) ?? triOf.set(k, []).get(k)!).push(z); }
const size = S.map((s) => s.size);
const f = (r: number) => (r === 0 ? 0 : r >= W ? Math.floor(r / W) : -1e9);
let best = Number(process.env.BEST ?? -1); let bestSets: number[][] = []; let nOpt = 0; let nodes = 0;
const ban = new Int32Array(N);
const chosen: number[] = [];
function bound(i: number, r: number): number {
  // greedy: smallest available candidates in order (sizes sorted ascending), count how many fit, plus wildcards in leftover
  let cnt = 0, rr = r, best = f(r) < 0 ? 0 : f(r);
  for (let j = i; j < N; j++) { if (ban[j]) continue; if (size[j] > rr) break; rr -= size[j]; cnt++; best = Math.max(best, cnt + Math.floor(rr / W)); }
  return chosen.length + best;
}
function dfs(i: number, r: number) {
  nodes++;
  const v = chosen.length + f(r);
  if (nodes % 5e6 === 0) console.log('nodes', nodes, 'best', best);
  if (v > best) { best = v; bestSets = [[...chosen]]; nOpt = 1; } else if (v === best) { nOpt++; if (bestSets.length < 100000) bestSets.push([...chosen]); }
  if (TIES ? bound(i, r) < best : bound(i, r) <= best) return;
  for (let j = i; j < N; j++) {
    if (ban[j] || size[j] > r) continue;
    // choose j
    const touched: number[] = [];
    for (const x of pairBad[j]) { ban[x]++; touched.push(x); }
    for (const c of chosen) { const k = c < j ? `${c},${j}` : `${j},${c}`; for (const z of triOf.get(k) ?? []) { ban[z]++; touched.push(z); } }
    chosen.push(j);
    dfs(j + 1, r - size[j]);
    chosen.pop(); for (const x of touched) ban[x]--;
    if (TIES ? bound(j + 1, r) < best : bound(j + 1, r) <= best) return;
  }
}
dfs(0, AREA);
console.log(`maxSize ${MAXS} tri ${USE_TRI}(${tris.length}) area ${AREA}: max k = ${best}, nodes ${nodes}, #optimal ${nOpt}`);
const show = (set: number[]) => set.map((i) => S[i].name).join(' ') + ` | area ${set.reduce((a, i) => a + size[i], 0)} + ${best - set.length} wild(≥${W})`;
for (const s of bestSets.slice(0, Number(process.env.SHOW ?? 8))) console.log('  ', show(s));
if (process.env.OUT) require('node:fs').writeFileSync(process.env.OUT, JSON.stringify(bestSets.map(s => s.map(i => S[i].name))));
const hist: Record<string, number> = {}; for (const s of bestSets) { const k = s.filter(i => size[i] <= 5).map(i => S[i].name).join(' '); hist[k] = (hist[k] ?? 0) + 1; }
console.log('small-piece (<=5) signatures among optimal:', Object.keys(hist).length, Object.entries(hist).slice(0, 20));
