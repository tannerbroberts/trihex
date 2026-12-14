// Independent brute-force check of pair and triple witnesses on small pieces.
import { oneSided, findWitness, orients, K, kc, unk, dissects } from './lib.ts';
import { isUp, type Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
const S = oneSided(2, 6);
// all placements of piece p that are inside region set R
function placementsIn(p: Cell[], R: Set<number>): number[][] {
  const out: number[][] = []; const seen = new Set<string>();
  for (const o of orients(p)) for (const r of R) { const t = unk(r); if (isUp(t) !== o.up[0]) continue;
    const dx = t.x - o.cells[0].x, dy = t.y - o.cells[0].y;
    const cells = o.cells.map((c) => K(c.x + dx, c.y + dy)); if (!cells.every((c) => R.has(c))) continue;
    const s = [...cells].sort((a,b)=>a-b).join(','); if (!seen.has(s)) { seen.add(s); out.push(cells); } }
  return out;
}
function countTilings(ps: Cell[][], R: Set<number>): number {
  const pls = ps.map((p) => placementsIn(p, R));
  let cnt = 0; const used = new Set<number>();
  const rec = (i: number) => { if (i === ps.length) { if (used.size === R.size) cnt++; return; }
    for (const pl of pls[i]) { if (pl.some((c) => used.has(c))) continue; pl.forEach((c) => used.add(c)); rec(i + 1); pl.forEach((c) => used.delete(c)); } };
  rec(0); return cnt;
}
// neighbours-anywhere placements of q relative to a fixed region: those that touch region cells by edge and do not overlap
function adjPlacements(q: Cell[], R: Set<number>): number[][] {
  const border = new Set<number>();
  for (const r of R) { const c = unk(r); const nb = isUp(c) ? [[1,1],[-2,1],[1,-2]] : [[-1,-1],[2,-1],[-1,2]];
    for (const [a,b] of nb) { const k = K(c.x+a, c.y+b); if (!R.has(k)) border.add(k); } }
  const out: number[][] = []; const seen = new Set<string>();
  for (const o of orients(q)) for (const bk of border) { const t = unk(bk); for (let i = 0; i < o.cells.length; i++) { if (isUp(t) !== o.up[i]) continue;
    const dx = t.x - o.cells[i].x, dy = t.y - o.cells[i].y; const cells = o.cells.map((c) => K(c.x+dx, c.y+dy));
    if (cells.some((c) => R.has(c))) continue; const s = [...cells].sort((a,b)=>a-b).join(','); if (!seen.has(s)) { seen.add(s); out.push(cells); } } }
  return out;
}
function bruteTriple(ps: Cell[][]): boolean {
  // grow connected region A, then B adjacent, then C adjacent to A∪B (any order of attachment covered by trying all piece orders)
  const perms = ps.length === 2 ? [[0,1],[1,0]] : [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  for (const pr of perms) { const A = new Set(orients(ps[pr[0]])[0].cells.map(kc));
    for (const b of adjPlacements(ps[pr[1]], A)) { const AB = new Set([...A, ...b]);
      if (ps.length === 2) { if (countTilings(ps, AB) >= 2) return true; continue; }
      for (const c of adjPlacements(ps[pr[2]], AB)) { const R = new Set([...AB, ...c]); if (countTilings(ps, R) >= 2) return true; } } }
  return false;
}
let mism = 0, n = 0, forb = 0;
const t0 = Date.now();
for (let i = 0; i < S.length; i++) for (let j = i+1; j < S.length; j++) { n++; const a = !!findWitness([S[i], S[j]]); const b = bruteTriple([S[i], S[j]]); if (a) forb++; if (a !== b) { mism++; console.log('pair mismatch', i, j, a, b); } }
console.log('pairs', n, 'forb', forb, 'mismatch', mism, Date.now()-t0);
// sample triples of sizes <=5 (12 shapes)
const T = S.filter((s) => s.length <= 5); let tn = 0, tf = 0, tm = 0;
for (let i = 0; i < T.length; i++) for (let j = i+1; j < T.length; j++) for (let l = j+1; l < T.length; l++) {
  tn++; const ps = [T[i], T[j], T[l]];
  const a = !!findWitness(ps) || dissects(ps[0],ps[1],ps[2]) || dissects(ps[1],ps[2],ps[0]) || dissects(ps[2],ps[0],ps[1]) || !!findWitness([ps[0],ps[1]]) || !!findWitness([ps[0],ps[2]]) || !!findWitness([ps[1],ps[2]]);
  const b = bruteTriple(ps) || bruteTriple([ps[0],ps[1]]) || bruteTriple([ps[0],ps[2]]) || bruteTriple([ps[1],ps[2]]);
  if (a) tf++; if (a !== b) { tm++; console.log('triple mismatch', i, j, l, a, b); } }
console.log('triples<=5', tn, 'bad', tf, 'mismatch', tm, Date.now()-t0);
