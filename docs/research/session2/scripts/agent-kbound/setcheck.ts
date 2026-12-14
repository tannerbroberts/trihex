import { CAT, byName, tile, B4 } from './board.ts';
import { findSwap } from './rigid.ts';
import { solutionKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
// usage: setcheck.ts name,name,...  -> all raw solutions, orbits under rotations, swap check per solution
const names = process.argv[2].split(','); const set = names.map((n) => byName.get(n)!);
const sols: [any, number[]][][] = []; const t0 = Date.now();
const r = tile(set, [], (s) => { sols.push(s); return sols.length >= Number(process.env.LIM ?? 1e6); }, Number(process.env.CAP ?? 5e8));
let nonRigid = 0; const swaps: Record<string, number> = {};
for (const s of sols) { const sw = findSwap(s); if (sw) { nonRigid++; const k = sw.map((i) => s[i][0].name).join('+'); swaps[k] = (swaps[k] ?? 0) + 1; } }
// orbit count under the 6 rotations: canonical key over rotations only
const keyRot = (s: [any, number[]][]) => { const a = new Array(B4.cells.length); s.forEach(([p, c]) => c.forEach((x) => (a[x] = p.id))); return a; };
import { symPerms } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
const perms = symPerms(B4).slice(0, 6);
const orb = new Set<string>();
for (const s of sols) { const a = keyRot(s); let best = ''; for (const p of perms) { const img = new Array(a.length); for (let i = 0; i < a.length; i++) img[p[i]] = a[i]; const k = img.join('.'); if (!best || k < best) best = k; } orb.add(best); }
console.log({ k: set.length, area: set.reduce((x, s) => x + s.size, 0), raw: sols.length, orbitsRot: orb.size, nonRigid, search: r, secs: (Date.now() - t0) / 1000 });
console.log(Object.entries(swaps).sort((a, b) => b[1] - a[1]).slice(0, 10));
