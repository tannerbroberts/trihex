// Dedupe mined flips by (region shape up to rotation+translation, piece multiset); tabulate by area.
import { readFileSync } from 'node:fs';
import { rkey } from './lib.ts';
import { ascii } from './ascii.ts';
import { B } from './lib.ts';
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
const C = (a: number[][]) => a.map(([x, y]) => ({ x, y }));
const uniq = new Map<string, any>();
for (const r of rows) { const key = rkey(C(r.region)) + '#' + r.pieces.map((p: number[][]) => rkey(C(p))).sort().join('/'); if (!uniq.has(key)) uniq.set(key, r); }
const byArea: Record<number, number> = {}; const byT: Record<number, number> = {};
for (const r of uniq.values()) { byArea[r.size] = (byArea[r.size] ?? 0) + 1; byT[r.tilings] = (byT[r.tilings] ?? 0) + 1; }
console.log('raw records', rows.length, 'distinct flips', uniq.size); console.log('by area', JSON.stringify(byArea)); console.log('by #tilings', JSON.stringify(byT));
const small = [...uniq.values()].sort((a, b) => a.size - b.size).slice(0, Number(process.env.SHOW ?? 3));
for (const r of small) {
  console.log(`\narea ${r.size}, piece sizes ${r.sizes}, tilings ${r.tilings}`);
  const T = r.all.slice(0, 2).map((t: number[][]) => ascii(t.map((cs) => cs.map((i) => [B.cells[i].x, B.cells[i].y]))).split('\n'));
  for (let i = 0; i < T[0].length; i++) console.log('  ' + T[0][i] + '    ' + T[1][i]);
  console.log('  tiling 1:', r.all[0].map((cs: number[]) => cs.map((i) => `(${B.cells[i].x},${B.cells[i].y})`).join('')).join(' | '));
  console.log('  tiling 2:', r.all[1].map((cs: number[]) => cs.map((i) => `(${B.cells[i].x},${B.cells[i].y})`).join('')).join(' | '));
}
