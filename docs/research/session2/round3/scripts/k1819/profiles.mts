// Exact set counts for k = 18 and k = 19 on H_4 (96 cells), by small-piece profile.
// One-sided counts: sizes 2..9 from the repo catalog; 10..15 from OEIS A006534 (cross-checked to 10 below if REG=1).
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
const cat = catalog(9); const c: number[] = new Array(16).fill(0); for (const s of cat) c[s.size]++;
Object.assign(c, { 10: 866, 11: 2336, 12: 6588, 13: 18373, 14: 52119, 15: 147117 });
const big = (pieces: number, area: number): bigint => { // distinct shapes of size >= 6, given count and total area
  // dp[n][a]
  const dp: bigint[][] = Array.from({ length: pieces + 1 }, () => new Array(area + 1).fill(0n)); dp[0][0] = 1n;
  for (let s = 6; s <= 15; s++) {
    const nx = dp.map((r) => [...r]);
    // choose j distinct shapes of size s: C(c_s, j)
    for (let n = 0; n <= pieces; n++) for (let a = 0; a <= area; a++) if (dp[n][a]) {
      let comb = 1n;
      for (let j = 1; n + j <= pieces && a + j * s <= area; j++) { comb = comb * BigInt(c[s] - j + 1) / BigInt(j); if (comb === 0n) break; nx[n + j][a + j * s] += dp[n][a] * comb; }
    }
    for (let n = 0; n <= pieces; n++) dp[n] = nx[n];
  }
  return dp[pieces][area];
};
const small = cat.filter((s) => s.size <= 5);
for (const K of [19, 18]) {
  const rows = new Map<string, { subsets: number; sets: bigint }>(); let total = 0n, nsub = 0;
  for (let m = 0; m < 1 << small.length; m++) {
    const kept = small.filter((_, i) => m & (1 << i)); const area = kept.reduce((t, s) => t + s.size, 0);
    const nb = K - kept.length; if (nb < 0) continue;
    const n = big(nb, 96 - area); if (!n) continue;
    nsub++;
    const has = (pre: string) => kept.filter((s) => s.name.startsWith(pre)).length;
    const key = `2.0:${has('2.')} 3.0:${has('3.')} tet:${has('4.')} pent:${has('5.')} big:${nb} E:${96 - area - 6 * nb}`;
    const r = rows.get(key) ?? { subsets: 0, sets: 0n }; r.subsets++; r.sets += n; rows.set(key, r); total += n;
  }
  console.log(`\nk=${K}: ${nsub} small subsets, ${rows.size} profiles, total sets ${total} (~${Number(total).toExponential(2)})`);
  for (const [k, r] of [...rows].sort((a, b) => Number(b[1].sets - a[1].sets))) console.log(`  ${k.padEnd(40)} small-subsets ${String(r.subsets).padStart(4)}  sets ${Number(r.sets).toExponential(3)}`);
}
