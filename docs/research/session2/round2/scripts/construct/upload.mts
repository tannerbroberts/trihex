// Upload certified sets to the dev server: npx tsx upload.mts "<name>=<set.json>" ...
import { readFileSync } from 'node:fs';
import { makeBoard } from '../../../../../../src/core/geometry.ts';
import { shapeKey } from '../../../../../../src/core/pieces.ts';
const B = makeBoard(4);
const MV = { rotate: true, flip: false };
for (const arg of process.argv.slice(2)) {
  const i = arg.lastIndexOf('='); const name = arg.slice(0, i), file = arg.slice(i + 1);
  const ps = (JSON.parse(readFileSync(file, 'utf8')) as number[][][]).map((p) => p.map(([x, y]) => ({ x, y })));
  const cov = new Set(ps.flat().map((c) => `${c.x},${c.y}`));
  const keys = new Set(ps.map((p) => shapeKey(p, MV)));
  if (cov.size !== 96 || ps.flat().length !== 96 || keys.size !== ps.length || ps.flat().some((c) => !B.index.has(`${c.x},${c.y}`))) throw new Error(`bad ${name}`);
  const body = { name, n: 4, moves: MV, pieces: ps.map((cells, id) => ({ id, cells })), solutions: [], exhausted: false };
  const r = await fetch('http://localhost:5173/api/sets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  console.log(r.status, name, ps.length, 'pieces');
}
