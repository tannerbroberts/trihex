// cross-check with the REPO solver (src/core/solver.ts), rotation-only; min distance between overlapping solutions
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { makeBoard, cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { byName } from './board.ts';
const B = makeBoard(4);
const names = process.argv[2].split(',');
const pieces = names.map((n, i) => ({ id: i, cells: byName.get(n)!.cells }));
const sols: Int16Array[] = [];
for (const e of solve(B, pieces, { moves: { rotate: true, flip: false }, symmetryBreak: false })) if (e.t === 'solution') sols.push(Int16Array.from(e.assign));
const plc = (s: Int16Array) => { const m = new Map<number, number[]>(); s.forEach((v, i) => { (m.get(v) ?? m.set(v, []).get(v)!).push(i); }); return new Set([...m].map(([v, c]) => v + ':' + c.join(','))); };
const P = sols.map(plc);
let minD = 99, viol = 0;
for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { let sh = 0; for (const x of P[i]) if (P[j].has(x)) sh++; if (sh) { minD = Math.min(minD, names.length - sh); if (names.length - sh < 4) viol++; } }
console.log(JSON.stringify({ k: names.length, raw: sols.length, minD, viol }));
if (process.env.DUMP && sols.length) { const s = sols[0]; const m = new Map<number, string[]>(); s.forEach((v, i) => { (m.get(v) ?? m.set(v, []).get(v)!).push(cellKey(B.cells[i])); }); for (const [v, c] of [...m].sort((a, b) => a[0] - b[0])) console.log(`${names[v]}: ${c.map((x) => '(' + x + ')').join(' ')}`); }
