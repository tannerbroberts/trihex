import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { makeBoard, cellKey } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { byName } from './board.ts';
const B = makeBoard(4); const names = process.argv[2].split(',');
const pieces = names.map((n, i) => ({ id: i, cells: byName.get(n)!.cells }));
for (const e of solve(B, pieces, { moves: { rotate: true, flip: false }, symmetryBreak: false })) if (e.t === 'solution') {
  const m = new Map<number, string[]>(); e.assign.forEach((v: number, i: number) => { (m.get(v) ?? m.set(v, []).get(v)!).push(cellKey(B.cells[i])); });
  for (const [v, c] of [...m].sort((a, b) => a[0] - b[0])) console.log(`${names[v]}: ${c.map((x) => '(' + x + ')').join(' ')}`); break; }
