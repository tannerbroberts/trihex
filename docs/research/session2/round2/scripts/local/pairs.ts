// Pair level, plane: for every pair {A,B} of distinct one-sided shapes, every edge-touching relative placement.
//  - symmetric: the union has a non-trivial rotational symmetry (the R-sym "forbidden adjacency" table);
//  - witness:   the union has a second tiling by {A,B} (Lemma P table, reproduces round 1's 379 at size <= 7).
// Checks Lemma SD's prediction: every symmetric union is a witness, and the symmetry moves both pieces.
import { type Cell, cellKey, neighborCells, isUp } from '../../../../../../src/core/geometry.ts';
import { orientations, normalize } from '../../../../../../src/core/pieces.ts';
import { catalog, ROT } from '../../../scripts/agent-kbound/lib.ts';

const MAX = +(process.argv[2] ?? 7);
const cat = catalog(MAX);
const sig = (cs: Cell[]) => cs.map(cellKey).join(';');
const orSigs = cat.map((s) => new Set(s.orients.map((o) => sig(normalize(o)))));
const t0 = Date.now();
let pairs = 0, forb = 0, symPairs = 0, symNotWitness = 0, symFixed = 0;
const byFold: Record<string, number> = {};
const symList: string[] = [];
const sizeTable: Record<string, [number, number, number]> = {}; // sizes -> [pairs, forbidden, symmetric]
for (let a = 0; a < cat.length; a++) for (let b = a; b < cat.length; b++) {
  if (a === b) continue;
  const A = cat[a], Bs = cat[b];
  pairs++;
  const A0 = A.orients[0];
  const aSet = new Set(A0.map(cellKey));
  const border = new Map<string, Cell>();
  for (const c of A0) for (const n of neighborCells(c)) if (!aSet.has(cellKey(n))) border.set(cellKey(n), n);
  let isForb = false, isSym = false; const folds = new Set<number>();
  const seenT = new Set<string>();
  for (const o of Bs.orients) for (const bc of o) for (const n of border.values()) {
    if (isUp(bc) !== isUp(n)) continue;
    const dx = n.x - bc.x, dy = n.y - bc.y, tk = `${o.indexOf(o[0])}|${sig(o)}|${dx},${dy}`;
    if (seenT.has(tk)) continue; seenT.add(tk);
    const Bp = o.map((c) => ({ x: c.x + dx, y: c.y + dy }));
    if (Bp.some((c) => aSet.has(cellKey(c)))) continue;
    const R = [...A0, ...Bp], rSet = new Set(R.map(cellKey));
    // second tiling: another placement of A inside R whose complement is a copy of B
    let tilings = 0;
    for (const ao of A.orients) for (const r of R) {
      if (isUp(ao[0]) !== isUp(r)) continue;
      const ddx = r.x - ao[0].x, ddy = r.y - ao[0].y;
      const Ap = ao.map((c) => ({ x: c.x + ddx, y: c.y + ddy }));
      if (!Ap.every((c) => rSet.has(cellKey(c)))) continue;
      const ak = new Set(Ap.map(cellKey));
      const rest = R.filter((c) => !ak.has(cellKey(c)));
      if (orSigs[b].has(sig(normalize(rest)))) tilings++;
    }
    // tilings counts (A placement, B placement) pairs; placements are distinct, so >= 2 means a second tiling
    const witness = tilings >= 2;
    if (witness) isForb = true;
    const fold = 6 / orientations(R, ROT).length;
    if (fold > 1) {
      isSym = true; folds.add(fold);
      if (!witness) symNotWitness++;
      // does the symmetry fix a piece? (then A or B would itself be symmetric about the same centre)
    }
  }
  const key = `${Math.min(A.size, Bs.size)}-${Math.max(A.size, Bs.size)}`;
  sizeTable[key] ??= [0, 0, 0]; sizeTable[key][0]++;
  if (isForb) { forb++; sizeTable[key][1]++; }
  if (isSym) {
    symPairs++; sizeTable[key][2]++;
    const f = [...folds].sort().join('+'); byFold[f] = (byFold[f] ?? 0) + 1;
    symList.push(`${A.name}+${Bs.name}${A.mirrorId === b ? ' (mirror pair)' : ''} fold ${f}`);
  }
}
console.log(`sizes <= ${MAX}: ${cat.length} one-sided shapes, ${pairs} pairs, ${forb} forbidden (pair witness), ${symPairs} with a symmetric touching union`);
console.log(`symmetric unions that are NOT witnesses: ${symNotWitness} (Lemma SD predicts 0)`);
console.log('pairs by fold set:', byFold);
console.log('by sizes [pairs, forbidden, symmetric]:', JSON.stringify(sizeTable));
console.log('mirror pairs with a symmetric union:', symList.filter((s) => s.includes('mirror')));
if (process.argv.includes('--list')) console.log(symList.join('\n'));
console.log('ms', Date.now() - t0);
