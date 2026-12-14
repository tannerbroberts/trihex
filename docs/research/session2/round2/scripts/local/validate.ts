// Random-set validation of the fast checkers on small boards, per solution:
//  - fast R-dist vs literal lift-all (and vs pairwise distance when the enumeration is complete);
//  - block lemma L4 directly: no all-move refill exists for any Q with >= 3 components, or 2 components failing the area filter;
//  - fast R-sym vs brute connected-subset R-sym;
//  - Lemma SD: every symmetric union of <= 4 pieces (or 5 with a fixed piece) is an R-dist hit.
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { makeCtx, rawSolutions, solData, meetMasks, rdistLocal, rsymLocal, allMoveRefill, components, tradeAreaOk, popcount } from './lib.ts';
import { rdistBrute, pairwiseMinDist, rsymBrute, rsymAll } from './ref.ts';

const n = +(process.argv[2] ?? 3), budget = +(process.argv[3] ?? 120) * 1000, seed0 = +(process.argv[4] ?? 1);
const maxSize = n === 2 ? 6 : 7, area = 6 * n * n;
const cat = catalog(maxSize);
let seed = seed0; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const t0 = Date.now();
const tot = { sets: 0, withSol: 0, sols: 0, distHits: 0, twoCompHits: 0, mism: 0, mismPW: 0, lemmaViol: 0, lemmaNonMinimal: 0, lemmaTested: 0, symHits: 0, symMism: 0, sdViol: 0, smallSym: 0, invalidSets: 0, symInvalidSets: 0, pwSets: 0 };
while (Date.now() - t0 < budget) {
  // random distinct pieces, small pieces favoured, total = board area, k >= 5
  const order = cat.map((s) => s.id).sort(() => rnd() - 0.5).sort((a, b) => (cat[a].size - cat[b].size) * (rnd() < 0.5 ? 1 : 0));
  const pick: number[] = []; let sum = 0;
  for (const id of order) { if (sum + cat[id].size <= area && rnd() < 0.5) { pick.push(id); sum += cat[id].size; } if (sum === area) break; }
  if (sum !== area || pick.length < 5 || pick.length > 30) continue;
  tot.sets++;
  const ctx = makeCtx(n, pick.map((id) => cat[id].cells));
  const raw = rawSolutions(ctx, 3000);
  if (!raw.length) continue;
  tot.withSol++;
  const sols = raw.map((o) => solData(ctx, o));
  const complete = raw.length < 3000;
  const pm = complete ? pairwiseMinDist(ctx, sols) : null;
  if (complete) tot.pwSets++;
  let setInvalid = false, setSym = false;
  sols.forEach((s, i) => {
    tot.sols++;
    const mm = meetMasks(ctx, s);
    const f = rdistLocal(ctx, s, mm);
    const b = rdistBrute(ctx, s);
    if (!!f !== !!b) tot.mism++;
    if (pm && !!f !== pm[i] <= 4) tot.mismPW++;
    if (f) { tot.distHits++; setInvalid = true; }
    if (rdistLocal(ctx, s, mm, undefined, 2)) tot.twoCompHits++;
    // block lemma, directly
    const k = ctx.k;
    for (let Q = 1; Q < 1 << k; Q++) {
      const c = popcount(Q); if (c < 2 || c > 4) continue;
      const comps = components(s.adj, Q);
      if (comps.length === 1 || (comps.length === 2 && tradeAreaOk(ctx, comps[0], comps[1]))) continue;
      tot.lemmaTested++;
      if (!allMoveRefill(ctx, s, mm, Q)) continue;
      tot.lemmaNonMinimal++;
      // a non-minimal refill must contain a smaller swap that the checker lifts
      let sub = false;
      for (let q = (Q - 1) & Q; q && !sub; q = (q - 1) & Q) {
        if (popcount(q) < 2) continue;
        const cq = components(s.adj, q);
        if (cq.length > 2 || (cq.length === 2 && !tradeAreaOk(ctx, cq[0], cq[1]))) continue;
        if (allMoveRefill(ctx, s, mm, q)) sub = true;
      }
      if (!sub) tot.lemmaViol++;
    }
    const fs = rsymLocal(ctx, s), bs = rsymBrute(ctx, s);
    if (!!fs !== !!bs) tot.symMism++;
    if (fs) { tot.symHits++; setSym = true; }
    // Lemma SD: small symmetric unions force an R-dist hit
    const small = rsymAll(ctx, s).filter((u) => u.pieces <= 4);
    if (small.length) { tot.smallSym++; if (!f) tot.sdViol++; }
  });
  if (setInvalid) tot.invalidSets++;
  if (setSym) tot.symInvalidSets++;
}
console.log(`H_${n}, ${(Date.now() - t0) / 1000}s, seed ${seed0}:`, JSON.stringify(tot));
