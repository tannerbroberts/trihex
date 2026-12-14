import { CAT, tile, B4 } from './board.ts';
import { findSwap } from './rigid.ts';
import { appendFileSync } from 'node:fs';
// usage: famcheck.ts family chunk nchunks cap
const fam = process.argv[2], chunk = Number(process.argv[3]), nch = Number(process.argv[4]), CAP = Number(process.argv[5] ?? 5e6);
const hex = CAT.filter((s) => s.size === 6);
let sets: typeof CAT[] = [];
if (fam === 'hex16') for (let a = 0; a < 19; a++) for (let b = a + 1; b < 19; b++) for (let c = b + 1; c < 19; c++) sets.push(hex.filter((_, i) => i !== a && i !== b && i !== c));
sets = sets.filter((_, i) => i % nch === chunk);
const LOG = `/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/fam-${fam}.jsonl`;
const tally: Record<string, number> = {};
for (const set of sets) {
  let n = 0, bad: string | null = null;
  const r = tile(set, [], (s) => { n++; const sw = findSwap(s); if (sw) { bad = sw.map((i) => s[i][0].name).join('+'); return true; } return false; }, CAP);
  const status = bad ? 'INVALID' : r.stopped ? 'UNKNOWN' : n === 0 ? 'UNSOLVABLE' : 'VALID';
  tally[status] = (tally[status] ?? 0) + 1;
  appendFileSync(LOG, JSON.stringify({ status, names: set.map((s) => s.name), raw: n, nodes: r.nodes, swap: bad }) + '\n');
}
console.log(fam, chunk, tally);
