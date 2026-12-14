// Exact rotation-only solution counting on H_n, with u = orbits under the board symmetries that map the set to itself.
import { type Board, type Cell, makeBoard, symPerms } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { ROT, rkey, mirror } from './lib.ts';

export function isMirrorClosed(ps: Cell[][]): boolean {
  const keys = new Set(ps.map(rkey));
  return ps.every((p) => keys.has(rkey(mirror(p))));
}

export function countExact(board: Board, ps: Cell[][], cap = Infinity): { raw: number; u: number; mirrorClosed: boolean; fixedByRotation: number; sols: Int16Array[]; capped: boolean } {
  const pieces = ps.map((cells, id) => ({ id, cells }));
  const sols: Int16Array[] = [];
  let nodes = 0, capped = false;
  for (const e of solve(board, pieces, { moves: ROT, symmetryBreak: false })) {
    if (e.t === 'solution') sols.push(e.assign);
    else if (e.t === 'place' && ++nodes > cap) { capped = true; break; }
  }
  const mc = isMirrorClosed(ps);
  const perms = symPerms(board).slice(0, mc ? 12 : 6);
  const part = (a: ArrayLike<number>) => {
    const groups = new Map<number, number[]>();
    for (let i = 0; i < a.length; i++) { const g = groups.get(a[i]); if (g) g.push(i); else groups.set(a[i], [i]); }
    return [...groups.values()].map((g) => g.sort((x, y) => x - y).join(',')).sort().join('|');
  };
  const canon = new Set<string>();
  let fixedByRotation = 0;
  for (const s of sols) {
    let best: string | null = null;
    const me = part(s);
    perms.forEach((perm, k) => {
      const img = new Int16Array(s.length);
      for (let i = 0; i < s.length; i++) img[perm[i]] = s[i];
      const p = part(img);
      if (k > 0 && k < 6 && p === me) fixedByRotation++;
      if (best === null || p < best) best = p;
    });
    canon.add(best!);
  }
  return { raw: sols.length, u: canon.size, mirrorClosed: mc, fixedByRotation, sols, capped };
}
export { makeBoard };
