import { dx, dy, catalog, oshapes, countTilings, touchingPlacements, basePlacement } from './lib.ts';
import { writeFileSync } from 'node:fs';
const MAX = Number(process.argv[2] ?? 7);
const cat = catalog(MAX);
const os = cat.map(oshapes);
console.log('count', cat.length, cat.map(s=>s.size).reduce((m:any,s)=>(m[s]=(m[s]??0)+1,m),{}));
const forb: [number, number, string][] = [];
const t0 = Date.now();
for (let a = 0; a < cat.length; a++) for (let b = a + 1; b < cat.length; b++) {
  // fix the larger piece? fix a
  const A = new Set(basePlacement(os[a]));
  let found = '';
  for (const pb of touchingPlacements(A, os[b])) {
    const R = new Set([...A, ...pb]);
    const col: number[][][] = [];
    if (countTilings(R, [os[a], os[b]], 2, col) >= 2) { found = JSON.stringify(col.map(t => t.map(ks => ks.map(k => [dx(k), dy(k)])))); break; }
  }
  if (found) forb.push([a, b, found]);
}
console.log('forbidden pairs', forb.length, 'of', cat.length * (cat.length - 1) / 2, 'ms', Date.now() - t0);
writeFileSync(`/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/pairs-${MAX}.json`, JSON.stringify({ shapes: cat.map(s => ({ id: s.id, name: s.name, size: s.size, imb: s.imb, mirror: s.mirrorId, rotSym: s.rotSym, cells: s.cells })), forb: forb.map(([a, b]) => [a, b]), wit: forb.map(([, , w]) => JSON.parse(w)) }));
