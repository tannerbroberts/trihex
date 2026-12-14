import { makeBoard, cellKey, type Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { connected, rkey } from './lib.ts';
const H4 = makeBoard(4), H2 = makeBoard(2).cells;
const inH4 = new Set(H4.cells.map(cellKey));
export const centers = [[6, 0], [-6, 6], [0, -6]];
export const rotors = centers.map(([dx, dy]) => H2.map((c) => ({ x: c.x + dx, y: c.y + dy })));
const used = new Set<string>();
for (const r of rotors) for (const c of r) { if (!inH4.has(cellKey(c))) throw new Error('outside'); if (used.has(cellKey(c))) throw new Error('overlap'); used.add(cellKey(c)); }
export const comp: Cell[] = H4.cells.filter((c) => !used.has(cellKey(c)));
if (process.argv[1].endsWith('geo3.ts')) {
  console.log('complement', comp.length, 'connected', connected(comp));
  const rot = (c: Cell) => ({ x: -c.y, y: c.x + c.y });
  const r2 = (c: Cell) => rot(rot(c));
  const cs = new Set(comp.map(cellKey));
  console.log('120-invariant', comp.every((c) => cs.has(cellKey(r2(c)))), '60-invariant', comp.every((c) => cs.has(cellKey(rot(c)))));
  // print ascii-ish: list components
  console.log(JSON.stringify(comp));
}
