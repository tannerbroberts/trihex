import { oneSided, anchor, K, KX, KY, type OS } from './lib.ts';
import { neighborCells } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { shapeKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
const ROT = { rotate: true, flip: false };
/** count all tilings of region by pieces each used once */
export function countTilings(region: number[], ps: OS[], cap = 2): number {
  const R = new Set(region); const used = ps.map(() => false); const occ = new Set<number>(); let n = 0;
  const rec = () => {
    if (n >= cap) return;
    let lo = -1;
    for (const c of R) if (!occ.has(c) && (lo < 0 || KY(c) < KY(lo) || (KY(c) === KY(lo) && KX(c) < KX(lo)))) lo = c;
    if (lo < 0) { n++; return; }
    for (let p = 0; p < ps.length; p++) { if (used[p]) continue;
      for (const or of ps[p].orients) { const cells = anchor(or, 0, KX(lo), KY(lo));
        if (!cells || cells.some((q) => !R.has(q) || occ.has(q))) continue;
        used[p] = true; cells.forEach((q) => occ.add(q)); rec(); used[p] = false; cells.forEach((q) => occ.delete(q)); } }
  };
  rec(); return n;
}
/** naive: fix A orientation 0; every adjacent placement of B; count tilings */
export function naivePair(A: OS, B: OS): boolean {
  const a = A.orients[0].map((c) => K(c.x, c.y)); const aset = new Set(a);
  const border = new Set<number>();
  for (const c of A.orients[0]) for (const nb of neighborCells(c)) { const k = K(nb.x, nb.y); if (!aset.has(k)) border.add(k); }
  const tried = new Set<string>();
  for (const t of border) for (const or of B.orients) for (let j = 0; j < or.length; j++) {
    const b = anchor(or, j, KX(t), KY(t)); if (!b || b.some((q) => aset.has(q))) continue;
    const s = [...b].sort().join(','); if (tried.has(s)) continue; tried.add(s);
    if (countTilings([...a, ...b], [A, B]) >= 2) return true;
  }
  return false;
}
if (process.argv[1].endsWith('naive.ts')) {
  const N = Number(process.argv[2] ?? 6);
  const S = oneSided(N); const t0 = Date.now(); const forb: string[] = [];
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (naivePair(S[i], S[j]) || naivePair(S[j], S[i])) forb.push(`${i},${j}`);
  const fast = JSON.parse(require('fs').readFileSync(`/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(','));
  const fs = new Set(fast), ns = new Set(forb);
  console.log('naive', forb.length, 'fast', fast.length, 'naive-only', forb.filter((x) => !fs.has(x)), 'fast-only', fast.filter((x: string) => !ns.has(x)), 'ms', Date.now() - t0);
}
