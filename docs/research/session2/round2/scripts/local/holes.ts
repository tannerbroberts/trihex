// Smallest polyiamond with a hole, where a hole is a bounded component of the complement of the
// piece's interior. Complement cells then connect through shared vertices as well as edges.
import { polyiamonds } from '../../../../../../research/core/catalog.ts';
import { type Cell, cellKey, vertices } from '../../../../../../src/core/geometry.ts';

const mod3 = (v: number) => ((v % 3) + 3) % 3;
function hasHole(shape: Cell[]): boolean {
  const xs = shape.map((c) => c.x), ys = shape.map((c) => c.y);
  const x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + 6, y0 = Math.min(...ys) - 6, y1 = Math.max(...ys) + 6;
  const inA = new Set(shape.map(cellKey));
  const comp: Cell[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const m = mod3(x); if (m === 0 || mod3(y) !== m) continue; if (!inA.has(`${x},${y}`)) comp.push({ x, y }); }
  // vertex adjacency among complement cells
  const byV = new Map<string, number[]>();
  comp.forEach((c, i) => vertices(c).forEach(([a, b]) => { const k = `${a},${b}`; (byV.get(k) ?? byV.set(k, []).get(k)!).push(i); }));
  const seen = new Uint8Array(comp.length);
  // start from a cell on the frame (unbounded component)
  const start = comp.findIndex((c) => c.x <= x0 + 2 || c.y <= y0 + 2);
  const st = [start]; seen[start] = 1;
  while (st.length) { const i = st.pop()!; for (const [a, b] of vertices(comp[i])) for (const j of byV.get(`${a},${b}`)!) if (!seen[j]) { seen[j] = 1; st.push(j); } }
  return seen.some((s) => !s);
}
const N = +(process.argv[2] ?? 12);
const t = Date.now();
const all = polyiamonds(N);
for (let s = 2; s <= N; s++) { const h = all[s].filter(hasHole); console.log(`size ${s}: ${all[s].length} free, ${h.length} with a hole`); }
console.log('ms', Date.now() - t);
