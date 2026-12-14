// Independent check: full raw enumeration (no symmetry breaking), u by orbit canonicalisation,
// validity by pairwise placement distance (>=4 or disjoint) over ALL raw solutions.
import { readFileSync } from 'node:fs';
import { type Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { countExact, makeBoard } from './count.ts';
const f = process.argv[2];
const row = JSON.parse(readFileSync(f, 'utf8'));
const ps: Cell[][] = row.pieces.map((k: string) => k.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; }));
const B = makeBoard(4);
const t0 = Date.now();
const c = countExact(B, ps);
console.log('k', ps.length, 'area', ps.reduce((s, p) => s + p.length, 0), 'raw', c.raw, 'u', c.u, 'mirrorClosed', c.mirrorClosed, 'fixedByRotation', c.fixedByRotation, 'ms', Date.now() - t0);
const sig = c.sols.map((s) => { const g: number[][] = ps.map(() => []); for (let i = 0; i < s.length; i++) g[s[i]].push(i); return g.map((x) => x.join(',')); });
let minD = Infinity, bad = 0; const hist: Record<number, number> = {};
for (let a = 0; a < sig.length; a++) for (let b = a + 1; b < sig.length; b++) {
  let d = 0; for (let i = 0; i < ps.length; i++) if (sig[a][i] !== sig[b][i]) d++;
  hist[d] = (hist[d] ?? 0) + 1;
  if (d < ps.length) minD = Math.min(minD, d);
  if (d < 4 && d < ps.length) bad++;
}
console.log('pairwise distance histogram', hist, 'min distance (sharing pieces)', minD, 'violations', bad, 'VALID', bad === 0, 'score', bad ? 0 : ps.length * c.u);
