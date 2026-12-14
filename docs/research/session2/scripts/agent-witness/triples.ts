import { oneSided, interlocked, trading } from './lib.ts';
import { readFileSync, writeFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const N = Number(process.argv[2] ?? 6);
const S = oneSided(N);
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const fp = (i: number, j: number) => forb.has(i < j ? `${i},${j}` : `${j},${i}`);
const t0 = Date.now(); let nodes = 0, cand = 0, tradeN = 0, interN = 0, both = 0; const out: any[] = [];
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { if (fp(i, j)) continue;
  for (let k = j + 1; k < S.length; k++) { if (fp(i, k) || fp(j, k)) continue;
    cand++;
    const tr = trading([S[i], S[j], S[k]]);
    const ps = [S[i], S[j], S[k]].sort((a, b) => b.size - a.size);
    const st = { nodes: 0 }; const w = interlocked(ps, st); nodes += st.nodes;
    if (tr) tradeN++; if (w) interN++; if (tr && w) both++;
    if (tr || w) out.push({ ids: [i, j, k], trade: tr, inter: !!w, w });
  } }
console.log(`N=${N} candidate triples (no forbidden pair) ${cand}; trading ${tradeN}; interlocked ${interN}; both ${both}; minimal forbidden ${out.length}; nodes ${nodes}; ms ${Date.now() - t0}`);
writeFileSync(`${D}/triples-${N}.json`, JSON.stringify(out));
