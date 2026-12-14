// Shared helpers for the u-bound study. Rotation-only, one-sided pieces, witness reading A.
import { type Cell, isUp } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { type MoveOpts, orientations, shapeKey, normalize } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { polyiamonds } from '/Users/tannerbrobers/dev/trihex/research/core/catalog.ts';

export const ROT: MoveOpts = { rotate: true, flip: false };
export const FLIP: MoveOpts = { rotate: true, flip: true };

export const K = (x: number, y: number) => (x + 2048) * 4096 + (y + 2048);
export const kc = (c: Cell) => K(c.x, c.y);
export const unk = (k: number): Cell => ({ x: Math.floor(k / 4096) - 2048, y: (k % 4096) - 2048 });

/** One-sided polyiamonds of sizes lo..hi, grouped by size. */
export function oneSided(lo: number, hi: number): Cell[][] {
  const free = polyiamonds(hi);
  const out: Cell[][] = [];
  for (let s = lo; s <= hi; s++) {
    const seen = new Set<string>();
    for (const f of free[s]) for (const o of orientations(f, FLIP)) {
      const k = shapeKey(o, ROT);
      if (!seen.has(k)) { seen.add(k); out.push(normalize(o)); }
    }
  }
  return out;
}

export const rkey = (cells: Cell[]) => shapeKey(cells, ROT);
export const mirror = (cells: Cell[]) => normalize(cells.map((c) => ({ x: c.y, y: c.x })));

interface Orient { cells: Cell[]; up: boolean[] }
const orientCache = new Map<string, Orient[]>();
export function orients(cells: Cell[]): Orient[] {
  const k = rkey(cells);
  let o = orientCache.get(k);
  if (!o) { o = orientations(cells, ROT).map((c) => ({ cells: c, up: c.map(isUp) })); orientCache.set(k, o); }
  return o;
}

/** Rigidity rho(P) = min over rotation+translation g with gP != P of |P \ gP|. */
export function rigidity(cells: Cell[]): number {
  const P = new Set(cells.map(kc));
  const n = cells.length;
  let best = n;
  for (const o of orients(cells)) {
    for (let i = 0; i < o.cells.length; i++) for (const c of cells) {
      if (isUp(c) !== o.up[i]) continue;
      const dx = c.x - o.cells[i].x, dy = c.y - o.cells[i].y;
      let ov = 0;
      for (const d of o.cells) if (P.has(K(d.x + dx, d.y + dy))) ov++;
      if (ov === n) continue; // identical cell set
      best = Math.min(best, n - ov);
    }
  }
  return best;
}

export type WitnessResult = { kind: 'full' | 'sub'; t1: number[][]; t2: number[][]; used: number } | null;

/**
 * Search for two tilings T1 != T2 of one region by the pieces `ps` (distinct shapes), with no shared
 * placement, every piece used in both (kind 'full'), or a proper subset (kind 'sub').
 * The region is grown from the symmetric difference, so this finds every witness whose
 * T1/T2 overlap graph is connected. Disconnected (trading) witnesses are handled by `dissects`.
 * Returns the first witness, or null. `nodeCap` guards runaway searches (throws).
 */
export function findWitness(ps: Cell[][], nodeCap = 5e7, collect?: (w: { t1: number[][]; t2: number[][] }) => boolean): WitnessResult {
  const m = ps.length, ALLM = (1 << m) - 1;
  const area = ps.map((p) => p.length);
  const total = area.reduce((s, v) => s + v, 0);
  const O = ps.map(orients);
  const map1 = new Map<number, number>(), map2 = new Map<number, number>();
  const pl1: (number[] | null)[] = Array(m).fill(null), pl2: (number[] | null)[] = Array(m).fill(null);
  let used1 = 0, used2 = 0, nodes = 0;
  const areaOf = (mask: number) => { let s = 0; for (let i = 0; i < m; i++) if (mask & (1 << i)) s += area[i]; return s; };
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
  let result: WitnessResult = null;

  function place(side: 1 | 2, q: number, cells: number[]) {
    const mp = side === 1 ? map1 : map2;
    for (const c of cells) mp.set(c, q);
    if (side === 1) { used1 |= 1 << q; pl1[q] = cells; } else { used2 |= 1 << q; pl2[q] = cells; }
  }
  function unplace(side: 1 | 2, q: number, cells: number[]) {
    const mp = side === 1 ? map1 : map2;
    for (const c of cells) mp.delete(c);
    if (side === 1) { used1 &= ~(1 << q); pl1[q] = null; } else { used2 &= ~(1 << q); pl2[q] = null; }
  }
  function cands(target: number, side: 1 | 2, limit: number): { side: 1 | 2; q: number; cells: number[] }[] | null {
    const usedS = side === 1 ? used1 : used2, mp = side === 1 ? map1 : map2, other = side === 1 ? pl2 : pl1;
    const t = unk(target), tUp = isUp(t);
    const out: { side: 1 | 2; q: number; cells: number[] }[] = [];
    for (let q = 0; q < m; q++) {
      if (usedS & (1 << q)) continue;
      const seen = new Set<string>();
      const os = other[q] ? new Set(other[q]!) : null;
      for (const o of O[q]) for (let i = 0; i < o.cells.length; i++) {
        if (o.up[i] !== tUp) continue;
        const dx = t.x - o.cells[i].x, dy = t.y - o.cells[i].y;
        const cells: number[] = [];
        let ok = true;
        for (const c of o.cells) { const k = K(c.x + dx, c.y + dy); if (mp.has(k)) { ok = false; break; } cells.push(k); }
        if (!ok) continue;
        if (os) { let moved = 0; for (const c of cells) if (!os.has(c)) moved++; if (moved === 0 || moved > total - area[q]) continue; }
        cells.sort((a, b) => a - b);
        const sk = cells.join(',');
        if (seen.has(sk)) continue;
        seen.add(sk);
        out.push({ side, q, cells });
        if (out.length >= limit) return null;
      }
    }
    return out;
  }
  function rec(): boolean {
    if (++nodes > nodeCap) throw new Error('nodeCap');
    let target = -1, side: 1 | 2 = 2, d12 = 0, d21 = 0;
    for (const c of map1.keys()) if (!map2.has(c)) { d12++; if (target < 0 || c < target) { target = c; side = 2; } }
    for (const c of map2.keys()) if (!map1.has(c)) { d21++; if (target < 0 || c < target) { target = c; side = 1; } }
    if (target < 0) {
      if (used1 === used2) {
        const t1 = pl1.filter((x): x is number[] => !!x), t2 = pl2.filter((x): x is number[] => !!x);
        const w = { kind: (used1 === ALLM ? 'full' : 'sub') as 'full' | 'sub', t1, t2, used: used1 };
        if (collect && w.kind === 'full') return collect(w);
        result = w; return true;
      }
      return false; // trading configuration: covered by `dissects`
    }
    // area prunes: uncovered parts must be fillable by the pieces still unused on that side
    if (d12 > areaOf(ALLM & ~used2) || d21 > areaOf(ALLM & ~used1)) return false;
    let union = map1.size; for (const c of map2.keys()) if (!map1.has(c)) union++;
    if (union > total) return false;
    // MRV: branch on the symmetric-difference cell with the fewest candidate placements
    let bestC: { side: 1 | 2; q: number; cells: number[] }[] | null = null;
    const tryCell = (cell: number, sd: 1 | 2) => {
      const cs = cands(cell, sd, bestC ? bestC.length : Infinity);
      if (cs && (!bestC || cs.length < bestC.length)) bestC = cs;
    };
    for (const c of map1.keys()) if (!map2.has(c)) { tryCell(c, 2); if (bestC && bestC.length === 0) return false; }
    for (const c of map2.keys()) if (!map1.has(c)) { tryCell(c, 1); if (bestC && bestC.length === 0) return false; }
    void target; void side;
    for (const { side: sd, q, cells } of bestC!) {
      place(sd, q, cells);
      const stop = rec();
      unplace(sd, q, cells);
      if (stop) return true;
    }
    return false;
  }
  // anchor: piece 0 in T1, orientation 0, normalized position (WLOG by moving the whole witness)
  place(1, 0, O[0][0].cells.map(kc).sort((a, b) => a - b));
  rec();
  return result;
}

/** Does {b, c} tile a rotated copy of a (rotation-only)? Then {a,b,c} trades between two copies of a. */
export function dissects(a: Cell[], b: Cell[], c: Cell[]): boolean {
  if (a.length !== b.length + c.length) return false;
  const A = new Set(a.map(kc));
  const ck = rkey(c);
  for (const o of orients(b)) for (let i = 0; i < o.cells.length; i++) {
    const t = a[0];
    // place b so that some cell of b covers... simpler: try all anchors over cells of a
    for (const tc of a) {
      if (isUp(tc) !== o.up[i]) continue;
      const dx = tc.x - o.cells[i].x, dy = tc.y - o.cells[i].y;
      const B = o.cells.map((d) => K(d.x + dx, d.y + dy));
      if (!B.every((k) => A.has(k))) continue;
      const Bs = new Set(B);
      const rest = [...A].filter((k) => !Bs.has(k)).map(unk);
      if (rkey(rest) === ck && connected(rest)) return true;
    }
    void t;
  }
  return false;
}

export function connected(cells: Cell[]): boolean {
  if (cells.length === 0) return true;
  const S = new Set(cells.map(kc));
  const seen = new Set<number>([kc(cells[0])]);
  const st = [cells[0]];
  while (st.length) {
    const c = st.pop()!;
    const nb = isUp(c) ? [[1, 1], [-2, 1], [1, -2]] : [[-1, -1], [2, -1], [-1, 2]];
    for (const [ax, ay] of nb) { const k = K(c.x + ax, c.y + ay); if (S.has(k) && !seen.has(k)) { seen.add(k); st.push(unk(k)); } }
  }
  return seen.size === cells.length;
}

/** Full validity of a set of distinct one-sided pieces under rule A: no witness among <=3 pieces. */
export function witnessAmong(ps: Cell[][], opts: { nodeCap?: number; rigidSkip?: boolean } = {}):
  { ok: boolean; bad?: number[]; why?: string; skipped: number; searched: number } {
  const n = ps.length;
  const rho = ps.map(rigidity);
  let skipped = 0, searched = 0;
  const idx = [...Array(n).keys()];
  // pairs
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    // L-rigid: a piece that must move but cannot uncover more than the partner area
    if (opts.rigidSkip !== false && (rho[i] > ps[j].length || rho[j] > ps[i].length)) { skipped++; continue; }
    searched++;
    // anchor on the less rigid piece is irrelevant for completeness; anchor on i
    if (findWitness([ps[i], ps[j]], opts.nodeCap)) return { ok: false, bad: [i, j], why: 'pair', skipped, searched };
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let l = j + 1; l < n; l++) {
    const tr = [i, j, l];
    const T = tr.map((t) => ps[t]);
    for (let a = 0; a < 3; a++) if (dissects(T[a], T[(a + 1) % 3], T[(a + 2) % 3])) return { ok: false, bad: tr, why: 'dissection', skipped, searched };
    if (opts.rigidSkip !== false && tr.some((t) => rho[t] > tr.filter((s) => s !== t).reduce((s, v) => s + ps[v].length, 0))) { skipped++; continue; }
    searched++;
    const w = findWitness(T, opts.nodeCap);
    if (w) return { ok: false, bad: tr, why: 'triple-' + w.kind, skipped, searched };
  }
  void idx;
  return { ok: true, skipped, searched };
}
