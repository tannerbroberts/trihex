import { type Cell, cellKey, neighborCells, isUp } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { orientations, shapeKey, normalize, type MoveOpts } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
import { polyiamonds } from '/Users/tannerbrobers/dev/trihex/research/core/catalog.ts';
export const ROT: MoveOpts = { rotate: true, flip: false };
export interface Shape { id: number; size: number; name: string; cells: Cell[]; key: string; orients: Cell[][]; imb: number; mirrorId: number; rotSym: number; achiral: boolean }
const flipC = (c: Cell): Cell => ({ x: c.y, y: c.x });
export function catalog(maxSize: number): Shape[] {
  const free = polyiamonds(maxSize);
  const out: Shape[] = [];
  const byKey = new Map<string, number>();
  for (let s = 2; s <= maxSize; s++) {
    let fi = 0;
    for (const f of free[s]) {
      const variants = [normalize(f), normalize(f.map(flipC))];
      const k0 = shapeKey(variants[0], ROT), k1 = shapeKey(variants[1], ROT);
      const keys = k0 === k1 ? [k0] : [k0, k1].sort();
      keys.forEach((k, j) => {
        const cells = k === k0 ? variants[0] : variants[1];
        const orients = orientations(cells, ROT);
        const imb = cells.reduce((a, c) => a + (isUp(c) ? 1 : -1), 0);
        const id = out.length;
        out.push({ id, size: s, name: `${s}.${fi}${keys.length > 1 ? (j ? 'b' : 'a') : ''}`, cells, key: k, orients, imb, mirrorId: -1, rotSym: 6 / orients.length, achiral: keys.length === 1 });
        byKey.set(k, id);
      });
      fi++;
    }
  }
  for (const sh of out) sh.mirrorId = byKey.get(shapeKey(sh.cells.map(flipC), ROT))!;
  return out;
}
// integer encoding
export const enc = (x: number, y: number) => (x + 4096) * 8192 + (y + 4096);
export const dx = (k: number) => Math.floor(k / 8192) - 4096;
export const dy = (k: number) => (k % 8192) - 4096;
export function nbrs(k: number): number[] { return neighborCells({ x: dx(k), y: dy(k) }).map((c) => enc(c.x, c.y)); }
// oriented shapes as offset arrays relative to min cell in (y,x) order
export interface OShape { offs: [number, number][]; up: boolean } // sorted by (y,x); first = (0,0)
export function oshapes(sh: Shape): OShape[] {
  return sh.orients.map((o) => {
    const s = [...o].sort((a, b) => a.y - b.y || a.x - b.x);
    return { offs: s.map((c) => [c.x - s[0].x, c.y - s[0].y] as [number, number]), up: isUp(s[0]) };
  });
}
const cmp = (a: number, b: number) => { const ya = dy(a), yb = dy(b); return ya - yb || dx(a) - dx(b); };
/** count tilings of region (set of encoded cells) by multiset pieces (each used exactly once); stop at cap */
export function countTilings(region: Set<number>, pieces: OShape[][], cap = 2, collect?: number[][][]): number {
  const cells = [...region].sort(cmp);
  const used = new Array(pieces.length).fill(false);
  const filled = new Set<number>();
  const cur: number[][] = pieces.map(() => []);
  let count = 0;
  const rec = (start: number) => {
    if (count >= cap) return;
    let i = start; while (i < cells.length && filled.has(cells[i])) i++;
    if (i === cells.length) { count++; if (collect) collect.push(cur.map((x) => [...x])); return; }
    const c = cells[i]; const cx = dx(c), cy = dy(c); const cu = ((cx % 3) + 3) % 3 === 1;
    for (let p = 0; p < pieces.length; p++) {
      if (used[p]) continue;
      for (const o of pieces[p]) {
        if (o.up !== cu) continue;
        const ks: number[] = []; let ok = true;
        for (const [ox, oy] of o.offs) { const k = enc(cx + ox, cy + oy); if (!region.has(k) || filled.has(k)) { ok = false; break; } ks.push(k); }
        if (!ok) continue;
        used[p] = true; cur[p] = ks; for (const k of ks) filled.add(k);
        rec(i + 1);
        used[p] = false; for (const k of ks) filled.delete(k);
        if (count >= cap) return;
      }
    }
  };
  rec(0);
  return count;
}
/** all placements (as encoded cell arrays) of oriented shapes of sh that touch (edge-adjacent) `union` and don't overlap it */
export function touchingPlacements(union: Set<number>, os: OShape[]): number[][] {
  const out: number[][] = []; const seen = new Set<string>();
  const front = new Set<number>();
  for (const u of union) for (const n of nbrs(u)) if (!union.has(n)) front.add(n);
  for (const o of os) for (const f of front) {
    const fx = dx(f), fy = dy(f);
    for (const [ax, ay] of o.offs) {
      const tx = fx - ax, ty = fy - ay;
      const m = o.up ? 1 : 2; if (((tx % 3) + 3) % 3 !== m || ((ty % 3) + 3) % 3 !== m) continue;
      const ks = o.offs.map(([ox, oy]) => enc(tx + ox, ty + oy));
      if (ks.some((k) => union.has(k))) continue;
      const s = [...ks].sort((a, b) => a - b).join(',');
      if (seen.has(s)) continue; seen.add(s); out.push(ks);
    }
  }
  return out;
}
export function basePlacement(os: OShape[]): number[] { const m = os[0].up ? 1 : 2; return os[0].offs.map(([x, y]) => enc(x + m, y + m)); }
