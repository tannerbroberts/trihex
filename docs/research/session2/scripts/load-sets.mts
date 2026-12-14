import { readFileSync } from 'node:fs';
import { makeBoard } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { shapeKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
type C = { x: number; y: number };
const B = makeBoard(4);
const MV = { rotate: true, flip: false };
const kdoc = readFileSync('/Users/tannerbrobers/dev/trihex/docs/research/session2/lemmas-k-bound.md', 'utf8');
const udoc = readFileSync('/Users/tannerbrobers/dev/trihex/docs/research/session2/lemmas-u-bound.md', 'utf8');
function block(doc: string, head: string): string { const i = doc.indexOf(head); const a = doc.indexOf('```', i) + 3; return doc.slice(a, doc.indexOf('```', a)); }
const placed = (txt: string): C[][] => txt.trim().split('\n').map((l) => [...l.matchAll(/\((-?\d+),(-?\d+)\)/g)].map((m) => ({ x: +m[1], y: +m[2] })));
const shapes = (txt: string): C[][] => txt.trim().split('\n').map((l) => l.trim().replace(/^\[\d+\]\s+/, '').split(';').map((p) => { const [x, y] = p.split(',').map(Number); return { x, y }; }));
function place(ps: C[][]): C[][] {
  for (const e of solve(B, ps.map((cells, id) => ({ id, cells })), { moves: MV, symmetryBreak: true })) {
    if (e.t === 'solution') { const g: C[][] = ps.map(() => []); e.assign.forEach((p, i) => g[p].push(B.cells[i])); return g; }
    if (e.t === 'done') throw new Error('no solution');
  }
  throw new Error('?');
}
const u1 = block(udoc, '### Best construction');
const u2 = block(udoc, 'A second, different set');
const sets: [string, C[][]][] = [
  ['Session 2 · k=13 u=189 score 2457 (rotor A)', place(shapes(u1))],
  ['Session 2 · k=13 u=189 score 2457 (rotor B)', place(shapes(u2))],
  ['Session 2 · k=14 u=9 score 126', placed(block(kdoc, '### A.3'))],
  ['Session 2 · k=15 u=2 score 30', placed(block(kdoc, '### A.2'))],
  ['Session 2 · k=19 tiling (INVALID: has swaps)', placed(block(kdoc, '### A.1'))],
];
for (const [name, ps] of sets) {
  const cov = new Set(ps.flat().map((c) => `${c.x},${c.y}`));
  const keys = new Set(ps.map((p) => shapeKey(p, MV)));
  if (cov.size !== 96 || ps.flat().length !== 96 || keys.size !== ps.length || ps.flat().some((c) => !B.index.has(`${c.x},${c.y}`))) throw new Error(`bad ${name}`);
  const body = { name, n: 4, moves: MV, pieces: ps.map((cells, id) => ({ id, cells })), solutions: [], exhausted: false };
  const r = await fetch('http://localhost:5173/api/sets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  console.log(r.status, name, ps.length, 'pieces');
}
