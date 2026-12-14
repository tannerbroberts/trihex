// Clean-seeded set sampler: draw a random CLEAN tiling (clean.mts, rand mode), then test its piece set for validity
// with early abort. Usage: npx tsx seeded.mts K MAXS SAMPLES NODECAP [seed0]
import { execFileSync } from 'node:child_process';
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece } from './lib.ts';
import { checkSet } from './setcheck.mts';
const [K, MAXS, SAMPLES, CAP] = process.argv.slice(2, 6).map(Number); const seed0 = +(process.argv[6] ?? 100);
const CAT = catalog(MAXS); const tally: Record<string, number> = {};
const here = new URL('.', import.meta.url).pathname;
for (let i = 0; i < SAMPLES; i++) {
  const out = execFileSync('npx', ['tsx', here + 'clean.mts', String(K), String(MAXS), '30', 'rand', String(seed0 + i)], { encoding: 'utf8', cwd: process.cwd() });
  const m = out.match(/CLEAN k=\d+: (.*?)  \(/);
  if (!m) { tally.noclean = (tally.noclean ?? 0) + 1; console.log(`seed ${seed0 + i}: no clean tiling in 30 s`); continue; }
  const names = m[1].split(' ');
  const ps = names.map((n) => mkPiece(CAT.find((c) => c.name === n)!.cells, n));
  const r = checkSet(ps, CAP);
  tally[r.verdict] = (tally[r.verdict] ?? 0) + 1;
  console.log(JSON.stringify({ seed: seed0 + i, k: K, set: names.join(' '), ...r }));
}
console.log('TALLY', K, JSON.stringify(tally));
