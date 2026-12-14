// Rotor design: r off-centre H_2 rotors (each tiled by 4 distinct asymmetric pieces whose tilings of H_2 are
// pairwise placement-disjoint) + complement split at random into m frame pieces. Verify exactly.
import { writeFileSync, appendFileSync } from 'node:fs';
import { type Cell, makeBoard, cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { rkey, orients } from './lib.ts';
import { partFlips } from './partflips.ts';
import { analyse } from './valid.ts';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const nR = Number(args.r ?? 1), m = Number(args.m ?? 3), tries = Number(args.tries ?? 10), nodeCap = Number(args.cap ?? 3e6);
let seed = Number(args.seed ?? 1); const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const lo = Number(args.lo ?? 4), hi = Number(args.hi ?? 8);
const CENTERS = [[6, 0], [-6, 6], [0, -6]].slice(0, nR);
const B = makeBoard(4); const N = B.cells.length;
const H2 = makeBoard(2).cells;
const keyCells = (k: string): Cell[] => k.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
const rot = partFlips(H2, 4, lo, hi).flips.filter((f) => f.disjoint && f.keys.every((k) => orients(keyCells(k)).length === 6));
const inRotor = new Set<number>();
for (const [dx, dy] of CENTERS) for (const c of H2) inRotor.add(B.index.get(cellKey({ x: c.x + dx, y: c.y + dy }))!);
const free = [...Array(N).keys()].filter((i) => !inRotor.has(i));
function frame(): Cell[][] | null {
  const own = new Int16Array(N).fill(-1);
  const seeds: number[] = []; while (seeds.length < m) { const s = free[Math.floor(rnd() * free.length)]; if (!seeds.includes(s)) seeds.push(s); }
  seeds.forEach((s, i) => (own[s] = i));
  let left = free.length - m, stall = 0;
  while (left > 0 && stall < 5000) {
    const r = Math.floor(rnd() * m); const fr: number[] = [];
    for (const c of free) if (own[c] === r) for (const nb of B.neighbors[c]) if (own[nb] < 0 && !inRotor.has(nb)) fr.push(nb);
    if (!fr.length) { stall++; continue; }
    own[fr[Math.floor(rnd() * fr.length)]] = r; left--;
  }
  if (left > 0) return null;
  const ps: Cell[][] = Array.from({ length: m }, () => []);
  for (const c of free) ps[own[c]].push(B.cells[c]);
  return ps.some((p) => p.length < 2) ? null : ps;
}
const out = `/private/tmp/claude-502/s/470044367580/scratchpad/agent-ubound/designR.jsonl`;
for (let t = 0; t < tries; t++) {
  const pick: typeof rot = []; const keys = new Set<string>();
  while (pick.length < nR) { const f = rot[Math.floor(rnd() * rot.length)]; if (f.keys.some((k) => keys.has(k))) continue; pick.push(f); f.keys.forEach((k) => keys.add(k)); }
  const fr = frame(); if (!fr) { t--; continue; }
  const fk = fr.map(rkey); if (fk.some((k) => keys.has(k)) || new Set(fk).size !== fk.length) { t--; continue; }
  const ps = [...pick.flatMap((f) => f.keys.map(keyCells)), ...fr];
  const r = analyse(ps, { nodeCap });
  console.log(`r=${nR} m=${m} t${t} k=${r.k} reps=${r.reps} u=${r.u} valid=${r.valid} capped=${r.capped} fixed=${r.fixedBySym} score=${r.score} nodes=${r.nodes} ms=${r.tSolve} frame=${fr.map((f) => f.length)}${r.bad ? ' bad ' + r.bad.moved : ''}`);
  if (r.valid) appendFileSync(out, JSON.stringify({ nR, m, k: r.k, u: r.u, score: r.score, reps: r.reps, pieces: ps.map(rkey) }) + '\n');
}
