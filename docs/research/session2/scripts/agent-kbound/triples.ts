import { catalog, oshapes, countTilings, touchingPlacements, basePlacement, dx, dy } from './lib.ts';
import { writeFileSync, appendFileSync } from 'node:fs';
// usage: triples.ts <outfile> <name,name,...>   -> mines all triples among listed pieces (connected regions)
const cat = catalog(8); const os = cat.map(oshapes);
const byName = new Map(cat.map((s) => [s.name, s.id]));
const ids = process.argv[3].split(',').map((n) => byName.get(n)!);
const out = process.argv[2];
const stopOnFirst = process.env.FIRST === '1';
function tripleWitness(a: number, b: number, c: number): number[][][][] | null {
  const A = basePlacement(os[a]);
  const As = new Set(A);
  for (const [x, y] of [[b, c], [c, b]]) {
    for (const px of touchingPlacements(As, os[x])) {
      const U = new Set([...A, ...px]);
      for (const py of touchingPlacements(U, os[y])) {
        const R = new Set([...U, ...py]);
        const col: number[][][] = [];
        if (countTilings(R, [os[a], os[b], os[c]], 2, col) >= 2) return col.map((t) => t.map((ks) => ks.map((k) => [dx(k), dy(k)])));
      }
    }
  }
  return null;
}
const res: any = { forb: [], wit: [], checked: 0 };
const t0 = Date.now();
outer: for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) for (let k = j + 1; k < ids.length; k++) {
  const w = tripleWitness(ids[i], ids[j], ids[k]); res.checked++;
  if (w) { res.forb.push([ids[i], ids[j], ids[k]]); res.wit.push(w); console.log('FORBIDDEN', cat[ids[i]].name, cat[ids[j]].name, cat[ids[k]].name, `${((Date.now() - t0) / 1000).toFixed(1)}s`); if (stopOnFirst) break outer; }
}
console.log('checked', res.checked, 'forbidden', res.forb.length, 'secs', (Date.now() - t0) / 1000);
writeFileSync(out, JSON.stringify(res));
