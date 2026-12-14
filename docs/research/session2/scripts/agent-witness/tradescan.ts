import { oneSided, trading } from './lib.ts';
import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const N = Number(process.argv[2] ?? 7); const S = oneSided(N);
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
let n = 0, free = 0; const ex: string[] = [];
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) for (let k = 0; k < S.length; k++) {
  if (k === i || k === j || S[k].size !== S[i].size + S[j].size) continue;
  if (!trading([S[i], S[j], S[k]])) continue; n++;
  const pf = [fp(i, j), fp(i, k), fp(j, k)];
  if (!pf.some(Boolean)) { free++; ex.push(`${S[i].name}+${S[j].name}=${S[k].name}`); }
  else if (!(fp(i,k)||fp(j,k))) ex.push(`only AB: ${S[i].name}+${S[j].name}=${S[k].name}`);
}
console.log('trading triples', n, 'with no forbidden pair', free, ex.slice(0, 20));
