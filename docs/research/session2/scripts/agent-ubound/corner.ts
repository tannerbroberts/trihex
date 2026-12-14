// Max number of placements, per orientation, of a piece covering a corner cell of H_4 (rotation-only).
import { makeBoard, vertices } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { placements } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { oneSided, ROT, orients } from './lib.ts';
const B = makeBoard(4);
const corners = B.cells.map((c, i) => [c, i] as const).filter(([c]) => vertices(c).some(([a, b]) => (Math.abs(a) === 4 || Math.abs(b) === 4 || Math.abs(a + b) === 4) && [Math.abs(a), Math.abs(b), Math.abs(a + b)].filter((v) => v === 4).length === 2));
console.log('corner cells', corners.length);
const maxS = Number(process.argv[2] ?? 8);
const S = oneSided(2, maxS);
let worst = 0, worstPerOri = 0;
const bySize: Record<number, number> = {};
for (const p of S) {
  const pl = placements(B, p, ROT); const no = orients(p).length;
  for (const [, ci] of corners) {
    const per: Record<number, number> = {};
    for (const q of pl) if (q.cells.includes(ci)) per[q.orient] = (per[q.orient] ?? 0) + 1;
    const tot = Object.values(per).reduce((s, v) => s + v, 0); const mx = Math.max(0, ...Object.values(per));
    worst = Math.max(worst, tot); worstPerOri = Math.max(worstPerOri, mx);
    bySize[p.length] = Math.max(bySize[p.length] ?? 0, tot);
    void no;
  }
}
console.log('shapes', S.length, 'max placements covering a corner cell', worst, 'max per orientation', worstPerOri, 'by size', bySize);
