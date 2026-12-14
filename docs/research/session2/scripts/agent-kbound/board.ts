import { makeBoard } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { placements } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { catalog, ROT, type Shape } from './lib.ts';
import { DLX } from './dlx.ts';
export const B4 = makeBoard(4);
export const CAT = catalog(8);
export const byName = new Map(CAT.map((s) => [s.name, s]));
const plCache = new Map<number, number[][]>();
export const pl = (s: Shape) => { if (!plCache.has(s.id)) plCache.set(s.id, placements(B4, s.cells, ROT).map((p) => p.cells)); return plCache.get(s.id)!; };
/** mandatory: pieces that must be used; optional: may be used at most once. returns solutions as [pieceIdx, cells][] */
export function tile(mand: Shape[], opt: Shape[], onSol: (sol: [Shape, number[]][]) => boolean | void, nodeCap = Infinity) {
  const nc = B4.cells.length; const all = [...mand, ...opt];
  const rows: [Shape, number[]][] = []; let cap = 1000;
  all.forEach((s) => pl(s).forEach((c) => { rows.push([s, c]); cap += c.length + 1; }));
  const X = new DLX(nc + mand.length, opt.length, cap);
  rows.forEach(([s, c], r) => { const pi = all.indexOf(s); X.addRow(r, [...c, pi < mand.length ? nc + pi : nc + pi]); });
  return X.solve((rs) => onSol(rs.map((r) => rows[r])), nodeCap);
}
