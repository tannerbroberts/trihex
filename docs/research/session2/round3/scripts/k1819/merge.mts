// Merge covering bitsets for profile A (k = 19; small = all 12 pieces of size <= 5; big = 7 shapes of sizes 6..9, total 45).
// Reports coverage per size type, then cross-checks random covered and uncovered big parts with round-2 checkSet.
// Usage: npx tsx merge.mts NSAMPLE CAP file1.bin file2.bin ...
import { readFileSync } from 'node:fs';
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece } from '../../../round2/scripts/bounds/lib.ts';
import { checkSet } from '../../../round2/scripts/bounds/setcheck.mts';
const NS = +(process.argv[2] ?? 0); const CAP = +(process.argv[3] ?? 2e6); const files = process.argv.slice(4);
const SH = catalog(9); SH.forEach((s, i) => { if (s.id !== i) throw new Error('catalog id != index'); });
const small = SH.filter((s) => s.size <= 5);
const bySize: number[][] = [[], [], [], [], [], [], [], [], [], []];
for (const s of SH) if (s.size >= 6) bySize[s.size].push(s.id);
const C = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return Math.round(r); };
const TYPES = [[6, 0, 0, 1], [5, 1, 1, 0], [4, 3, 0, 0]];
const typeSize = TYPES.map((t) => t.reduce((a, k, i) => a * C(bySize[6 + i].length, k), 1));
const typeOff: number[] = []; { let o = 0; for (const z of typeSize) { typeOff.push(o); o += z; } }
const TOTAL = typeSize.reduce((a, b) => a + b, 0);
const bits = new Uint8Array(Math.ceil(TOTAL / 8));
for (const f of files) { const b = readFileSync(f); for (let i = 0; i < bits.length; i++) bits[i] |= b[i]; }
const has = (r: number) => (bits[r >> 3] >> (r & 7)) & 1;
const unrankSub = (r: number, k: number) => { const out: number[] = []; for (let i = k; i >= 1; i--) { let x = i - 1; while (C(x + 1, i) <= r) x++; out.push(x); r -= C(x, i); } return out.reverse(); };
function unrank(r: number): number[] {
  let t = 0; while (t + 1 < TYPES.length && r >= typeOff[t + 1]) t++;
  let q = r - typeOff[t]; const ids: number[] = [];
  for (let i = 0; i < 4; i++) { const n = bySize[6 + i].length, k = TYPES[t][i], m = C(n, k); const sub = q % m; q = Math.floor(q / m); for (const x of unrankSub(sub, k)) ids.push(bySize[6 + i][x]); }
  return ids;
}
// rank (same formula as cover.mts) and round-trip check
const posIn = new Map<number, number>(); for (let z = 6; z <= 9; z++) bySize[z].forEach((id, i) => posIn.set(id, i));
const rankSub = (xs: number[]) => { xs.sort((a, b) => a - b); let r = 0; for (let i = 0; i < xs.length; i++) r += C(xs[i], i + 1); return r; };
function rankCombo(ids: number[]): number {
  const g: number[][] = [[], [], [], []]; for (const id of ids) g[SH[id].size - 6].push(posIn.get(id)!);
  const cnt = g.map((x) => x.length); const t = TYPES.findIndex((T) => T.every((k, i) => k === cnt[i]));
  let r = 0; for (let i = 3; i >= 0; i--) r = r * C(bySize[6 + i].length, cnt[i]) + rankSub(g[i]);
  return typeOff[t] + r;
}
{ let s2 = 99; let bad = 0; for (let i = 0; i < 200000; i++) { s2 = (s2 * 1103515245 + 12345) % 2147483648; const r = s2 % TOTAL; if (rankCombo(unrank(r)) !== r) bad++; } console.log('rank/unrank round-trip failures in 200000:', bad); }
let tot = 0;
for (let t = 0; t < TYPES.length; t++) { let c = 0; for (let r = typeOff[t]; r < typeOff[t] + typeSize[t]; r++) c += has(r); tot += c; console.log(`type ${TYPES[t].join('/')}: covered ${c} / ${typeSize[t]} (${((100 * c) / typeSize[t]).toFixed(2)}%)`); }
console.log(`TOTAL covered ${tot} / ${TOTAL} (${((100 * tot) / TOTAL).toFixed(3)}%)`);
let seed = 4242; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let x = seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const want of [1, 0]) {
  const tally: Record<string, number> = {};
  for (let i = 0, tries = 0; i < NS && tries < 1e7; tries++) {
    const r = Math.floor(rnd() * TOTAL); if (has(r) !== want) continue; i++;
    const set = [...small, ...unrank(r).map((id) => SH[id])];
    const res = checkSet(set.map((s) => mkPiece(s.cells, s.name)), CAP);
    tally[res.verdict] = (tally[res.verdict] ?? 0) + 1;
    if (res.verdict !== 'INVALID') console.log(`${want ? 'covered' : 'uncovered'} ${res.verdict} ${res.nodes} | ${set.map((s) => s.name).join(' ')}`);
  }
  console.log(`${want ? 'covered' : 'uncovered'} sample checkSet verdicts:`, tally);
}
