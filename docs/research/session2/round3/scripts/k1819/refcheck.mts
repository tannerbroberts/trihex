// Independent cross-check of INVALID verdicts with the definition-level round-2 reference checkers (ref.ts):
// draw random sets from profile G (no triamond) and profile A, enumerate solutions with rawSolutions (capped),
// and report the first solution on which rdistBrute or rsymBrute finds a violation.
// Usage: npx tsx refcheck.mts PROFILE(G|A) N SOLCAP SEED
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { makeCtx, rawSolutions, solData } from '../../../round2/scripts/local/lib.ts';
import { rdistBrute, rsymBrute } from '../../../round2/scripts/local/ref.ts';
const PROF = process.argv[2] ?? 'G', NS = +(process.argv[3] ?? 10), CAP = +(process.argv[4] ?? 20); let seed = +(process.argv[5] ?? 7);
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CAT = catalog(9); const by = (s: number) => CAT.filter((c) => c.size === s);
const pick = <T,>(a: T[], n: number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, n); };
const tally: Record<string, number> = {};
for (let i = 0; i < NS; i++) {
  let set;
  if (PROF === 'G') set = [...by(2), ...by(4), ...by(5), ...pick(by(6), 8)];
  else { const t = [[6, 0, 0, 1], [5, 1, 1, 0], [4, 3, 0, 0]][Math.floor(rnd() * 3)]; set = [...by(2), ...by(3), ...by(4), ...by(5), ...t.flatMap((k, j) => pick(by(6 + j), k))]; }
  const ctx = makeCtx(4, set.map((s) => s.cells));
  const t0 = Date.now(); const sols = rawSolutions(ctx, CAP); let verdict = sols.length ? 'no violation in first ' + sols.length : 'no solution within enumeration';
  for (let j = 0; j < sols.length; j++) {
    const s = solData(ctx, sols[j]); const d = rdistBrute(ctx, s);
    if (d) { verdict = `R-dist at sol ${j + 1}: ${d.map((p) => set[p].name).join(' ')}`; break; }
    const y = rsymBrute(ctx, s); if (y) { verdict = `R-sym at sol ${j + 1}`; break; }
  }
  const key = verdict.split(':')[0].replace(/ at sol \d+/, ''); tally[key] = (tally[key] ?? 0) + 1;
  console.log(`${verdict} (${Date.now() - t0} ms)`);
}
console.log(PROF, JSON.stringify(tally));
