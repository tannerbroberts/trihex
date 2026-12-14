import { oneSided, interlocked } from './lib.ts';
const N = Number(process.argv[2] ?? 6);
const S = oneSided(N);
console.log('one-sided count', S.length, 'by size', [2,3,4,5,6,7,8].map(s=>S.filter(p=>p.size===s).length));
const t0 = Date.now(); let nodes = 0; const forb: [number, number][] = [];
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
  const st = { nodes: 0 };
  // fix the larger piece first
  const pair = S[i].size >= S[j].size ? [S[i], S[j]] : [S[j], S[i]];
  const w = interlocked(pair, st);
  nodes += st.nodes;
  if (w) forb.push([i, j]);
}
console.log('pairs', S.length*(S.length-1)/2, 'forbidden', forb.length, 'nodes', nodes, 'ms', Date.now() - t0);
import { writeFileSync } from 'fs';
writeFileSync(`/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness/pairs-${N}.json`, JSON.stringify({ S: S.map(p=>({id:p.id,size:p.size,mirror:p.mirror,imb:p.imb,sym:p.sym,cells:p.cells})), forb }));
