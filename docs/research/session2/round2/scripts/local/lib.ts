// Round 2, local-structure track. Shared helpers and the fast exact checkers for R-dist and R-sym.
// Rules (naive-search-brief.md, Rule revision 2):
//   R-dist: no two raw solutions S != S' sharing a placement have |S \ S'| <= 4.
//   R-sym : no solution has an edge-connected union of 2..k-1 pieces with a non-trivial rotational symmetry.
import { type Board, type Cell, cellKey, isUp, makeBoard } from '../../../../../../src/core/geometry.ts';
import { placements as boardPlacements } from '../../../../../../src/core/pieces.ts';
import { solve } from '../../../../../../src/core/solver.ts';

export const ROT = { rotate: true, flip: false };

/** Everything that depends only on the board and the piece set. */
export interface Ctx {
  B: Board; N: number; k: number; shapes: Cell[][]; size: number[];
  pl: number[][][];            // pl[p] = placements of piece p (sorted cell index lists)
  plKey: Map<string, number>[]; // pl key -> index, per piece
  rot180: Int16Array[];        // point reflections: map cell -> cell or -1
  rot120: Int16Array[];        // 120 degree rotations about every lattice 3-fold centre
}

const rotOrigin = (c: Cell): Cell => ({ x: -c.y, y: c.x + c.y }); // 60 degrees about a lattice vertex

export function makeCtx(n: number, shapes: Cell[][], B = makeBoard(n)): Ctx {
  const N = B.cells.length, k = shapes.length;
  const pl = shapes.map((s) => boardPlacements(B, s, ROT).map((p) => p.cells));
  const plKey = pl.map((ps) => new Map(ps.map((c, i) => [c.join(','), i])));
  // every rotation that maps at least one board cell to a board cell, as a cell permutation
  const rot180: Int16Array[] = [], rot120: Int16Array[] = [];
  const seen180 = new Set<string>(), seen120 = new Set<string>();
  const r2 = (c: Cell) => rotOrigin(rotOrigin(c));
  for (const p of B.cells) for (const q of B.cells) {
    if (isUp(p) !== isUp(q)) { // 180: x -> a - x, with a = p + q
      const a = p.x + q.x, b = p.y + q.y, key = `${a},${b}`;
      if (seen180.has(key)) continue; seen180.add(key);
      rot180.push(Int16Array.from(B.cells, (c) => B.index.get(cellKey({ x: a - c.x, y: b - c.y })) ?? -1));
    } else { // 120: x -> R^2 x + t, with t = q - R^2 p
      const rp = r2(p), tx = q.x - rp.x, ty = q.y - rp.y, key = `${tx},${ty}`;
      if (seen120.has(key)) continue; seen120.add(key);
      rot120.push(Int16Array.from(B.cells, (c) => { const r = r2(c); return B.index.get(cellKey({ x: r.x + tx, y: r.y + ty })) ?? -1; }));
    }
  }
  return { B, N, k, shapes, size: shapes.map((s) => s.length), pl, plKey, rot180, rot120 };
}

/** All raw solutions (no symmetry breaking), as owner arrays cell -> piece. */
export function rawSolutions(ctx: Ctx, cap = Infinity): Int16Array[] {
  const out: Int16Array[] = [];
  for (const e of solve(ctx.B, ctx.shapes.map((cells, id) => ({ id, cells })), { moves: ROT, symmetryBreak: false })) {
    if (e.t === 'solution') { out.push(Int16Array.from(e.assign)); if (out.length >= cap) break; }
  }
  return out;
}

/** Per-solution data. */
export interface Sol { own: Int16Array; cells: number[][]; orig: number[]; adj: number[] /* bitmask of neighbours */ }
export function solData(ctx: Ctx, own: Int16Array): Sol {
  const cells: number[][] = ctx.shapes.map(() => []);
  own.forEach((p, i) => cells[p].push(i));
  const orig = cells.map((c, p) => ctx.plKey[p].get(c.join(','))!);
  const adj = new Array(ctx.k).fill(0);
  for (let i = 0; i < ctx.N; i++) for (const j of ctx.B.neighbors[i]) if (own[i] !== own[j]) adj[own[i]] |= 1 << own[j];
  return { own, cells, orig, adj };
}

export const popcount = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

/** Number of connected components of the piece set `m` in the adjacency graph. */
export function components(adj: number[], m: number): number[] {
  const comps: number[] = [];
  let rest = m;
  while (rest) {
    let comp = rest & -rest, frontier = comp;
    while (frontier) {
      const b = 31 - Math.clz32(frontier & -frontier); frontier &= frontier - 1;
      const nb = adj[b] & m & ~comp; comp |= nb; frontier |= nb;
    }
    comps.push(comp); rest &= ~comp;
  }
  return comps;
}

// ---------------------------------------------------------------------------------------------
// R-dist, fast exact checker (Theorem L4 / Corollary C4 in lemmas-local.md)
// ---------------------------------------------------------------------------------------------

/**
 * For each piece p and placement i: the bitmask of solution pieces that placement i meets.
 * A placement fits inside the hole H_Q iff its meet mask is a subset of Q.
 */
export function meetMasks(ctx: Ctx, s: Sol): Int32Array[] {
  return ctx.pl.map((ps) => Int32Array.from(ps, (cells) => { let m = 0; for (const c of cells) m |= 1 << s.own[c]; return m; }));
}

/**
 * Is there a re-tiling of H_Q by the pieces of Q in which every piece moves (no original placement kept)?
 * Exact cover by DFS on the lowest uncovered hole cell.
 */
export function allMoveRefill(ctx: Ctx, s: Sol, mm: Int32Array[], Q: number): number[][] | null {
  const ps: number[] = []; for (let p = 0; p < ctx.k; p++) if (Q & (1 << p)) ps.push(p);
  const cand: number[][][] = [];
  for (const p of ps) {
    const c: number[][] = []; const m = mm[p];
    for (let i = 0; i < m.length; i++) if ((m[i] & ~Q) === 0 && i !== s.orig[p]) c.push(ctx.pl[p][i]);
    if (c.length === 0) return null; // this piece cannot move inside the hole
    cand.push(c);
  }
  const hole: number[] = []; for (const p of ps) hole.push(...s.cells[p]);
  hole.sort((a, b) => a - b);
  const occ = new Uint8Array(ctx.N); for (const c of hole) occ[c] = 1; // 1 = empty hole cell
  const used = new Uint8Array(ps.length); const chosen: number[][] = new Array(ps.length);
  const rec = (pos: number): boolean => {
    while (pos < hole.length && occ[hole[pos]] !== 1) pos++;
    if (pos === hole.length) return true;
    const cell = hole[pos];
    for (let j = 0; j < ps.length; j++) {
      if (used[j]) continue;
      for (const pc of cand[j]) {
        if (pc[0] !== cell) continue; // cells sorted, and every lower hole cell is filled
        let ok = true; for (const c of pc) if (occ[c] !== 1) { ok = false; break; }
        if (!ok) continue;
        for (const c of pc) occ[c] = 2; used[j] = 1; chosen[j] = pc;
        if (rec(pos + 1)) return true;
        for (const c of pc) occ[c] = 1; used[j] = 0;
      }
    }
    return false;
  };
  return rec(0) ? chosen : null;
}

export interface DistHit { Q: number[]; comps: number; refill: number[][] }
export interface DistStats { lifts: number; skippedByArea: number }

/**
 * Exact R-dist test for one solution (k >= 5). Lifts exactly the piece sets Q with 2 <= |Q| <= 4 that
 * are connected, or have two components that pass the trade area filter (Lemma L4).
 */
export function rdistLocal(ctx: Ctx, s: Sol, mm = meetMasks(ctx, s), st: DistStats = { lifts: 0, skippedByArea: 0 }, only?: 1 | 2): DistHit | null {
  const k = ctx.k;
  const subsets: number[] = [];
  // all subsets of size 2..4 via nested loops
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
    subsets.push((1 << a) | (1 << b));
    for (let c = b + 1; c < k; c++) {
      subsets.push((1 << a) | (1 << b) | (1 << c));
      for (let d = c + 1; d < k; d++) subsets.push((1 << a) | (1 << b) | (1 << c) | (1 << d));
    }
  }
  for (const Q of subsets) {
    const comps = components(s.adj, Q);
    if (comps.length > 2 || (only && comps.length !== only)) continue;
    if (comps.length === 2 && !tradeAreaOk(ctx, comps[0], comps[1])) { st.skippedByArea++; continue; }
    st.lifts++;
    const r = allMoveRefill(ctx, s, mm, Q);
    if (r) return { Q: bits(Q), comps: comps.length, refill: r };
  }
  return null;
}

export const bits = (m: number) => { const o: number[] = []; for (let i = 0; i < 31; i++) if (m & (1 << i)) o.push(i); return o; };

/**
 * Two-block trade filter: some split of Q1 u Q2 into P1, P2 with P1 != Q1 and area(P1) = area(Q1),
 * where a single-piece side is never matched by a single piece (distinct shapes).
 */
export function tradeAreaOk(ctx: Ctx, Q1: number, Q2: number): boolean {
  const Q = Q1 | Q2, ps = bits(Q), a1 = bits(Q1).reduce((t, p) => t + ctx.size[p], 0);
  for (let sub = 1; sub < 1 << ps.length; sub++) {
    let P1 = 0, area = 0;
    ps.forEach((p, i) => { if (sub & (1 << i)) { P1 |= 1 << p; area += ctx.size[p]; } });
    if (P1 === Q1 || P1 === Q || area !== a1) continue;
    const P2 = Q & ~P1;
    if (popcount(P1) === 1 && popcount(Q1) === 1) continue;
    if (popcount(P2) === 1 && popcount(Q2) === 1) continue;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// R-sym, fast exact checker: centre sweep with closure (Theorem SY in lemmas-local.md)
// ---------------------------------------------------------------------------------------------

export interface SymHit { pieces: number[]; cells: number; fold: '2' | '3'; mapIndex: number }
export interface SymStats { maps: number; liveMaps: number; closedSets: number }

/**
 * For one rotation rho (a cell map), the pieces whose image stays on the board, and for each such
 * piece P the bitmask succ[P] of pieces meeting rho(P). A union U of pieces is rho-invariant iff
 * every P in U is live and succ[P] is a subset of U.
 */
export function rsymLocal(ctx: Ctx, s: Sol, st: SymStats = { maps: 0, liveMaps: 0, closedSets: 0 }, minPieces = 2): SymHit | null {
  const k = ctx.k, full = (1 << k) - 1;
  const maps: [Int16Array[], '2' | '3'][] = [[ctx.rot180, '2'], [ctx.rot120, '3']];
  const succ = new Int32Array(k);
  for (const [list, fold] of maps) for (let mi = 0; mi < list.length; mi++) {
    const rho = list[mi]; st.maps++;
    let live = 0;
    for (let p = 0; p < k; p++) {
      let m = 0, ok = true;
      for (const c of s.cells[p]) { const r = rho[c]; if (r < 0) { ok = false; break; } m |= 1 << s.own[r]; }
      if (ok) { live |= 1 << p; succ[p] = m; }
    }
    if (!live) continue;
    // prune pieces that reach a dead piece
    let changed = true;
    while (changed) { changed = false; for (let p = 0; p < k; p++) if ((live & (1 << p)) && (succ[p] & ~live)) { live &= ~(1 << p); changed = true; } }
    if (popcount(live) < minPieces) continue;
    st.liveMaps++;
    // closure of each live piece
    const cl: number[] = [];
    for (let p = 0; p < k; p++) if (live & (1 << p)) {
      let c = 1 << p, fr = c;
      while (fr) { const b = 31 - Math.clz32(fr & -fr); fr &= fr - 1; const nb = succ[b] & ~c; c |= nb; fr |= nb; }
      cl.push(c);
    }
    // all closed sets = unions of closures
    let fam = new Set<number>([0]);
    for (const c of new Set(cl)) { const add: number[] = []; for (const f of fam) add.push(f | c); for (const a of add) fam.add(a); }
    st.closedSets += fam.size;
    for (const U of fam) {
      const m = popcount(U);
      if (m < minPieces || U === full) continue;
      if (components(s.adj, U).length !== 1) continue;
      return { pieces: bits(U), cells: bits(U).reduce((t, p) => t + ctx.size[p], 0), fold, mapIndex: mi };
    }
  }
  return null;
}
