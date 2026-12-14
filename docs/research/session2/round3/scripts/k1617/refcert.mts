// Reference certificate for one placed set (JSON [[[x,y],...],...]) using round2/scripts/local/ref.ts:
//   all raw solutions (repo solver, no symmetry breaking, no cap);
//   per solution: rdistBrute (every 2..4-subset hole re-tiled, connected or not) and rsymBrute (BFS over connected unions);
//   pairwiseMinDist over all raw solutions (distance among pairs that share a placement);
//   u = orbits of raw solutions under the board symmetries that preserve the set.
// Usage: npx tsx refcert.mts <set.json>
import { readFileSync } from 'node:fs';
import { symPerms, type Cell } from '../../../../../../src/core/geometry.ts';
import { shapeKey, normalize } from '../../../../../../src/core/pieces.ts';
import { makeCtx, rawSolutions, solData, ROT } from '../../../round2/scripts/local/lib.ts';
import { rdistBrute, rsymBrute, pairwiseMinDist } from '../../../round2/scripts/local/ref.ts';
import { catalog } from '../../../scripts/agent-kbound/lib.ts';

const file = process.argv[2];
const ps: Cell[][] = JSON.parse(readFileSync(file, 'utf8')).map((p: number[][]) => p.map(([x, y]) => ({ x, y })));
const k = ps.length, t0 = Date.now();
const ctx = makeCtx(4, ps);
const keys = ps.map((p) => shapeKey(p, ROT));
const placed = new Set(ps.flat().map((c) => `${c.x},${c.y}`));
if (ps.flat().length !== 96 || placed.size !== 96 || ps.flat().some((c) => !ctx.B.index.has(`${c.x},${c.y}`))) throw new Error('not a tiling of H_4');
if (new Set(keys).size !== k || ps.some((p) => p.length < 2)) throw new Error('repeated shape or piece < 2');
const CAT = catalog(9); const NAME = new Map(CAT.map((s) => [s.key, s.name]));
const sols = rawSolutions(ctx).map((own) => solData(ctx, own));
let distBad = 0, symBad = 0, ex = '';
for (const s of sols) {
  const d = rdistBrute(ctx, s); if (d) { distBad++; ex ||= `swap of ${d.length}: ${d.map((p) => NAME.get(keys[p]) ?? p).join(' ')}`; }
  const y = rsymBrute(ctx, s); if (y) { symBad++; ex ||= `sym ${y.fold}-fold ${y.pieces}p ${y.cells}c`; }
}
const md = pairwiseMinDist(ctx, sols); const minD = Math.min(...md);
const mirrorKey = (p: Cell[]) => shapeKey(normalize(p.map((c) => ({ x: c.y, y: c.x }))), ROT);
const mc = ps.every((p) => keys.includes(mirrorKey(p)));
const perms = symPerms(ctx.B).slice(0, mc ? 12 : 6);
const canon = new Set<string>();
for (const s of sols) { let best: string | null = null; for (const perm of perms) { const b = s.cells.map((blk) => blk.map((x) => perm[x]).sort((p, q) => p - q).join(',')).sort().join('|'); if (best === null || b < best) best = b; } canon.add(best!); }
const u = canon.size;
console.log(`file ${file.split('/').pop()}`);
console.log(`  k ${k}, pieces ${ps.map((p, i) => NAME.get(keys[i]) ?? `${p.length}.?`).join(' ')}`);
console.log(`  sizes ${ps.map((p) => p.length).sort((a, b) => a - b).join(' ')}, mirror-closed ${mc}`);
console.log(`  raw ${sols.length} (complete enumeration), u ${u} (orbits under ${perms.length} symmetries), score k*u = ${k * u}`);
console.log(`  rdistBrute: solutions with a 2..4-piece re-tiling: ${distBad}/${sols.length}`);
console.log(`  rsymBrute: solutions with a symmetric connected union of 2..k-1 pieces: ${symBad}/${sols.length}`);
console.log(`  pairwiseMinDist: min distance among pairs sharing a placement: ${Number.isFinite(minD) ? minD : 'none (no such pair)'}`);
if (ex) console.log(`  first violation: ${ex}`);
console.log(`  VERDICT: ${distBad === 0 && symBad === 0 && sols.length > 0 && !(minD <= 4) ? 'VALID' : 'INVALID'}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
