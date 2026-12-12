// Solver benchmark: `npx tsx scripts/bench-solver.ts`. Each set runs to completion or a 20 s cap.
import { makeBoard } from '../src/core/geometry.ts';
import { carve } from '../src/core/carve.ts';
import { solve } from '../src/core/solver.ts';
import { mulberry32 } from '../src/core/rng.ts';

const moves = { rotate: true, flip: true };
const CAP_MS = 20_000;
for (const [n, min, max, seeds] of [[3, 4, 7, 6], [3, 3, 5, 4], [4, 5, 8, 2]] as const) {
  for (let seed = 1; seed <= seeds; seed++) {
    const b = makeBoard(n);
    const pieces = carve(b, { min, max }, mulberry32(seed));
    const t0 = performance.now();
    let nodes = 0, dead = 0, solutions = 0, finished = false;
    for (const e of solve(b, pieces, { moves })) {
      if (e.t === 'place') nodes++;
      else if (e.t === 'dead') dead++;
      else if (e.t === 'solution') solutions++;
      else if (e.t === 'done') finished = true;
      if (performance.now() - t0 > CAP_MS) break;
    }
    const s = ((performance.now() - t0) / 1000).toFixed(1);
    const per = solutions ? Math.round(nodes / solutions) : '∞';
    console.log(`N=${n} sizes ${min}-${max} seed ${seed}: ${pieces.length} pieces, ${solutions} solutions, ${nodes} placements, ${dead} dead, ${per} placements/solution, ${s}s${finished ? '' : ' (capped)'}`);
  }
}
