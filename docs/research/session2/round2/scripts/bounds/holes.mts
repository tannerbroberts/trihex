// Which one-sided polyiamonds (size <= 10) enclose at least one cell (have a hole)?
import { catalog } from '../../../scripts/agent-kbound/lib.ts';
import { neighborCells, cellKey, type Cell } from '../../../../../../src/core/geometry.ts';
const M = +(process.argv[2] ?? 10);
const C = catalog(M); const first: Record<number, string[]> = {};
for (const s of C) {
  const have = new Set(s.cells.map(cellKey));
  const xs = s.cells.map((c) => c.x), ys = s.cells.map((c) => c.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...ys) - 6, Math.max(...ys) + 6];
  const inBox = (c: Cell) => c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1;
  // all cells in box
  const box: Cell[] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const m = ((x % 3) + 3) % 3; if (m && ((y % 3) + 3) % 3 === m) box.push({ x, y }); }
  const st = box.filter((c) => c.x <= x0 + 2 || c.x >= x1 - 2 || c.y <= y0 + 2 || c.y >= y1 - 2);
  const seen = new Set(st.map(cellKey));
  while (st.length) { const c = st.pop()!; for (const n of neighborCells(c)) { const k = cellKey(n); if (inBox(n) && !have.has(k) && !seen.has(k)) { seen.add(k); st.push(n); } } }
  const holes = box.filter((c) => !have.has(cellKey(c)) && !seen.has(cellKey(c))).length;
  if (holes) (first[s.size] ??= []).push(`${s.name}(hole ${holes})`);
  if (holes && s.size <= 9) console.log(s.name, JSON.stringify(s.cells));
}
console.log(first);
