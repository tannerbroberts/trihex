import { catalog, enc, dx, dy, nbrs } from './lib.ts';
import { shapeKey } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { ROT } from './lib.ts';
import { writeFileSync } from 'node:fs';
const MAX = Number(process.argv[2] ?? 8);
const cat = catalog(MAX);
const byKey = new Map(cat.map((s) => [s.key, s.id]));
const triples = new Set<string>();
const conn = (ks: number[]) => { const S = new Set(ks); const st = [ks[0]]; const seen = new Set([ks[0]]); while (st.length) { const c = st.pop()!; for (const n of nbrs(c)) if (S.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } } return seen.size === ks.length; };
const idOf = (ks: number[]) => byKey.get(shapeKey(ks.map((k) => ({ x: dx(k), y: dy(k) })), ROT));
for (const A of cat) {
  if (A.size < 4) continue;
  const ks = A.cells.map((c) => enc(c.x, c.y)); const n = ks.length;
  for (let m = 1; m < (1 << n) - 1; m++) {
    if (!(m & 1)) continue; // B contains cell 0 (unordered split)
    const B = ks.filter((_, i) => m >> i & 1), C = ks.filter((_, i) => !(m >> i & 1));
    if (B.length < 2 || C.length < 2 || !conn(B) || !conn(C)) continue;
    const b = idOf(B)!, c = idOf(C)!;
    if (b === c) continue;
    triples.add([A.id, b, c].sort((p, q) => p - q).join(','));
  }
}
console.log('dissection triples', triples.size);
writeFileSync('/private/tmp/claude-502/s/470044367580/scratchpad/agent-kbound/dissect-' + MAX + '.json', JSON.stringify([...triples].map((t) => t.split(',').map(Number))));
