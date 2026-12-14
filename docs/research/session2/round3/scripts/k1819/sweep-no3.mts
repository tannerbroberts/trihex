// Complete sweep of the k = 19 profile without the triamond: 2.0 + all 4 tetriamonds + all 6 pentiamonds + 8 of the 19 hexiamonds.
// C(19,8) = 75,582 sets. Each is run through round-2 checkSet (DLX solve with early abort at the first violating solution).
// Usage: npx tsx sweep-no3.mts SHARD NSHARDS CAP
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { mkPiece } from '../../../round2/scripts/bounds/lib.ts';
import { checkSet } from '../../../round2/scripts/bounds/setcheck.mts';
const SHARD = +(process.argv[2] ?? 0), NSH = +(process.argv[3] ?? 1), CAP = +(process.argv[4] ?? 5e6);
const CAT = catalog(9);
const small = CAT.filter((s) => s.size === 2 || s.size === 4 || s.size === 5);
const hex = CAT.filter((s) => s.size === 6);
if (small.length !== 11 || hex.length !== 19) throw new Error('catalog sizes');
const tally: Record<string, number> = {}; const bads: Record<string, number> = {};
let idx = 0; const t0 = Date.now();
const pick: number[] = [];
const rec = (start: number) => {
  if (pick.length === 8) {
    if (idx++ % NSH !== SHARD) return;
    const set = [...small, ...pick.map((i) => hex[i])];
    const r = checkSet(set.map((s) => mkPiece(s.cells, s.name)), CAP);
    tally[r.verdict] = (tally[r.verdict] ?? 0) + 1;
    if (r.verdict === 'INVALID') { const m = /\[(.*)\]/.exec(String(r.bad)); const k = (String(r.bad).split(' ')[0]) + ' ' + (m ? m[1] : ''); bads[k] = (bads[k] ?? 0) + 1; }
    else console.log(`${r.verdict} raw ${r.raw} nodes ${r.nodes} | ${set.map((s) => s.name).join(' ')}`);
    return;
  }
  for (let i = start; i < 19; i++) { pick.push(i); rec(i + 1); pick.pop(); }
};
rec(0);
console.log(`shard ${SHARD}/${NSH}: ${JSON.stringify(tally)} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log('witness kinds', JSON.stringify(bads));
