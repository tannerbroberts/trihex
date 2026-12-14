import { CAT, tile } from './board.ts';
import { findSwap } from './rigid.ts';
const prof = process.argv[2] ?? 'all12';
// profiles: mandatory smalls; optional pool
const smalls = CAT.filter((s) => s.size <= 5);
let mand = smalls, opt = CAT.filter((s) => s.size === 6 || s.size === 7);
if (prof === 'noT3') { mand = smalls.filter((s) => s.name !== '3.0'); opt = CAT.filter((s) => s.size === 6); }
let n = 0, rigid = 0; const swapHist: Record<string, number> = {}; const t0 = Date.now();
const r = tile(mand, opt, (sol) => {
  n++;
  const sw = findSwap(sol);
  if (!sw) { rigid++; console.log('RIGID', JSON.stringify(sol.map(([s, c]) => [s.name, c]))); return true; }
  const key = sw.map((i) => sol[i][0].name).join('+'); swapHist[key] = (swapHist[key] ?? 0) + 1;
  return n >= Number(process.env.LIM ?? 20000);
}, 5e8);
console.log(prof, 'solutions examined', n, 'rigid', rigid, (Date.now() - t0) / 1000, 's', r);
console.log(Object.entries(swapHist).sort((a, b) => b[1] - a[1]).slice(0, 15));
