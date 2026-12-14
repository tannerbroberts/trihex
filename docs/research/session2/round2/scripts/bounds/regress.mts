// Regression: reproduce the brief's re-check table with the round-2 checker.
import { readFileSync } from 'node:fs';
import { mkPiece, solveAll, distViolation, symViolation, cellsOf, placedOf, type P } from './lib.ts';
const R = new URL('../../../', import.meta.url).pathname;
const kdoc = readFileSync(R + 'lemmas-k-bound.md', 'utf8'), udoc = readFileSync(R + 'lemmas-u-bound.md', 'utf8');
const block = (doc: string, head: string) => { const i = doc.indexOf(head); const a = doc.indexOf('```', i) + 3; return doc.slice(a, doc.indexOf('```', a)); };
const sets: [string, P[]][] = [
  ['30 (k=15)', placedOf(block(kdoc, '### A.2')).map((c) => mkPiece(c))],
  ['126 (k=14)', placedOf(block(kdoc, '### A.3')).map((c) => mkPiece(c))],
  ['2457 rotor B', block(udoc, 'A second, different set').trim().split('\n').map((l) => mkPiece(cellsOf(l)))],
];
for (const [name, ps] of sets) {
  const t0 = Date.now(); const sols: number[][][] = [];
  solveAll(ps, (s) => { sols.push(s); });
  const sig = sols.map((s) => s.map((c) => c.join(',')));
  let minD = Infinity, d4 = 0;
  for (let a = 0; a < sig.length; a++) for (let b = a + 1; b < sig.length; b++) { let d = 0; for (let i = 0; i < ps.length; i++) if (sig[a][i] !== sig[b][i]) d++; if (d < ps.length) { minD = Math.min(minD, d); if (d <= 4) d4++; } }
  let symN = 0, distN = 0, ex = '';
  for (const s of sols) { const v = symViolation(s); if (v) { symN++; ex ||= v.info; } if (distViolation(s, ps)) distN++; }
  console.log(`${name}: raw ${sols.length}, minD ${minD}, pairs d<=4 ${d4}, sols with sym ${symN} (${ex}), sols with <=4 swap ${distN}, ${Date.now() - t0} ms`);
}
