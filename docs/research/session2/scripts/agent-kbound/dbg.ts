import { catalog, oshapes, touchingPlacements, basePlacement, dx, dy } from './lib.ts';
const cat = catalog(8); const os = cat.map(oshapes); const id = (n: string) => cat.find((s) => s.name === n)!.id;
const a = id('6.2'), b = id('5.3');
const A = basePlacement(os[a]);
console.log('A', A.map(k => [dx(k), dy(k)]), 'orients b', os[b].length, os[b].map(o => o.up));
const P = touchingPlacements(new Set(A), os[b]);
console.log('placements of b touching a:', P.length);
const L = id('2.0'); console.log('lozenge around lozenge', touchingPlacements(new Set(basePlacement(os[L])), os[L]).length);
import { enc, nbrs } from './lib.ts';
function brute(Acells: number[], osb: any[]) {
  const As = new Set(Acells); const seen = new Set<string>();
  for (const o of osb) for (let tx = -30; tx <= 30; tx++) for (let ty = -30; ty <= 30; ty++) {
    const m = ((tx % 3) + 3) % 3, n = ((ty % 3) + 3) % 3; if (m !== n || m !== (o.up ? 1 : 2)) continue;
    const ks = o.offs.map(([x, y]: number[]) => enc(tx + x, ty + y));
    if (ks.some((k: number) => As.has(k))) continue;
    if (!ks.some((k: number) => nbrs(k).some((q) => As.has(q)))) continue;
    seen.add([...ks].sort().join(','));
  }
  return seen.size;
}
console.log('brute', brute(A, os[b]));
