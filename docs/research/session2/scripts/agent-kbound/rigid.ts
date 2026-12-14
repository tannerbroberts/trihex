import { B4, pl } from './board.ts';
import type { Shape } from './lib.ts';
/** For a solution, find a <=3-piece swap: remove subset, count refillings of its cells by the same pieces (>=2 means swap). */
export function findSwap(sol: [Shape, number[]][], maxM = 3): number[] | null {
  const k = sol.length;
  const subsets: number[][] = [];
  for (let a = 0; a < k; a++) { subsets.push([a]); for (let b = a + 1; b < k; b++) { subsets.push([a, b]); if (maxM >= 3) for (let c = b + 1; c < k; c++) subsets.push([a, b, c]); } }
  for (const sub of subsets) {
    if (sub.length === 1) continue; // single piece: refill = same cells, rotation-symmetric piece gives same placement set
    const hole = new Set(sub.flatMap((i) => sol[i][1]));
    if (refill(hole, sub.map((i) => sol[i][0]), 2) >= 2) return sub;
  }
  return null;
}
export function refill(hole: Set<number>, pieces: Shape[], cap: number): number {
  const cand = pieces.map((p) => pl(p).filter((c) => c.every((x) => hole.has(x))));
  const cells = [...hole].sort((a, b) => a - b);
  let count = 0; const used = pieces.map(() => false); const filled = new Set<number>();
  const rec = () => {
    if (count >= cap) return;
    let first = -1; for (const c of cells) if (!filled.has(c)) { first = c; break; }
    if (first < 0) { count++; return; }
    for (let p = 0; p < pieces.length; p++) { if (used[p]) continue;
      for (const pc of cand[p]) { if (!pc.includes(first) || pc.some((x) => filled.has(x))) continue;
        used[p] = true; pc.forEach((x) => filled.add(x)); rec(); used[p] = false; pc.forEach((x) => filled.delete(x)); if (count >= cap) return; } }
  };
  rec(); return count;
}
