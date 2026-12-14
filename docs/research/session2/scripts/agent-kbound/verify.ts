// independent witness checker: uses only repo shapeKey/isUp/neighborCells
import { readFileSync } from 'node:fs';
import { shapeKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
const ROT = { rotate: true, flip: false };
const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const tris = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : null; // {forb:[[a,b,c]], wit}
const keyOf = (cells: number[][]) => shapeKey(cells.map(([x, y]) => ({ x, y })), ROT);
const shapeKeys = d.shapes.map((s: any) => shapeKey(s.cells, ROT));
let ok = 0, bad = 0;
const check = (ids: number[], w: number[][][][]) => {
  const [t1, t2] = w;
  const cov = (t: number[][][]) => { const all = t.flat().map(([x, y]) => cellKey({ x, y })); return { set: new Set(all), n: all.length }; };
  const c1 = cov(t1), c2 = cov(t2);
  const sameRegion = c1.set.size === c1.n && c2.set.size === c2.n && c1.n === c2.n && [...c1.set].every((k) => c2.set.has(k));
  const shapesOk = [t1, t2].every((t) => t.every((cells, i) => keyOf(cells) === shapeKeys[ids[i]]));
  const differ = t1.some((cells, i) => { const a = cells.map(([x, y]) => cellKey({ x, y })).sort().join(';'); const b = t2[i].map(([x, y]) => cellKey({ x, y })).sort().join(';'); return a !== b; });
  if (sameRegion && shapesOk && differ && t1.length === ids.length) ok++; else { bad++; console.log('BAD', ids, sameRegion, shapesOk, differ); }
};
d.forb.forEach((ab: number[], i: number) => check(ab, d.wit[i]));
if (tris) tris.forb.forEach((abc: number[], i: number) => check(abc, tris.wit[i]));
console.log('verified', ok, 'bad', bad);
