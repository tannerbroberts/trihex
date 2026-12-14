import { oneSided, anchor, K, KX, KY, type OS, trading } from './lib.ts';
import { countTilings } from './naive.ts';
import { neighborCells } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const N = Number(process.argv[2] ?? 5);
const S = oneSided(N);
const border = (cells: number[]) => { const s = new Set(cells); const b = new Set<number>(); for (const k of cells) for (const nb of neighborCells({ x: KX(k), y: KY(k) })) { const q = K(nb.x, nb.y); if (!s.has(q)) b.add(q); } return b; };
function adjPlacements(base: number[], P: OS): number[][] { const s = new Set(base); const out: number[][] = []; const seen = new Set<string>();
  for (const t of border(base)) for (const or of P.orients) for (let j = 0; j < or.length; j++) { const c = anchor(or, j, KX(t), KY(t)); if (!c || c.some((q) => s.has(q))) continue; const g = [...c].sort().join(); if (seen.has(g)) continue; seen.add(g); out.push(c); } return out; }
function naiveTriple(ps: OS[]): boolean { // connected region of three pieces, first fixed
  const [A, B, C] = ps; const a = A.orients[0].map((c) => K(c.x, c.y));
  for (const [X, Y] of [[B, C], [C, B]]) for (const x of adjPlacements(a, X)) for (const y of adjPlacements([...a, ...x], Y)) if (countTilings([...a, ...x, ...y], ps) >= 2) return true;
  return false; }
// disconnected-trading check is separate (trading()).
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const tri = new Set<string>(JSON.parse(readFileSync(`${D}/triples-${N}.json`, 'utf8')).map((o: any) => o.ids.join(',')));
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
let agree = 0, bad: string[] = []; let tradeAll = 0, tradeNoPair = 0;
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) for (let k = j + 1; k < S.length; k++) {
  const ps = [S[i], S[j], S[k]];
  const nv = naiveTriple(ps) || trading(ps);
  const fast = fp(i, j) || fp(i, k) || fp(j, k) || tri.has(`${i},${j},${k}`);
  if (nv === fast) agree++; else bad.push(`${i},${j},${k} naive=${nv}`);
}
console.log('triples', agree + bad.length, 'agree', agree, 'disagree', bad);
