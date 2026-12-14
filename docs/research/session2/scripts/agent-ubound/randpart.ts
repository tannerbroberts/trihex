// Random partitions of H_4 into k distinct one-sided pieces; check rule-A validity and count exactly.
import { makeBoard, type Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { rkey, witnessAmong, rigidity } from './lib.ts';
import { countExact } from './count.ts';
const k = Number(process.argv[2] ?? 6), tries = Number(process.argv[3] ?? 5), seed0 = Number(process.argv[4] ?? 1);
let seed = seed0; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const B = makeBoard(4); const N = B.cells.length;
function partition(): Cell[][] | null {
  const own = new Int16Array(N).fill(-1); const sizes = Array(k).fill(0);
  const seeds = new Set<number>(); while (seeds.size < k) seeds.add(Math.floor(rnd() * N));
  [...seeds].forEach((c, i) => { own[c] = i; sizes[i] = 1; });
  let filled = k;
  while (filled < N) {
    // pick a region with probability favouring small ones; add a random frontier cell
    const r = Math.floor(rnd() * k);
    const fr: number[] = [];
    for (let c = 0; c < N; c++) if (own[c] === r) for (const nb of B.neighbors[c]) if (own[nb] < 0) fr.push(nb);
    if (!fr.length) { if ([...Array(k).keys()].every((q) => { for (let c = 0; c < N; c++) if (own[c] === q) for (const nb of B.neighbors[c]) if (own[nb] < 0) return false; return true; })) return null; continue; }
    const c = fr[Math.floor(rnd() * fr.length)]; own[c] = r; sizes[r]++; filled++;
  }
  const ps: Cell[][] = Array.from({ length: k }, () => []);
  for (let c = 0; c < N; c++) ps[own[c]].push(B.cells[c]);
  if (ps.some((p) => p.length < 2)) return null;
  if (new Set(ps.map(rkey)).size !== k) return null;
  return ps;
}
for (let t = 0; t < tries; t++) {
  const ps = partition(); if (!ps) { t--; continue; }
  const t0 = Date.now();
  let v; try { v = witnessAmong(ps, { nodeCap: 2e7 }); } catch (e) { console.log('validity capped'); continue; }
  const t1 = Date.now();
  const sizes = ps.map((p) => p.length).join(','), rho = ps.map(rigidity).join(',');
  if (!v.ok) { console.log(`k=${k} INVALID ${v.why} [${v.bad}] sizes ${sizes} rho ${rho} (${t1 - t0}ms, skipped ${v.skipped} searched ${v.searched})`); continue; }
  const c = countExact(B, ps, 5e6);
  console.log(`k=${k} VALID sizes ${sizes} rho ${rho} raw ${c.raw} u ${c.u} score ${k * c.u} capped ${c.capped} (valid ${t1 - t0}ms, count ${Date.now() - t1}ms, skipped ${v.skipped}/${v.skipped + v.searched})`);
  console.log(JSON.stringify(ps));
}
