import { oneSided, trading } from './lib.ts';
import { interlocked2 } from './fast.ts';
import { readFileSync, writeFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const N = Number(process.argv[2]), SH = Number(process.argv[3]), NS = Number(process.argv[4]);
const S = oneSided(N);
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
let c = 0, cand = 0, nodes = 0; const out: any[] = []; const t0 = Date.now();
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (!fp(i, j)) for (let k = j + 1; k < S.length; k++) if (!fp(i, k) && !fp(j, k)) {
  if (c++ % NS !== SH) continue; cand++;
  const ps = [S[i], S[j], S[k]].sort((a, b) => b.size - a.size); const st = { nodes: 0 };
  const w = interlocked2(ps, st); nodes += st.nodes; const tr = trading(ps);
  if (w || tr) out.push({ ids: [i, j, k], trade: tr, w: w || null });
}
writeFileSync(`${D}/tri${N}-shard${SH}.json`, JSON.stringify({ cand, nodes, ms: Date.now() - t0, out }));
console.log(`shard ${SH}: cand ${cand} forbidden ${out.length} nodes ${nodes} ms ${Date.now() - t0}`);
