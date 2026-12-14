// Benchmark the fast checkers on the saved Session 2 sets against the definition-level references.
// Sets come from the dev server (as recheck.mts does) and are cached to sets.json next to this script.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCtx, rawSolutions, solData, meetMasks, rdistLocal, rsymLocal, type DistStats, type SymStats } from './lib.ts';
import { rdistBrute, pairwiseMinDist, rsymBrute } from './ref.ts';

const here = dirname(fileURLToPath(import.meta.url));
const cache = join(here, 'sets.json');
let sets: { name: string; pieces: { cells: { x: number; y: number }[] }[] }[];
if (existsSync(cache)) sets = JSON.parse(readFileSync(cache, 'utf8'));
else {
  sets = (await (await fetch('http://localhost:5173/api/sets')).json()).filter((s: any) => s.name.startsWith('Session 2'));
  writeFileSync(cache, JSON.stringify(sets.map((s) => ({ name: s.name, pieces: s.pieces.map((p) => ({ cells: p.cells })) }))));
}
const brute = !process.argv.includes('--fast-only');
for (const set of sets) {
  const ctx = makeCtx(4, set.pieces.map((p) => p.cells));
  let t = performance.now();
  const sols = rawSolutions(ctx).map((o) => solData(ctx, o));
  const tSolve = performance.now() - t;
  const ds: DistStats = { lifts: 0, skippedByArea: 0 }, ss: SymStats = { maps: 0, liveMaps: 0, closedSets: 0 };
  t = performance.now(); const fd = sols.map((s) => rdistLocal(ctx, s, meetMasks(ctx, s), ds)); const tFD = performance.now() - t;
  t = performance.now(); const fs = sols.map((s) => rsymLocal(ctx, s, ss)); const tFS = performance.now() - t;
  console.log(`\n${set.name}: k=${ctx.k}, raw ${sols.length} (solve ${(tSolve / 1000).toFixed(1)} s)`);
  console.log(`  fast R-dist: ${fd.filter(Boolean).length}/${sols.length} solutions have a <=4 swap; ${(tFD / sols.length).toFixed(3)} ms/solution, ${(ds.lifts / sols.length).toFixed(0)} lifts/solution, ${(ds.skippedByArea / sols.length).toFixed(0)} two-component sets cut by area`);
  const ex = fd.find(Boolean); if (ex) console.log(`    e.g. Q = {${ex.Q}} (${ex.comps} component${ex.comps > 1 ? 's' : ''})`);
  console.log(`  fast R-sym : ${fs.filter(Boolean).length}/${sols.length} solutions have a symmetric union; ${(tFS / sols.length).toFixed(3)} ms/solution, ${(ss.liveMaps / sols.length).toFixed(1)} of ${(ss.maps / sols.length).toFixed(0)} rotations live/solution`);
  const ey = fs.find(Boolean); if (ey) console.log(`    e.g. ${ey.pieces.length} pieces, ${ey.cells} cells, ${ey.fold}-fold`);
  if (!brute) continue;
  t = performance.now(); const pm = pairwiseMinDist(ctx, sols); const tPW = performance.now() - t;
  t = performance.now(); const bd = sols.map((s) => rdistBrute(ctx, s)); const tBD = performance.now() - t;
  t = performance.now(); const bs = sols.map((s) => rsymBrute(ctx, s)); const tBS = performance.now() - t;
  let mD = 0, mD2 = 0, mS = 0;
  sols.forEach((_, i) => { if (!!fd[i] !== !!bd[i]) mD++; if (!!fd[i] !== pm[i] <= 4) mD2++; if (!!fs[i] !== !!bs[i]) mS++; });
  const minD = Math.min(...pm);
  console.log(`  reference: pairwise min distance ${minD} (${(tPW).toFixed(0)} ms total), brute lift-all ${(tBD / sols.length).toFixed(2)} ms/solution, brute R-sym ${(tBS / sols.length).toFixed(2)} ms/solution`);
  console.log(`  per-solution mismatches: fast R-dist vs lift-all ${mD}, vs pairwise ${mD2}; fast R-sym vs brute ${mS}`);
}
