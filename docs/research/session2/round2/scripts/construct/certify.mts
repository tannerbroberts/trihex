// Reference certifier for round 2. Derived from docs/research/session2/scripts/recheck.mts, changed only to:
//  - read one piece file (JSON [[[x,y],...],...], pieces as placed cells) instead of the server list;
//  - enumerate ALL raw solutions (no 3000 cap);
//  - count every overlapping pair at distance <= 4 (R-dist, current rule), not just d = 4;
//  - compute u by canonicalising raw solutions under the board symmetries that map the set to itself.
// It uses the repo solver (src/core/solver.ts, no symmetry breaking) and the orientations()-based symmetry test,
// sharing no search code with the round-2 fast evaluator.
// Usage: npx tsx certify.mts <file.json>
import { readFileSync } from 'node:fs';
import { makeBoard, type Cell, symPerms } from '../../../../../../src/core/geometry.ts';
import { solve } from '../../../../../../src/core/solver.ts';
import { orientations, shapeKey, normalize } from '../../../../../../src/core/pieces.ts';
const B = makeBoard(4); const MV = { rotate: true, flip: false };
const ps: Cell[][] = JSON.parse(readFileSync(process.argv[2], 'utf8')).map((p: number[][]) => p.map(([x, y]) => ({ x, y })));
const k = ps.length;
// set sanity: area 96, distinct one-sided shapes, connected pieces of size >= 2
const keys = ps.map((p) => shapeKey(p, MV));
if (ps.flat().length !== 96 || new Set(keys).size !== k || ps.some((p) => p.length < 2)) throw new Error('bad set');
const t0 = Date.now();
const sols: Int16Array[] = [];
for (const e of solve(B, ps.map((cells, id) => ({ id, cells })), { moves: MV, symmetryBreak: false })) if (e.t === 'solution') sols.push(Int16Array.from(e.assign));
// distance histogram over all pairs of raw solutions
const sig = sols.map((a) => { const g: number[][] = ps.map(() => []); a.forEach((p, i) => g[p].push(i)); return g.map((x) => x.join(',')); });
const hist: Record<number, number> = {};
for (let a = 0; a < sig.length; a++) for (let b = a + 1; b < sig.length; b++) { let d = 0; for (let i = 0; i < k; i++) if (sig[a][i] !== sig[b][i]) d++; hist[d] = (hist[d] ?? 0) + 1; }
const bad = Object.entries(hist).filter(([d]) => +d <= 4 && +d < k).reduce((t, [, c]) => t + c, 0);
// u: orbits under the 6 rotations, or all 12 symmetries if the set is closed under mirroring
const mirrorKey = (p: Cell[]) => shapeKey(normalize(p.map((c) => ({ x: c.y, y: c.x }))), MV);
const mc = ps.every((p) => keys.includes(mirrorKey(p)));
const perms = symPerms(B).slice(0, mc ? 12 : 6);
const canon = new Set<string>();
for (const s of sig) { let best: string | null = null; for (const perm of perms) { const b = s.map((blk) => blk.split(',').map((x) => perm[+x]).sort((p, q) => p - q).join(',')).sort().join('|'); if (best === null || b < best) best = b; } canon.add(best!); }
// symmetric connected unions of 2..k-1 pieces, per raw solution (reference method from recheck.mts)
let solsWithSym = 0, example = '';
const adjOf = (a: Int16Array) => { const adj = ps.map(() => new Set<number>()); B.cells.forEach((_, i) => B.neighbors[i].forEach((j: number) => { if (a[i] !== a[j]) adj[a[i]].add(a[j]); })); return adj; };
for (const a of sols) {
  const adj = adjOf(a); const cellsOf: Cell[][] = ps.map(() => []); a.forEach((p, i) => cellsOf[p].push(B.cells[i]));
  let found = '';
  const seen = new Set<number>(); let frontier: number[] = ps.map((_, i) => 1 << i);
  while (frontier.length && !found) {
    const next: number[] = [];
    for (const m of frontier) for (let i = 0; i < k && !found; i++) if (m & (1 << i)) for (const j of adj[i]) {
      const m2 = m | (1 << j); if (m2 === m || seen.has(m2)) continue; seen.add(m2);
      const cnt = m2.toString(2).replace(/0/g, '').length; if (cnt >= k) continue;
      const R: Cell[] = []; for (let t = 0; t < k; t++) if (m2 & (1 << t)) R.push(...cellsOf[t]);
      const o = orientations(R, MV).length; if (o < 6) { found = `${cnt} pieces, ${R.length} cells, ${6 / o}-fold`; break; }
      next.push(m2);
    }
    frontier = next;
  }
  if (found) { solsWithSym++; example ||= found; }
}
const ds = Object.keys(hist).map(Number);
console.log(`file ${process.argv[2].split('/').pop()}`);
console.log(`  k ${k}, sizes ${ps.map((p) => p.length).sort((a, b) => a - b).join(' ')}, mirror-closed ${mc}`);
console.log(`  raw ${sols.length} (complete enumeration), u ${canon.size} (orbits under ${perms.length} symmetries), score k*u = ${k * canon.size}`);
console.log(`  min distance ${ds.length ? Math.min(...ds) : '-'}, pairs at distance <= 4: ${bad}, histogram ${JSON.stringify(hist)}`);
console.log(`  solutions with a rotationally symmetric connected union of 2..k-1 pieces: ${solsWithSym}/${sols.length}${example ? ` (e.g. ${example})` : ''}`);
console.log(`  VERDICT: ${bad === 0 && solsWithSym === 0 && sols.length > 0 ? 'VALID' : 'INVALID'}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
