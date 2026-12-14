import { oneSided, K, KX, KY } from './lib.ts';
import { readFileSync } from 'fs';
const D = '/private/tmp/claude-502/s/470044367580/scratchpad/agent-witness';
const N = 7; const S = oneSided(N);
const forb = new Set<string>(JSON.parse(readFileSync(`${D}/pairs-${N}.json`, 'utf8')).forb.map((p: number[]) => p.join(',')));
const fp = (i: number, j: number) => forb.has(`${Math.min(i, j)},${Math.max(i, j)}`);
export function art(cells: { x: number; y: number }[]): string { // rows by lattice row j; up cells '/\' style rough
  const rows = new Map<number, string[]>();
  const js = cells.map((c) => Math.floor((c.y - (((c.x % 3) + 3) % 3)) / 3));
  const minJ = Math.min(...js), maxJ = Math.max(...js);
  const out: string[] = [];
  for (let j = maxJ; j >= minJ; j--) {
    let line = '';
    const xs = cells.filter((_, i) => js[i] === j);
    // position along row: up cell i -> col 2i + j, down cell i -> col 2i+1 + j
    const cols = new Map<number, string>();
    for (const c of xs) { const up = ((c.x % 3) + 3) % 3 === 1; const i = up ? (c.x - 1) / 3 : (c.x - 2) / 3; cols.set(2 * i + (up ? 0 : 1) + j, up ? 'A' : 'V'); }
    const all = cells.map((c, k) => { const up = ((c.x % 3) + 3) % 3 === 1; const i = up ? (c.x - 1) / 3 : (c.x - 2) / 3; return 2 * i + (up ? 0 : 1) + js[k]; });
    const mn = Math.min(...all), mx = Math.max(...all);
    for (let q = mn; q <= mx; q++) line += cols.get(q) ?? '.';
    out.push(line);
  }
  return out.join('\n');
}
const byName = (s: string) => S.find((p) => p.name === s)!;
for (const small of [0, 1]) {
  const P = S[small];
  const comp = S.filter((q) => q.id !== small && !fp(small, q.id));
  console.log(`\n== ${P.name} (size ${P.size}) compatible with ${comp.length}/${S.length - 1}:`, comp.map((q) => `${q.name}${q.mirror === q.id ? '' : "'"}`).join(' '));
  const bySize: Record<number, [number, number]> = {};
  for (const q of S) if (q.id !== small) { const e = bySize[q.size] ?? [0, 0]; e[1]++; if (!fp(small, q.id)) e[0]++; bySize[q.size] = e; }
  console.log('compatible/total by size', JSON.stringify(bySize));
  if (process.argv[2] === 'art') for (const q of comp) console.log(q.name, `imb ${q.imb} sym ${q.sym}\n` + art(q.cells));
}
// mirror pairs
let chiral = 0, mforb = 0; const mcomp: string[] = [];
for (const p of S) if (p.mirror > p.id) { chiral++; if (fp(p.id, p.mirror)) mforb++; else mcomp.push(p.name); }
console.log(`\nmirror pairs: ${chiral} chiral pairs, forbidden ${mforb}, compatible: ${mcomp.join(' ')}`);
// pair density by size
const dens: Record<string, [number, number]> = {};
for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const k = `${S[i].size}-${S[j].size}`; const e = dens[k] ?? [0, 0]; e[1]++; if (fp(i, j)) e[0]++; dens[k] = e; }
console.log('forbidden/total pairs by sizes', JSON.stringify(dens));
