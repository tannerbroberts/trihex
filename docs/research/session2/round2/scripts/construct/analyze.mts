// Structure of a valid set: its solutions, the "flips in context" (moved regions between nearest solutions),
// and the solution graph (orbit reps joined when some raw images are at distance <= D).
// Usage: npx tsx analyze.mts <set.json> [D=6]
import { readFileSync } from 'node:fs';
import { B, makeCtx, enumerate, expandRaw, orbitCount, rkey, nOrient, symFold, maskOf } from './lib.ts';
import { ascii } from './ascii.ts';
const ps = JSON.parse(readFileSync(process.argv[2], 'utf8')).map((p: number[][]) => p.map(([x, y]) => ({ x, y })));
const D = Number(process.argv[3] ?? 6);
const ctx = makeCtx(ps); const reps: Int32Array[] = [];
enumerate(ctx, (s) => { reps.push(Int32Array.from(s)); return false; });
const raw = expandRaw(ctx, reps); const k = ps.length;
console.log(`k ${k} reps ${reps.length} raw ${raw.length} u ${orbitCount(ctx, raw)}; sizes ${ps.map((p: any[]) => p.length).join(' ')}; orientations ${ps.map((p: any) => nOrient(p)).join(' ')}`);
// moved-region statistics over overlapping pairs with distance <= D
const regions = new Map<string, { d: number; cells: number; pieces: string; fold: number; count: number }>();
const hist: Record<number, number> = {};
for (let a = 0; a < raw.length; a++) for (let b = a + 1; b < raw.length; b++) {
  const diff: number[] = []; for (let i = 0; i < k; i++) if (raw[a][i] !== raw[b][i]) diff.push(i);
  hist[diff.length] = (hist[diff.length] ?? 0) + 1;
  if (diff.length > D || diff.length === k) continue;
  const cells = diff.flatMap((i) => raw[a][i].split(',').map(Number));
  const [m0, m1, m2] = maskOf(cells);
  const key = rkey(cells.map((i) => B.cells[i])) + '#' + diff.join(',');
  const r = regions.get(key); if (r) r.count++; else regions.set(key, { d: diff.length, cells: cells.length, pieces: diff.join(','), fold: symFold(cells, m0, m1, m2), count: 1 });
}
console.log('distance histogram', JSON.stringify(hist));
console.log(`distinct moved regions (up to rotation) for pairs at distance <= ${D}:`);
for (const r of [...regions.values()].sort((x, y) => x.d - y.d)) console.log(`  d=${r.d} pieces [${r.pieces}] region ${r.cells} cells, region symmetric: ${r.fold ? r.fold + '-fold' : 'no'}, pairs ${r.count}`);
console.log('\norbit representatives:');
const lab = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pics = reps.map((s) => ascii(ps.map((_: any, p: number) => Array.from(ctx.pl[p].cells[s[p]], (i) => [B.cells[i].x, B.cells[i].y])), lab).split('\n'));
for (let i = 0; i < pics.length; i += 4) { const g = pics.slice(i, i + 4); for (let l = 0; l < g[0].length; l++) console.log(g.map((x) => x[l]).join('   ')); console.log(); }
