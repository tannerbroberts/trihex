// Enumerate every partition of a region R (<=31 cells) into exactly m connected parts of sizes lo..hi with distinct
// one-sided shapes; group by piece multiset; report multisets with >=2 tilings, and whether all their tilings
// are pairwise placement-disjoint (min distance m inside R).
import { type Cell, isUp } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { K, kc, rkey } from './lib.ts';
export interface Flip { keys: string[]; tilings: number[][]; disjoint: boolean; sizes: number[] }
export function partFlips(R: Cell[], m: number, lo: number, hi: number): { flips: Flip[]; partitions: number } {
  const n = R.length; if (n > 31) throw new Error('too big');
  const idx = new Map(R.map((c, i) => [kc(c), i]));
  const nb = R.map((c) => (isUp(c) ? [[1, 1], [-2, 1], [1, -2]] : [[-1, -1], [2, -1], [-1, 2]]).map(([a, b]) => idx.get(K(c.x + a, c.y + b))).filter((v): v is number => v !== undefined));
  const nbm = nb.map((l) => l.reduce((s, v) => s | (1 << v), 0));
  const FULL = n === 31 ? 0x7fffffff : (1 << n) - 1;
  const keyCache = new Map<number, string>();
  const keyOf = (mask: number) => { let k = keyCache.get(mask); if (k === undefined) { const cs: Cell[] = []; for (let i = 0; i < n; i++) if (mask & (1 << i)) cs.push(R[i]); k = rkey(cs); keyCache.set(mask, k); } return k; };
  const popc = (x: number) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };
  const connectedMask = (mask: number) => { if (!mask) return true; const low = mask & -mask; let seen = low, fr = low; while (fr) { let nx = 0; for (let i = 0; i < n; i++) if (fr & (1 << i)) nx |= nbm[i]; nx &= mask & ~seen; seen |= nx; fr = nx; } return seen === mask; };
  // connected subsets of `avail` containing cell v, size lo..hi
  function subsets(v: number, avail: number, maxS: number): number[] {
    const out: number[] = []; const seen = new Set<number>();
    const rec = (S: number, size: number, frontier: number) => {
      if (seen.has(S)) return; seen.add(S);
      if (size >= lo) out.push(S);
      if (size === maxS) return;
      let f = frontier;
      while (f) { const b = f & -f; f ^= b; const i = 31 - Math.clz32(b);
        rec(S | b, size + 1, (frontier | nbm[i]) & avail & ~(S | b)); }
    };
    rec(1 << v, 1, nbm[v] & avail);
    return out;
  }
  const groups = new Map<string, { keys: string[]; tilings: number[][] }>();
  let partitions = 0;
  const parts: number[] = [];
  function go(avail: number, left: number) {
    if (left === 1) {
      const sz = popc(avail); if (sz < lo || sz > hi || !connectedMask(avail)) return;
      parts.push(avail); record(); parts.pop(); return;
    }
    const v = 31 - Math.clz32(avail & -avail);
    const rem = popc(avail);
    const maxS = Math.min(hi, rem - lo * (left - 1));
    for (const S of subsets(v, avail, maxS)) {
      const restSize = rem - popc(S); if (restSize > hi * (left - 1)) continue;
      parts.push(S); go(avail & ~S, left - 1); parts.pop();
    }
  }
  function record() {
    partitions++;
    const ks = parts.map(keyOf);
    if (new Set(ks).size !== m) return;
    const order = ks.map((k, i) => [k, i] as [string, number]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const gk = order.map((o) => o[0]).join('#');
    let g = groups.get(gk); if (!g) groups.set(gk, (g = { keys: order.map((o) => o[0]), tilings: [] }));
    g.tilings.push(order.map((o) => parts[o[1]]));
  }
  go(FULL, m);
  const flips: Flip[] = [];
  for (const g of groups.values()) if (g.tilings.length >= 2) {
    let disjoint = true;
    for (let a = 0; a < g.tilings.length; a++) for (let b = a + 1; b < g.tilings.length; b++) if (g.tilings[a].some((x, i) => x === g.tilings[b][i])) disjoint = false;
    flips.push({ keys: g.keys, tilings: g.tilings, disjoint, sizes: g.keys.map((k) => k.split(';').length) });
  }
  return { flips, partitions };
}
