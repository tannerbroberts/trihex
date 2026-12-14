import { byName, tile } from './board.ts';
// independent validity check: enumerate all raw solutions, compute min over pairs of |S \ S'| (placements = piece+cells)
const set = process.argv[2].split(',').map((n) => byName.get(n)!);
const sols: Set<string>[] = [];
const r = tile(set, [], (s) => { sols.push(new Set(s.map(([p, c]) => p.name + ':' + [...c].sort((a, b) => a - b).join(',')))); }, 1e9);
let minD = 99, viol = 0;
for (let i = 0; i < sols.length; i++) for (let j = i + 1; j < sols.length; j++) {
  let shared = 0; for (const x of sols[i]) if (sols[j].has(x)) shared++;
  const d = set.length - shared;
  if (shared > 0) { minD = Math.min(minD, d); if (d < 4) viol++; }
}
console.log({ k: set.length, raw: sols.length, complete: !r.stopped, minDistAmongOverlapping: minD, violations: viol, disjointPairsAllowed: true });
