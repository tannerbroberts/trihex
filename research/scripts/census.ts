/** Exact census of H_n: npx tsx research/scripts/census.ts --n 2 --cap-seconds 3600 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { census } from '../core/census.ts';

const arg = (name: string, dflt: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : dflt;
};
const n = arg('n', 1);
const capSeconds = arg('cap-seconds', 3600);
const finderCap = arg('finder-cap', 2_000_000);
const nodeCap = arg('node-cap', 20_000_000);
const t0 = Date.now();
let last = 0;
const r = census(n, {
  finderCap, nodeCap, deadline: t0 + capSeconds * 1000,
  onProgress: (d, total) => { if (Date.now() - last > 10_000) { last = Date.now(); console.error(`${d}/${total}`); } },
});
const runtimeMs = Date.now() - t0;
const tally = (rule: 'A' | 'B' | 'C') => {
  const t: Record<string, number> = {};
  for (const e of r.sets) { const v = e.rules[rule] ?? 'unset'; t[v] = (t[v] ?? 0) + 1; }
  return t;
};
const out = {
  n, partitions: r.partitions, distinctSets: r.distinct, evaluated: r.sets.length, unevaluated: r.unevaluated,
  earlyExits: r.sets.filter((e) => e.early).length,
  caps: { capSeconds, finderCap, nodeCap }, runtimeMs,
  verdicts: { A: tally('A'), B: tally('B'), C: tally('C') },
  best: r.best,
  // every set that passes rule C (all A/B passes are among them, by A ⇒ B ⇒ C), plus any open row
  rows: r.sets.filter((e) => e.rules.C !== 'fail' || e.rules.A === 'open' || e.rules.B === 'open')
    .sort((a, b) => b.score - a.score),
};
mkdirSync('research/out', { recursive: true });
const file = `research/out/census-N${n}.json`;
writeFileSync(file, JSON.stringify(out, null, 1));
console.log(file, JSON.stringify({ partitions: out.partitions, distinct: out.distinctSets, runtimeMs, best: out.best }));
