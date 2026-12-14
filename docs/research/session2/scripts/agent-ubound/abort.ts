// How much of Phase 3 does "abort at the first non-3-rigid solution" save? Random 2-rotor designs.
import { type Cell, makeBoard, cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { rkey, orients, ROT } from './lib.ts';
import { partFlips } from './partflips.ts';
import { rigid3 } from './valid.ts';
let seed = 99; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const B = makeBoard(4), N = 96, H2 = makeBoard(2).cells;
const keyCells = (k: string): Cell[] => k.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
const rot = partFlips(H2, 4, 5, 8).flips.filter((f) => f.disjoint && f.keys.every((k) => orients(keyCells(k)).length === 6));
const inR = new Set<number>(); for (const [dx, dy] of [[6, 0], [-6, 6]]) for (const c of H2) inR.add(B.index.get(cellKey({ x: c.x + dx, y: c.y + dy }))!);
const free = [...Array(N).keys()].filter((i) => !inR.has(i));
let totFull = 0, totAbort = 0, nInvalid = 0, firstHit = 0, n = 0, solsFull = 0, solsAbort = 0;
while (n < 40) {
  const m = 3 + Math.floor(rnd() * 3);
  const own = new Int16Array(N).fill(-1); const seeds: number[] = []; while (seeds.length < m) { const s = free[Math.floor(rnd() * free.length)]; if (!seeds.includes(s)) seeds.push(s); }
  seeds.forEach((s, i) => (own[s] = i)); let left = free.length - m, stall = 0;
  while (left > 0 && stall < 3000) { const r = Math.floor(rnd() * m); const fr: number[] = []; for (const c of free) if (own[c] === r) for (const nb of B.neighbors[c]) if (own[nb] < 0 && !inR.has(nb)) fr.push(nb); if (!fr.length) { stall++; continue; } own[fr[Math.floor(rnd() * fr.length)]] = r; left--; }
  if (left) continue;
  const fr: Cell[][] = Array.from({ length: m }, () => []); for (const c of free) fr[own[c]].push(B.cells[c]);
  const pick = [rot[Math.floor(rnd() * rot.length)], rot[Math.floor(rnd() * rot.length)]];
  const ps = [...pick.flatMap((f) => f.keys.map(keyCells)), ...fr];
  if (ps.some((p) => p.length < 2) || new Set(ps.map(rkey)).size !== ps.length) continue;
  n++;
  const pieces = ps.map((cells, id) => ({ id, cells }));
  let nodes = 0, sols = 0, abortNodes = -1, abortSols = 0, capped = false;
  for (const e of solve(B, pieces, { moves: ROT, symmetryBreak: true })) {
    if (e.t === 'place' && ++nodes > 3e5) { capped = true; break; }
    if (e.t === 'solution') { sols++; if (abortNodes < 0 && rigid3(B, ps, e.assign)) { abortNodes = nodes; abortSols = sols; } }
  }
  const invalid = abortNodes >= 0;
  if (invalid) { nInvalid++; if (abortSols === 1) firstHit++; }
  totFull += nodes; totAbort += invalid ? abortNodes : nodes; solsFull += sols; solsAbort += invalid ? abortSols : sols;
  void capped;
}
console.log(`sets ${n}, invalid ${nInvalid}, invalid caught at first solution ${firstHit}; nodes full ${totFull} vs with abort ${totAbort} (${(100 * totAbort / totFull).toFixed(1)}%); solutions checked ${solsAbort}/${solsFull}`);
