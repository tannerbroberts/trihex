// Classify two-component (trade) minimal swaps found in random solutions, and count solutions whose
// only <=4 swaps are trades (a connected-only checker would wrongly pass them).
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { makeCtx, rawSolutions, solData, meetMasks, allMoveRefill, components, tradeAreaOk, popcount, bits } from './lib.ts';

const n = +(process.argv[2] ?? 3), budget = +(process.argv[3] ?? 90) * 1000, seed0 = +(process.argv[4] ?? 3);
const maxSize = n === 2 ? 6 : 7, area = 6 * n * n;
const cat = catalog(maxSize);
let seed = seed0; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const t0 = Date.now();
const types: Record<string, number> = {}; const examples: Record<string, string> = {};
let sols = 0, tradeOnly = 0, tradeOnlySets = 0, anyTrade = 0, setsSolved = 0, wrongVerdict = 0, invalidSets = 0;
while (Date.now() - t0 < budget) {
  const order = cat.map((s) => s.id).sort(() => rnd() - 0.5).sort((a, b) => (cat[a].size - cat[b].size) * (rnd() < 0.5 ? 1 : 0));
  const pick: number[] = []; let sum = 0;
  for (const id of order) { if (sum + cat[id].size <= area && rnd() < 0.5) { pick.push(id); sum += cat[id].size; } if (sum === area) break; }
  if (sum !== area || pick.length < 5) continue;
  const ctx = makeCtx(n, pick.map((id) => cat[id].cells));
  const raw = rawSolutions(ctx, 3000);
  let setTradeOnly = false, setConn = false, setTrade = false; if (raw.length) setsSolved++;
  for (const own of raw) {
    sols++;
    const s = solData(ctx, own), mm = meetMasks(ctx, s), k = ctx.k;
    let conn = false, trade = false;
    for (let Q = 1; Q < 1 << k; Q++) {
      const c = popcount(Q); if (c < 2 || c > 4) continue;
      const comps = components(s.adj, Q);
      if (comps.length > 2) continue;
      if (comps.length === 2 && !tradeAreaOk(ctx, comps[0], comps[1])) continue;
      if (comps.length === 1 && conn) continue;
      const r = allMoveRefill(ctx, s, mm, Q);
      if (!r) continue;
      if (comps.length === 1) { conn = true; continue; }
      // block type: which pieces land in which component's hole
      const [Q1, Q2] = comps[0] < comps[1] || popcount(comps[0]) <= popcount(comps[1]) ? comps : [comps[1], comps[0]];
      const h1 = new Set(bits(Q1).flatMap((p) => s.cells[p]));
      const ps = bits(Q);
      let P1 = 0; ps.forEach((p, i) => { if (h1.has(r[i][0])) P1 |= 1 << p; });
      if (P1 === Q1) { types['non-minimal (two independent swaps)'] = (types['non-minimal (two independent swaps)'] ?? 0) + 1; continue; }
      trade = true;
      const a = popcount(Q1), b = popcount(Q2), shared = popcount(P1 & Q1);
      let t: string;
      if (a + b === 3) t = 'T3 trade: X = Y+Z, {X} <-> {Y,Z}';
      else if (a === 1 || b === 1) {
        const single = a === 1 ? Q1 : Q2, Pside = a === 1 ? P1 : Q & ~P1;
        t = popcount(Pside) === 3 ? 'D13: X = Y+Z+W' : 'D12a: {X}->{Y,Z}, {Y,Z,W}->{X,W}';
        void single;
      } else {
        const p1 = popcount(P1);
        t = p1 === 1 || p1 === 3 ? 'D12b: {X,Y}->{Z}, {Z,W}->{X,Y,W}' : shared === 0 ? 'E22: {X,Y}<->{Z,W}' : 'X22: {X,Y}->{X,Z}, {Z,W}->{Y,W}';
      }
      types[t] = (types[t] ?? 0) + 1;
      examples[t] ??= `H_${n} pieces ${pick.map((id) => cat[id].name).join(' ')}; Q1={${bits(Q1).map((p) => cat[pick[p]].name)}} Q2={${bits(Q2).map((p) => cat[pick[p]].name)}} refill puts {${bits(P1).map((p) => cat[pick[p]].name)}} in Q1's hole`;
    }
    if (trade) { anyTrade++; setTrade = true; } if (conn) setConn = true;
    if (trade && !conn) { tradeOnly++; setTradeOnly = true; }
  }
  if (setTradeOnly) tradeOnlySets++; if (setConn || setTrade) invalidSets++; if (setTrade && !setConn) wrongVerdict++;
}
console.log(`H_${n}, seed ${seed0}, ${(Date.now() - t0) / 1000}s: ${sols} solutions, ${anyTrade} with a trade swap, ${tradeOnly} whose only swaps are trades (${tradeOnlySets} sets)`);
console.log(`sets with solutions ${setsSolved}, R-dist-invalid ${invalidSets}, of which a connected-only checker would call VALID: ${wrongVerdict}`);
console.log('minimal trade swaps by type (counted per lifted set):', types);
for (const [t, e] of Object.entries(examples)) console.log(`  ${t}\n    ${e}`);
