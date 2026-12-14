// Settled rule (reading C): valid iff every solution is 3-rigid: lifting out any <=3 pieces leaves a hole
// those pieces fill in exactly one way. Rigidity is invariant under board symmetry, so orbit representatives suffice.
import { type Board, type Cell, cellKey, makeBoard, symPerms } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { orientations, normalize } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { ROT, rkey } from './lib.ts';
import { isMirrorClosed } from './count.ts';

/** placements of shape inside a cell-index set (board indices) */
function placeIn(board: Board, shape: Cell[], hole: Set<number>): number[][] {
  const out: number[][] = []; const seen = new Set<string>();
  for (const o of orientations(shape, ROT)) for (const h of hole) {
    const t = board.cells[h]; const a = o[0];
    if (((t.x % 3) + 3) % 3 !== ((a.x % 3) + 3) % 3) continue;
    const dx = t.x - a.x, dy = t.y - a.y; const cells: number[] = [];
    for (const c of o) { const i = board.index.get(cellKey({ x: c.x + dx, y: c.y + dy })); if (i === undefined || !hole.has(i)) break; cells.push(i); }
    if (cells.length !== o.length) continue;
    cells.sort((p, q) => p - q); const s = cells.join(','); if (!seen.has(s)) { seen.add(s); out.push(cells); }
  }
  return out;
}
export function refills(board: Board, shapes: Cell[][], hole: Set<number>, stopAt = 2): number {
  const pls = shapes.map((s) => placeIn(board, s, hole));
  let cnt = 0; const used = new Set<number>();
  const rec = (i: number): boolean => { if (i === shapes.length) { cnt++; return cnt >= stopAt; }
    for (const pl of pls[i]) { if (pl.some((c) => used.has(c))) continue; pl.forEach((c) => used.add(c)); const st = rec(i + 1); pl.forEach((c) => used.delete(c)); if (st) return true; } return false; };
  rec(0); return cnt;
}
/** Returns the first moved subset (piece ids) that refills >1 way, or null if 3-rigid. */
export function rigid3(board: Board, ps: Cell[][], assign: ArrayLike<number>): number[] | null {
  const cellsOf: number[][] = ps.map(() => []);
  for (let i = 0; i < assign.length; i++) cellsOf[assign[i]].push(i);
  const k = ps.length;
  const subs: number[][] = [];
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) { subs.push([a, b]); for (let c = b + 1; c < k; c++) subs.push([a, b, c]); }
  for (const s of subs) {
    if (s.length >= k) continue; // whole-board exemption (k <= 3): S and S' share no placement
    const hole = new Set(s.flatMap((p) => cellsOf[p]));
    if (refills(board, s.map((p) => ps[p]), hole) > 1) return s;
  }
  return null;
}
export function analyse(ps: Cell[][], opts: { nodeCap?: number; maxSols?: number } = {}) {
  const board = makeBoard(4);
  const pieces = ps.map((cells, id) => ({ id, cells }));
  const reps: Int16Array[] = []; let nodes = 0, capped = false;
  const t0 = Date.now();
  // symmetryBreak keeps one placement per rotation orbit for the first single-copy class => each rotation orbit once
  for (const e of solve(board, pieces, { moves: ROT, symmetryBreak: true })) {
    if (e.t === 'solution') { reps.push(e.assign); if (opts.maxSols && reps.length >= opts.maxSols) { capped = true; break; } }
    else if (e.t === 'place' && ++nodes > (opts.nodeCap ?? Infinity)) { capped = true; break; }
  }
  const tSolve = Date.now() - t0;
  // rotation orbits counted; check no rep is fixed by a rotation and no two reps are rotation-equivalent
  const perms = symPerms(board);
  const part = (a: ArrayLike<number>) => { const g = new Map<number, number[]>(); for (let i = 0; i < a.length; i++) { const l = g.get(a[i]); if (l) l.push(i); else g.set(a[i], [i]); } return [...g.values()].map((x) => x.join(',')).sort().join('|'); };
  const mc = isMirrorClosed(ps);
  const G = perms.slice(0, mc ? 12 : 6);
  const canon = new Set<string>(); let fixed = 0;
  for (const s of reps) { let best: string | null = null; const me = part(s);
    G.forEach((perm, gi) => { const img = new Int16Array(s.length); for (let i = 0; i < s.length; i++) img[perm[i]] = s[i]; const p = part(img); if (gi > 0 && p === me) fixed++; if (best === null || p < best) best = p; });
    canon.add(best!); }
  let bad: { sol: number; moved: number[] } | null = null;
  for (let i = 0; i < reps.length && !bad; i++) { const r = rigid3(board, ps, reps[i]); if (r) bad = { sol: i, moved: r }; }
  return { reps: reps.length, u: canon.size, mirrorClosed: mc, fixedBySym: fixed, valid: !bad && !capped, bad, capped, nodes, tSolve, k: ps.length, score: bad || capped ? 0 : ps.length * canon.size, sols: reps };
}
