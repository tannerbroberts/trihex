// Hill-climb on partitions of H_4: move one boundary cell between adjacent pieces; keep if the exactly-verified
// score (0 if invalid or capped) does not drop. Search is a crutch for constructions only.
import { readFileSync, appendFileSync } from 'node:fs';
import { type Cell, makeBoard } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { rkey, connected } from './lib.ts';
import { analyse } from './valid.ts';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const row = JSON.parse(readFileSync(args.from, 'utf8'));
const iters = Number(args.iters ?? 100), cap = Number(args.cap ?? 4e5), splitP = Number(args.split ?? 0.1);
let seed = Number(args.seed ?? 1); const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const B = makeBoard(4), N = B.cells.length;
const toCells = (k: string): Cell[] => k.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
let ps: Cell[][] = row.pieces.map(toCells);
let res = analyse(ps, { nodeCap: cap });
let own = Int16Array.from(res.sols[0]);
let best = res.score;
console.log('start', best, 'k', ps.length, 'u', res.u);
const piecesOf = (o: Int16Array, k: number) => { const g: Cell[][] = Array.from({ length: k }, () => []); for (let i = 0; i < N; i++) g[o[i]].push(B.cells[i]); return g; };
const out = `${args.out ?? args.from + '.hill.jsonl'}`;
for (let it = 0; it < iters; it++) {
  const k = ps.length;
  const o2 = Int16Array.from(own); let k2 = k;
  if (rnd() < splitP) { // split a piece into two along a random BFS cut
    const p = Math.floor(rnd() * k); const cells = [...Array(N).keys()].filter((i) => o2[i] === p); if (cells.length < 6) continue;
    const start = cells[Math.floor(rnd() * cells.length)]; const take = new Set([start]); const target = 2 + Math.floor(rnd() * (cells.length - 4));
    while (take.size < target) { const fr = [...take].flatMap((c) => B.neighbors[c]).filter((n) => o2[n] === p && !take.has(n)); if (!fr.length) break; take.add(fr[Math.floor(rnd() * fr.length)]); }
    for (const c of take) o2[c] = k; k2 = k + 1;
  } else { // move a boundary cell
    const c = Math.floor(rnd() * N); const nbs = B.neighbors[c].filter((n) => o2[n] !== o2[c]); if (!nbs.length) continue;
    o2[c] = o2[nbs[Math.floor(rnd() * nbs.length)]];
  }
  const g = piecesOf(o2, k2);
  if (g.some((p) => p.length < 2 || !connected(p))) continue;
  if (new Set(g.map(rkey)).size !== k2) continue;
  const r = analyse(g, { nodeCap: cap });
  if (r.score >= best) {
    if (r.score > best) { console.log(`it${it} score ${r.score} k ${r.k} u ${r.u} reps ${r.reps}`); appendFileSync(out, JSON.stringify({ k: r.k, u: r.u, score: r.score, pieces: g.map(rkey) }) + '\n'); }
    best = r.score; ps = g; own = o2;
  }
}
console.log('end', best);
