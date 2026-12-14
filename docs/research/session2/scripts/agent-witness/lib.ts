import { polyiamonds } from '/Users/tannerbrobers/dev/trihex/research/core/catalog.ts';
import { orientations, shapeKey, normalize } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import type { Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';

export const ROT = { rotate: true, flip: false };
const mod3 = (v: number) => ((v % 3) + 3) % 3;
export const isUp = (c: Cell) => mod3(c.x) === 1;
export const K = (x: number, y: number) => (x + 2048) * 4096 + (y + 2048);
export const KX = (k: number) => Math.floor(k / 4096) - 2048;
export const KY = (k: number) => (k % 4096) - 2048;

export interface OS { id: number; size: number; cells: Cell[]; key: string; mirror: number; imb: number; orients: Cell[][]; sym: number; name: string }

export function oneSided(maxSize: number, minSize = 2): OS[] {
  const free = polyiamonds(maxSize);
  const out: OS[] = [];
  const byKey = new Map<string, number>();
  for (let s = minSize; s <= maxSize; s++) {
    for (const f of free[s]) {
      const m = f.map((c) => ({ x: c.y, y: c.x }));
      for (const sh of [f, m]) {
        const key = shapeKey(sh, ROT);
        if (byKey.has(key)) continue;
        const or = orientations(sh, ROT);
        const imb = sh.reduce((a, c) => a + (isUp(c) ? 1 : -1), 0);
        const id = out.length; byKey.set(key, id);
        out.push({ id, size: s, cells: normalize(sh), key, mirror: -1, imb: Math.abs(imb), orients: or, sym: 6 / or.length, name: `${s}.${id}` });
      }
    }
  }
  for (const p of out) {
    const m = p.cells.map((c) => ({ x: c.y, y: c.x }));
    p.mirror = byKey.get(shapeKey(m, ROT))!;
  }
  return out;
}

/** Placement list of orientation o anchored so that its cell j sits on target cell t. Returns keys or null if type mismatch. */
export function anchor(or: Cell[], j: number, tx: number, ty: number): number[] | null {
  const a = or[j];
  if (mod3(a.x) !== mod3(tx)) return null;
  const dx = tx - a.x, dy = ty - a.y;
  return or.map((c) => K(c.x + dx, c.y + dy));
}

export interface WitnessOut { t1: number[][]; t2: number[][]; pieces: number[] }

/**
 * Interlocked witness search: two tilings T1,T2 of a common region by the same distinct pieces,
 * no shared placement, overlap graph connected. Grows both tilings from piece 0 fixed in T1.
 * Returns first witness or null. nodes counted in stats.
 */
export function interlocked(ps: OS[], stats = { nodes: 0 }, fixFirst = 0): WitnessOut | null {
  const m = ps.length;
  const occ = [new Map<number, number>(), new Map<number, number>()];
  const pl: (number[] | null)[][] = [new Array(m).fill(null), new Array(m).fill(null)];
  const rem = [ps.reduce((a, p) => a + p.size, 0), ps.reduce((a, p) => a + p.size, 0)];
  const sig = (a: number[]) => [...a].sort((x, y) => x - y).join(',');
  const place = (t: number, p: number, cells: number[]) => { for (const c of cells) occ[t].set(c, p); pl[t][p] = cells; rem[t] -= cells.length; };
  const unplace = (t: number, p: number) => { for (const c of pl[t][p]!) occ[t].delete(c); rem[t] += pl[t][p]!.length; pl[t][p] = null; };
  place(0, fixFirst, ps[fixFirst].orients[0].map((c) => K(c.x, c.y)));
  const rec = (): WitnessOut | null => {
    stats.nodes++;
    // D
    let d01 = 0, d10 = 0; const D: [number, number][] = [];
    for (const c of occ[0].keys()) if (!occ[1].has(c)) { D.push([c, 1]); d01++; }
    for (const c of occ[1].keys()) if (!occ[0].has(c)) { D.push([c, 0]); d10++; }
    if (D.length === 0) {
      if (rem[0] === 0 && rem[1] === 0) return { t1: pl[0] as number[][], t2: pl[1] as number[][], pieces: ps.map((p) => p.id) };
      return null;
    }
    if (rem[1] < d01 || rem[0] < d10) return null;
    let best: [number, number, number[]][] | null = null;
    for (const [c, t] of D) {
      const opts: [number, number, number[]][] = [];
      const cx = KX(c), cy = KY(c);
      for (let p = 0; p < m; p++) {
        if (pl[t][p]) continue;
        const other = pl[1 - t][p];
        const osig = other ? sig(other) : '';
        const seen = new Set<string>();
        for (const or of ps[p].orients) for (let j = 0; j < or.length; j++) {
          const cells = anchor(or, j, cx, cy);
          if (!cells) continue;
          if (cells.some((q) => occ[t].has(q))) continue;
          const s = sig(cells);
          if (s === osig || seen.has(s)) continue;
          seen.add(s);
          opts.push([t, p, cells]);
        }
      }
      if (!best || opts.length < best.length) { best = opts; if (opts.length === 0) return null; }
    }
    for (const [t, p, cells] of best!) {
      place(t, p, cells);
      const r = rec();
      if (r) return r;
      unplace(t, p);
    }
    return null;
  };
  return rec();
}

/** Can region (cell keys) be exactly tiled by the given pieces, each used once (rotation only)? */
export function tileable(region: number[], ps: OS[]): boolean {
  const R = new Set(region);
  const used = new Array(ps.length).fill(false);
  const occ = new Set<number>();
  const rec = (): boolean => {
    let lo = -1;
    for (const c of R) if (!occ.has(c) && (lo < 0 || KY(c) < KY(lo) || (KY(c) === KY(lo) && KX(c) < KX(lo)))) lo = c;
    if (lo < 0) return true;
    for (let p = 0; p < ps.length; p++) {
      if (used[p]) continue;
      for (const or of ps[p].orients) {
        // anchor min cell of orientation (normalized: first cell is min in (y,x))
        const cells = anchor(or, 0, KX(lo), KY(lo));
        if (!cells || cells.some((q) => !R.has(q) || occ.has(q))) continue;
        used[p] = true; cells.forEach((q) => occ.add(q));
        if (rec()) return true;
        used[p] = false; cells.forEach((q) => occ.delete(q));
      }
    }
    return false;
  };
  return rec();
}

/** Trading witness: C (largest) tileable by the other two. */
export function trading(ps: OS[]): boolean {
  const s = [...ps].sort((a, b) => b.size - a.size);
  if (s.length !== 3 || s[0].size !== s[1].size + s[2].size) return false;
  const C = s[0].orients[0].map((c) => K(c.x, c.y));
  return tileable(C, [s[1], s[2]]);
}
