// Full verification of one set: enumerate all raw solutions, pairwise placement distance, symmetric unions, <=4 swaps.
// Usage (repo root): npx tsx docs/research/session2/round2/scripts/bounds/verifyset.mts "name name ..."
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece, solveAll, symViolation, distViolation, type P } from './lib.ts';
const names = (process.argv[2] ?? '6.0a 4.1a 9.121a 9.36a 3.0 9.38b 2.0 9.59b 9.136b 7.22 9.26b 8.17a 7.19b 5.1').split(' ');
const CAT = catalog(9); const ps: P[] = names.map((n) => mkPiece(CAT.find((s) => s.name === n)!.cells, n));
const sols: number[][][] = []; const t = Date.now();
const r = solveAll(ps, (s: number[][]) => { sols.push(s.map((c) => [...c])); }, 1e9);
console.log('raw', sols.length, 'solver ret', JSON.stringify(r), Date.now() - t, 'ms');
const key = (c: number[]) => [...c].sort((a, b) => a - b).join('.');
let minD = 99, minDshared = 99;
for (let i = 0; i < sols.length; i++) for (let j = i + 1; j < sols.length; j++) {
  let d = 0; for (let p = 0; p < ps.length; p++) if (key(sols[i][p]) !== key(sols[j][p])) d++;
  minD = Math.min(minD, d); if (d < ps.length) minDshared = Math.min(minDshared, d);
}
console.log('minD', minD, 'minD among pairs sharing a placement', minDshared);
let sym = 0, sw = 0; for (const s of sols) { if (symViolation(s)) sym++; if (distViolation(s, ps, 4)) sw++; }
console.log('sols with sym', sym, 'sols with <=4 swap', sw);
