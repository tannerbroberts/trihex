import { CAT, tile, B4 } from './board.ts';
import { findSwap } from './rigid.ts';
import { symPerms } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { appendFileSync } from 'node:fs';
// usage: hunt2.ts K tries cap [maxSize]  ; env MAND=names (forced members)
const K = Number(process.argv[2]), TRIES = Number(process.argv[3] ?? 50), CAP = Number(process.argv[4] ?? 5e6), MAXS = Number(process.argv[5] ?? 8);
const MAND = (process.env.MAND ?? '').split(',').filter(Boolean);
const bySize = new Map<number, typeof CAT>(); for (const s of CAT) if (s.size <= MAXS) (bySize.get(s.size) ?? bySize.set(s.size, []).get(s.size)!).push(s);
const perms = symPerms(B4);
const LOG = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/hunt2-log.jsonl';
function randomSet(): typeof CAT | null {
  const mand = CAT.filter((s) => MAND.includes(s.name));
  let area = 96 - mand.reduce((a, s) => a + s.size, 0); let r = K - mand.length;
  const sizes: number[] = [];
  for (let i = 0; i < r; i++) { const rem = r - i; const lo = Math.max(2, area - MAXS * (rem - 1)), hi = Math.min(MAXS, area - 2 * (rem - 1)); if (lo > hi) return null; const mean = area / rem; let s = Math.round(mean + (Math.random() - 0.5) * 3); s = Math.min(hi, Math.max(lo, s)); sizes.push(s); area -= s; }
  const out = [...mand];
  for (const s of sizes) { const c = (bySize.get(s) ?? []).filter((x) => !out.includes(x)); if (!c.length) return null; out.push(c[Math.floor(Math.random() * c.length)]); }
  return out;
}
const tally: Record<string, number> = {};
for (let t = 0; t < TRIES; t++) {
  const set = randomSet(); if (!set) { t--; continue; }
  let n = 0, bad: string | null = null; const sols: number[][] = [];
  const r = tile(set, [], (s) => { n++; const sw = findSwap(s); if (sw) { bad = sw.map((i) => s[i][0].name).join('+'); return true; } const a = new Array(96); s.forEach(([p, c]) => c.forEach((x) => (a[x] = p.id))); sols.push(a); return false; }, CAP);
  const status = bad ? 'INVALID' : r.stopped ? 'UNKNOWN' : n === 0 ? 'UNSOLVABLE' : 'VALID';
  tally[status] = (tally[status] ?? 0) + 1;
  const res: any = { K, status, names: set.map((s) => s.name).sort(), rawSeen: n, nodes: r.nodes, swap: bad };
  if (status === 'VALID') {
    const mc = set.every((s) => set.some((q) => q.id === s.mirrorId)); const G = mc ? perms : perms.slice(0, 6);
    const orb = new Set<string>(); for (const a of sols) { let best = ''; for (const p of G) { const img = new Array(96); for (let i = 0; i < 96; i++) img[p[i]] = a[i]; const k = img.join('.'); if (!best || k < best) best = k; } orb.add(best); }
    res.raw = n; res.u = orb.size; res.score = K * orb.size;
    console.log(JSON.stringify(res));
  }
  appendFileSync(LOG, JSON.stringify(res) + '\n');
}
console.log('K', K, tally);
