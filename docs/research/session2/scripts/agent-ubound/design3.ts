// Design: three H_2 rotors at alternate corners of the radius-2 hexagon + frame on the 3 leftover 8-cell strips.
import { writeFileSync } from "node:fs";
import { type Cell, makeBoard } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { unk, rkey, orients, connected, kc } from './lib.ts';
import { partFlips } from './partflips.ts';
import { comp } from './geo3.ts';
import { analyse } from './valid.ts';
const [lo, hi, tries, seed0, nodeCap] = [4, 8, 30, 1, 3e6].map((d, i) => Number(process.argv[2 + i] ?? d));
let seed = seed0; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const H2 = makeBoard(2).cells;
const { flips } = partFlips(H2, 4, lo, hi);
const keyCells = (k: string): Cell[] => k.split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; });
const asym = (k: string) => orients(keyCells(k)).length === 6;
const rot = flips.filter((f) => f.disjoint && f.keys.every(asym));
console.log('rotor multisets', rot.length, 'with >6 tilings', rot.filter((f) => f.tilings.length > 6).length);
// frame components and their 1- or 2-part splits
const comps: Cell[][] = []; { const left = new Set(comp.map(kc)); for (const c of comp) { if (!left.has(kc(c))) continue; const g: Cell[] = []; const st = [c]; left.delete(kc(c));
  while (st.length) { const x = st.pop()!; g.push(x); for (const y of comp) if (left.has(kc(y)) && Math.abs(y.x - x.x) + Math.abs(y.y - x.y) <= 3 && connected([x, y])) { left.delete(kc(y)); st.push(y); } } comps.push(g); } }
console.log('frame comps', comps.map((g) => g.length));
function splits(g: Cell[]): Cell[][][] { const out: Cell[][][] = [[g]]; const n = g.length;
  for (let m = 1; m < (1 << n) - 1; m++) { if (m & 1) continue; const A = g.filter((_, i) => m & (1 << i)), B = g.filter((_, i) => !(m & (1 << i)));
    if (A.length >= 2 && B.length >= 2 && connected(A) && connected(B)) out.push([A, B]); } return out; }
const compSplits = comps.map(splits);
const results: any[] = [];
for (let t = 0; t < tries; t++) {
  const pick: typeof rot = []; const keys = new Set<string>();
  let guard = 0;
  while (pick.length < 3 && guard++ < 1000) { const f = rot[Math.floor(rnd() * rot.length)]; if (f.keys.some((k) => keys.has(k))) continue; pick.push(f); f.keys.forEach((k) => keys.add(k)); }
  const frame: Cell[][] = [];
  for (const cs of compSplits) { let ok = false; for (let g2 = 0; g2 < 50 && !ok; g2++) { const s = cs[Math.floor(rnd() * cs.length)]; const ks = s.map(rkey); if (ks.some((k) => keys.has(k)) || new Set(ks).size !== ks.length) continue; ks.forEach((k) => keys.add(k)); frame.push(...s); ok = true; } if (!ok) break; }
  if (frame.length < 3) { t--; continue; }
  const ps = [...pick.flatMap((f) => f.keys.map(keyCells)), ...frame];
  const r = analyse(ps, { nodeCap });
  const line = `t${t} k=${r.k} reps=${r.reps} u=${r.u} valid=${r.valid} capped=${r.capped} fixed=${r.fixedBySym} score=${r.score} nodes=${r.nodes} ms=${r.tSolve} rotorTilings=${pick.map((f) => f.tilings.length)} frame=${frame.map((f) => f.length)}${r.bad ? ' bad moved ' + r.bad.moved : ''}`;
  console.log(line);
  results.push({ score: r.score, valid: r.valid, u: r.u, k: r.k, pieces: ps.map((p) => rkey(p)) });
}
results.sort((a, b) => b.score - a.score);
writeFileSync.writeFileSync(`/private/tmp/claude-502/s/470044367580/scratchpad/agent-ubound/design3-${seed0}.json`, JSON.stringify(results.slice(0, 10)));
