import { oneSided } from './lib.ts';
import { interlocked2 } from './fast.ts';
import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const S = oneSided(6);
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-6.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const v1 = new Set<string>(JSON.parse(readFileSync(`${D}/triples-6.json`, 'utf8')).map((o: any) => o.ids.join(',')));
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
let c = 0, f = 0, mis = 0; const t0 = Date.now();
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (!fp(i, j)) for (let k = j + 1; k < S.length; k++) if (!fp(i, k) && !fp(j, k)) {
  c++; const w = !!interlocked2([S[i], S[j], S[k]].sort((a, b) => b.size - a.size)); if (w) f++; if (w !== v1.has(`${i},${j},${k}`)) mis++; }
console.log(`v2 on size<=6: ${c} candidates, ${f} forbidden, mismatches vs v1 ${mis}, ${Date.now() - t0} ms`);
