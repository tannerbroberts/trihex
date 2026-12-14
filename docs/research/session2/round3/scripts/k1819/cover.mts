// Covering method for profile A (all 12 small pieces; big part = 7 pieces, sizes 6..9, excess 3).
// 1. Plant: a random arrangement P of the 12 small pieces in which 2.0 + 3.0 are edge-adjacent and admit a 2-swap (strip or fan).
// 2. Enumerate every tiling of W = H_4 \ P by 7 distinct big shapes with total excess 3; collect the big parts.
// Every collected big part B gives a set (small u B) with a solution containing a 2-swap, so that set is INVALID.
// Usage: npx tsx cover.mts SEED SECONDS OUTFILE [MAXW]   (writes a bitset over profile-A big parts, ranked exactly)
import { shapes, N, NB, type St, allMove } from './core.ts';
import { writeFileSync } from 'node:fs';
let seed = +(process.argv[2] ?? 1); const SECS = +(process.argv[3] ?? 60); const OUT = process.argv[4] ?? 'cover.bin'; const MAXW = +(process.argv[5] ?? Infinity);
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SH = shapes(9);
const small = SH.filter((s) => s.size <= 5), bigs = SH.filter((s) => s.size >= 6);
const s2 = small.find((s) => s.name === '2.0')!, s3 = small.find((s) => s.name === '3.0')!;


// exact ranking of profile-A big parts: 7 distinct shapes of sizes 6..9, total size 45 (excess 3)
const bySize: number[][] = [[], [], [], [], [], [], [], [], [], []]; const posIn = new Int32Array(SH.length);
for (const s of bigs) { posIn[s.id] = bySize[s.size].length; bySize[s.size].push(s.id); }
const C = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return Math.round(r); };
const rankSub = (xs: number[], n: number) => { xs.sort((a, b) => a - b); let r = 0; for (let i = 0; i < xs.length; i++) r += C(xs[i], i + 1); return r; }; // colex
// types: [n6,n7,n8,n9]
const TYPES = [[6, 0, 0, 1], [5, 1, 1, 0], [4, 3, 0, 0]];
const typeSize = TYPES.map((t) => t.reduce((a, k, i) => a * C(bySize[6 + i].length, k), 1));
const typeOff: number[] = []; { let o = 0; for (const z of typeSize) { typeOff.push(o); o += z; } }
const TOTAL = typeSize.reduce((a, b) => a + b, 0);
const bits = new Uint8Array(Math.ceil(TOTAL / 8));
function rankCombo(ids: number[]): number {
  const g: number[][] = [[], [], [], []]; for (const id of ids) g[SH[id].size - 6].push(posIn[id]);
  const cnt = g.map((x) => x.length); const t = TYPES.findIndex((T) => T.every((k, i) => k === cnt[i])); if (t < 0) throw new Error('bad type');
  let r = 0; for (let i = 3; i >= 0; i--) r = r * C(bySize[6 + i].length, cnt[i]) + rankSub(g[i], bySize[6 + i].length);
  return typeOff[t] + r;
}
let st1 = 0, st2 = 0, st3 = 0;
function plant(): Int16Array | null {
  const own = new Int16Array(N).fill(-1);
  // 2.0 + 3.0 as a 5-strip: pick a 3.0 placement and a 2.0 placement adjacent so the union has 2 tilings
  for (let tries = 0; tries < 1000; tries++) {
    own.fill(-1);
    const p3 = s3.pl[Math.floor(rnd() * s3.pl.length)];
    const c2 = s2.pl.filter((p) => p.every((x) => !p3.includes(x)) && p.some((x) => p3.some((y) => NB[x].includes(y))));
    if (!c2.length) continue;
    const p2 = c2[Math.floor(rnd() * c2.length)];
    const st: St = { own, placed: [{ s: s3, cells: p3 }, { s: s2, cells: p2 }] };
    for (const x of p3) own[x] = 0; for (const x of p2) own[x] = 1;
    if (!allMove(st, [0, 1])) { st1++; continue; }
    // grow the rest of the small pieces adjacent to the cluster
    const rest = small.filter((s) => s !== s2 && s !== s3).sort(() => rnd() - 0.5);
    let ok = true;
    for (const s of rest) {
      const opts = s.pl.filter((p) => p.every((x) => own[x] < 0) && p.some((x) => NB[x].some((y) => own[y] >= 0)));
      if (!opts.length) { ok = false; st2++; break; }
      // compact growth: score = contacts with occupied cells or board edge
      const sc = (q: number[]) => { let t = 0; for (const x of q) { t += 3 - NB[x].length; for (const y of NB[x]) if (own[y] >= 0) t++; } return t + rnd(); };
      let p = opts[0], bs = -1; for (const q of opts) { const v = sc(q); if (v > bs) { bs = v; p = q; } } const id = st.placed.length; st.placed.push({ s, cells: p }); for (const x of p) own[x] = id;
    }
    if (!ok) continue;
    // complement components must each have area >= 6
    const seen = new Uint8Array(N); let bad = false;
    for (let c = 0; c < N && !bad; c++) if (own[c] < 0 && !seen[c]) {
      let a = 0; const fr = [c]; seen[c] = 1;
      while (fr.length) { const x = fr.pop()!; a++; for (const y of NB[x]) if (own[y] < 0 && !seen[y]) { seen[y] = 1; fr.push(y); } }
      if (a < 6) bad = true;
    }
    if (bad) { st3++; continue; }
    return own;
  }
  return null;
}

let totalNodes = 0, newBits = 0, nW = 0; const T0 = Date.now();
console.log('TOTAL', TOTAL, typeSize);
for (let w = 0; Date.now() - T0 < SECS * 1000 && w < MAXW; w++) {
  const own = plant(); if (!own) { console.log('plant failed', st1, st2, st3); continue; }
  const free = new Uint8Array(N); let area = 0; for (let c = 0; c < N; c++) if (own[c] < 0) { free[c] = 1; area++; }
  const used = new Uint8Array(SH.length); const chosen: number[] = []; let nodes = 0, tilings = 0; const mine = new Set<number>();
  const t0 = Date.now();
  const rec = (exc: number) => {
    nodes++;
    let f = 0; while (f < N && !free[f]) f++;
    if (f === N) { if (chosen.length === 7 && exc === 3) { tilings++; const r = rankCombo([...chosen]); mine.add(r); if (!(bits[r >> 3] & (1 << (r & 7)))) { bits[r >> 3] |= 1 << (r & 7); newBits++; } } return; }
    if (chosen.length >= 7) return;
    for (const s of bigs) {
      if (used[s.id] || exc + s.size - 6 > 3) continue;
      for (const p of s.plAt[f]) {
        let ok = true; for (const x of p) if (!free[x]) { ok = false; break; }
        if (!ok) continue;
        for (const x of p) free[x] = 0; used[s.id] = 1; chosen.push(s.id);
        rec(exc + s.size - 6);
        chosen.pop(); used[s.id] = 0; for (const x of p) free[x] = 1;
      }
    }
  };
  rec(0); totalNodes += nodes; nW++; writeFileSync(OUT, bits);
  console.log(`W${w}: area ${area}, nodes ${nodes}, tilings ${tilings}, combos ${mine.size}, cum covered ${newBits}, ${Date.now() - t0} ms`);
}
writeFileSync(OUT, bits);
console.log(`W ${nW}, total nodes ${totalNodes}, covered ${newBits} of ${TOTAL}`);
