// Exhaustive: all translates of H_2 inside H_4 (translation vectors = lattice translations preserving up/down), all disjoint triples.
import { makeBoard, cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
const H4 = makeBoard(4), H2 = makeBoard(2).cells; const inH4 = new Set(H4.cells.map(cellKey));
const T: { v: number[]; keys: Set<string> }[] = [];
for (let dx = -30; dx <= 30; dx += 3) for (let dy = -30; dy <= 30; dy += 3) {
  const ks = H2.map((c) => cellKey({ x: c.x + dx, y: c.y + dy })); if (ks.every((k) => inH4.has(k))) T.push({ v: [dx, dy], keys: new Set(ks) });
}
const dis = (a: Set<string>, b: Set<string>) => [...a].every((k) => !b.has(k));
const triples: number[][][] = [];
for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (dis(T[i].keys, T[j].keys)) for (let l = j + 1; l < T.length; l++) if (dis(T[i].keys, T[l].keys) && dis(T[j].keys, T[l].keys)) triples.push([T[i].v, T[j].v, T[l].v]);
let quads = 0; // any 4 pairwise disjoint?
for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) for (let l = j + 1; l < T.length; l++) for (let m = l + 1; m < T.length; m++) { const s = [T[i], T[j], T[l], T[m]]; let ok = true; for (let a = 0; a < 4 && ok; a++) for (let b = a + 1; b < 4 && ok; b++) ok = dis(s[a].keys, s[b].keys); if (ok) quads++; }
console.log('translates', T.length, 'disjoint triples', triples.length, JSON.stringify(triples), 'disjoint quads', quads);
