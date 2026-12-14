import { CAT, tile, B4 } from './board.ts';
import { rigidSearch } from './rigidsearch.ts';
import { findSwap } from './rigid.ts';
import { symPerms } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { appendFileSync } from 'node:fs';
const K = Number(process.argv[2]); const MAXS = Number(process.argv[3] ?? 7); const TRIES = Number(process.argv[4] ?? 20); const CAP = Number(process.argv[5] ?? 3e7);
const MINS = Number(process.env.MINS ?? 2);
const MAND = (process.env.MAND ?? '').split(',').filter(Boolean);
const mand = CAT.filter((s) => MAND.includes(s.name));
const pool = CAT.filter((s) => s.size >= MINS && s.size <= MAXS && !MAND.includes(s.name));
const perms = symPerms(B4);
const LOG = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/hunt-log.jsonl';
for (let t = 0; t < TRIES; t++) {
  let seed: any = null;
  rigidSearch(mand, pool, { nodeCap: Number(process.env.SEEDCAP ?? 2e5), k: K, shuffle: true, onSol: (s) => { seed = s; return true; } });
  if (!seed) { console.log('try', t, 'no rigid seed'); continue; }
  const set = seed.map(([s]: any) => s);
  const names = set.map((s: any) => s.name).sort();
  // enumerate all solutions with cap; stop at first non-rigid
  let n = 0, bad = false; const sols: number[][] = [];
  const r = tile(set, [], (s) => { n++; if (findSwap(s)) { bad = true; return true; } const a = new Array(96); s.forEach(([p, c]) => c.forEach((x) => (a[x] = p.id))); sols.push(a); return false; }, CAP);
  let res: any = { K, names, sizes: set.map((s: any) => s.size).sort(), status: bad ? 'INVALID(swap)' : r.stopped ? 'UNKNOWN(cap)' : 'VALID', rawSeen: n, nodes: r.nodes };
  if (!bad && !r.stopped) {
    const mirrorClosed = set.every((s: any) => set.some((q: any) => q.id === s.mirrorId));
    const G = mirrorClosed ? perms : perms.slice(0, 6);
    const orb = new Set<string>(); for (const a of sols) { let best = ''; for (const p of G) { const img = new Array(96); for (let i = 0; i < 96; i++) img[p[i]] = a[i]; const k = img.join('.'); if (!best || k < best) best = k; } orb.add(best); }
    // also check pairwise distance >=4 between raw solutions (incl. symmetric copies): rigid already implies no pair at distance<=3
    res.u = orb.size; res.score = K * orb.size; res.mirrorClosed = mirrorClosed;
  }
  console.log(JSON.stringify(res)); appendFileSync(LOG, JSON.stringify(res) + '\n');
}
