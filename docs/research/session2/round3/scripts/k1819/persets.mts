// Time per-set early-abort checks on uniform random k=19 sets (profile chosen by weight).
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece } from '../../../round2/scripts/bounds/lib.ts';
import { checkSet } from '../../../round2/scripts/bounds/setcheck.mts';
const CAT = catalog(9); let seed = +(process.argv[2] ?? 1); const NS = +(process.argv[3] ?? 20); const CAP = +(process.argv[4] ?? 2e6);
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const by = (s: number) => CAT.filter((c) => c.size === s);
const pick = <T,>(a: T[], n: number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, n); };
// profile A/B big-part templates weighted roughly by counts
const templates: [number, number[], number][] = [ // dropped pents, big sizes, weight
  [1, [6,6,6,6,6,6,7,7], 147], [1, [6,6,6,6,6,6,6,8], 36], [0, [6,6,6,6,7,7,7], 48], [0, [6,6,6,6,6,7,8], 60], [0, [6,6,6,6,6,6,9], 8], [2, [6,6,6,6,6,6,6,6,7], 49],
];
const W = templates.reduce((t, x) => t + x[2], 0);
for (let i = 0; i < NS; i++) {
  let r = rnd() * W, tp = templates[0]; for (const t of templates) { if ((r -= t[2]) < 0) { tp = t; break; } }
  const small = [...by(2), ...by(3), ...by(4), ...pick(by(5), 6 - tp[0])];
  const cnt: Record<number, number> = {}; for (const s of tp[1]) cnt[s] = (cnt[s] ?? 0) + 1;
  const bigp = Object.entries(cnt).flatMap(([s, n]) => pick(by(+s), n));
  const set = [...small, ...bigp]; const ps = set.map((s) => mkPiece(s.cells, s.name));
  const t0 = Date.now(); const r2 = checkSet(ps, CAP);
  console.log(`${r2.verdict.padEnd(10)} raw@${r2.badAt} nodes ${r2.nodes} ${Date.now() - t0}ms  ${r2.bad ?? ''} | ${set.map((s) => s.name).join(' ')}`);
}
