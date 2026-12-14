// Reference (definition-level) checkers, written independently of lib.ts's fast ones.
import type { Cell } from '../../../../../../src/core/geometry.ts';
import { orientations } from '../../../../../../src/core/pieces.ts';
import { type Ctx, type Sol, ROT } from './lib.ts';

/** Literal per-solution R-dist: some 2..4 pieces whose hole has >= 2 tilings by those pieces. */
export function rdistBrute(ctx: Ctx, s: Sol): number[] | null {
  const k = ctx.k;
  const test = (ps: number[]) => {
    const inHole = new Uint8Array(ctx.N); for (const p of ps) for (const c of s.cells[p]) inHole[c] = 1;
    const cand = ps.map((p) => ctx.pl[p].filter((pc) => pc.every((c) => inHole[c])));
    // count tilings up to 2
    const hole: number[] = []; inHole.forEach((v, i) => { if (v) hole.push(i); });
    const free = new Uint8Array(ctx.N); for (const c of hole) free[c] = 1;
    const used = new Uint8Array(ps.length); let count = 0;
    const rec = () => {
      const cell = hole.find((c) => free[c]);
      if (cell === undefined) { count++; return; }
      for (let j = 0; j < ps.length && count < 2; j++) if (!used[j]) for (const pc of cand[j]) {
        if (!pc.includes(cell) || !pc.every((c) => free[c])) continue;
        pc.forEach((c) => (free[c] = 0)); used[j] = 1; rec(); pc.forEach((c) => (free[c] = 1)); used[j] = 0;
        if (count >= 2) return;
      }
    };
    rec();
    return count >= 2;
  };
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
    if (test([a, b])) return [a, b];
    for (let c = b + 1; c < k; c++) {
      if (test([a, b, c])) return [a, b, c];
      for (let d = c + 1; d < k; d++) if (test([a, b, c, d])) return [a, b, c, d];
    }
  }
  return null;
}

/** Pairwise ground truth over all raw solutions: per solution, the min distance to another solution sharing a placement. */
export function pairwiseMinDist(ctx: Ctx, sols: Sol[]): number[] {
  const k = ctx.k;
  return sols.map((a, i) => {
    let best = Infinity;
    sols.forEach((b, j) => {
      if (i === j) return;
      let d = 0; for (let p = 0; p < k; p++) if (a.orig[p] !== b.orig[p]) d++;
      if (d < k && d < best) best = d;
    });
    return best;
  });
}

/** Literal R-sym, same method as recheck.mts: BFS over connected piece subsets, test rotational symmetry of the union. */
export function rsymBrute(ctx: Ctx, s: Sol): { pieces: number; cells: number; fold: number } | null {
  const k = ctx.k;
  const seen = new Set<number>(); let frontier = Array.from({ length: k }, (_, i) => 1 << i);
  while (frontier.length) {
    const next: number[] = [];
    for (const m of frontier) for (let i = 0; i < k; i++) if (m & (1 << i)) for (let j = 0; j < k; j++) {
      if (!(s.adj[i] & (1 << j))) continue;
      const m2 = m | (1 << j); if (m2 === m || seen.has(m2)) continue; seen.add(m2);
      const cnt = m2.toString(2).replace(/0/g, '').length; if (cnt >= k) continue;
      const R: Cell[] = []; for (let t = 0; t < k; t++) if (m2 & (1 << t)) for (const c of s.cells[t]) R.push(ctx.B.cells[c]);
      const o = orientations(R, ROT).length; if (o < 6) return { pieces: cnt, cells: R.length, fold: 6 / o };
      next.push(m2);
    }
    frontier = next;
  }
  return null;
}

/** All symmetric connected unions (for statistics), brute force. */
export function rsymAll(ctx: Ctx, s: Sol): { mask: number; pieces: number; cells: number; fold: number }[] {
  const k = ctx.k, out: { mask: number; pieces: number; cells: number; fold: number }[] = [];
  const seen = new Set<number>(); let frontier = Array.from({ length: k }, (_, i) => 1 << i);
  while (frontier.length) {
    const next: number[] = [];
    for (const m of frontier) for (let i = 0; i < k; i++) if (m & (1 << i)) for (let j = 0; j < k; j++) {
      if (!(s.adj[i] & (1 << j))) continue;
      const m2 = m | (1 << j); if (m2 === m || seen.has(m2)) continue; seen.add(m2);
      const cnt = m2.toString(2).replace(/0/g, '').length; if (cnt >= k) continue;
      const R: Cell[] = []; for (let t = 0; t < k; t++) if (m2 & (1 << t)) for (const c of s.cells[t]) R.push(ctx.B.cells[c]);
      const o = orientations(R, ROT).length; if (o < 6) out.push({ mask: m2, pieces: cnt, cells: R.length, fold: 6 / o });
      next.push(m2);
    }
    frontier = next;
  }
  return out;
}
