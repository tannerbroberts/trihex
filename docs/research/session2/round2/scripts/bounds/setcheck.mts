// Set-level validity under round-2 rules with early abort: enumerate raw solutions, stop at the first solution with a
// violation (<=4-piece re-tiling or symmetric union). Usage: npx tsx setcheck.mts NODECAP name name ...
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece, solveAll, distViolation, symViolation, type P } from './lib.ts';
export function checkSet(ps: P[], nodeCap: number, solCap = Infinity) {
  let raw = 0, bad: string | null = null; let badAt = -1;
  const r = solveAll(ps, (s) => {
    raw++;
    const v = distViolation(s, ps, 4) ?? symViolation(s);
    if (v) { bad = `${v.info} [${v.pieces.map((i) => ps[i].name).join(' ')}]`; badAt = raw; return true; }
    return raw >= solCap;
  }, nodeCap);
  const verdict = bad ? 'INVALID' : r.stopped ? 'UNKNOWN' : raw === 0 ? 'UNSOLVABLE' : 'VALID';
  return { verdict, raw, bad, badAt, nodes: r.nodes };
}
if (process.argv[1]?.endsWith('setcheck.mts')) {
  const cap = +process.argv[2]; const names = process.argv.slice(3);
  const CAT = catalog(9); const ps = names.map((n) => { const s = CAT.find((c) => c.name === n)!; return mkPiece(s.cells, n); });
  console.log(checkSet(ps, cap));
}
