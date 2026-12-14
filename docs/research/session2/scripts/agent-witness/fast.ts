import { K, type OS, type WitnessOut } from './lib.ts';
const mod3 = (v: number) => ((v % 3) + 3) % 3;
interface Opt { up: boolean; delta: Int32Array; par: number } // anchor-relative key deltas
const cache = new WeakMap<OS, Opt[]>();
function opts(p: OS): Opt[] { let o = cache.get(p); if (o) return o; o = [];
  p.orients.forEach((or, oi) => { for (let j = 0; j < or.length; j++) { const a = or[j];
    o!.push({ up: mod3(a.x) === 1, delta: Int32Array.from(or.map((c) => (c.x - a.x) * 4096 + (c.y - a.y))), par: oi }); } });
  cache.set(p, o); return o; }
const isUpKey = (k: number) => mod3(Math.floor(k / 4096) - 2048) === 1;
/** Same semantics as interlocked(), faster: numeric deltas, last-piece rule. */
export function interlocked2(ps: OS[], stats = { nodes: 0 }, cap = Infinity): WitnessOut | null | 'cap' {
  const m = ps.length; const O = ps.map(opts);
  const occ = [new Map<number, number>(), new Map<number, number>()];
  const pl: (number[] | null)[][] = [new Array(m).fill(null), new Array(m).fill(null)];
  const rem = [0, 0]; for (const p of ps) { rem[0] += p.size; rem[1] += p.size; }
  const left = [m, m];
  const place = (t: number, p: number, cells: number[]) => { for (const c of cells) occ[t].set(c, p); pl[t][p] = cells; rem[t] -= cells.length; left[t]--; };
  const unplace = (t: number, p: number) => { for (const c of pl[t][p]!) occ[t].delete(c); rem[t] += pl[t][p]!.length; pl[t][p] = null; left[t]++; };
  const o0 = ps[0].orients[0]; place(0, 0, o0.map((c) => K(c.x, c.y)));
  let capped = false;
  const rec = (): WitnessOut | null => {
    if (++stats.nodes > cap) { capped = true; return null; }
    const Dt: number[][] = [[], []];
    for (const c of occ[0].keys()) if (!occ[1].has(c)) Dt[1].push(c);
    for (const c of occ[1].keys()) if (!occ[0].has(c)) Dt[0].push(c);
    if (!Dt[0].length && !Dt[1].length) return rem[0] === 0 && rem[1] === 0 ? { t1: pl[0] as number[][], t2: pl[1] as number[][], pieces: ps.map((p) => p.id) } : null;
    if (rem[0] < Dt[0].length || rem[1] < Dt[1].length) return null;
    let best: [number, number, number[]][] | null = null;
    for (let t = 0; t < 2; t++) {
      const need = Dt[t]; if (!need.length) continue;
      const lastPiece = left[t] === 1; // that piece must cover every cell of need
      const needSet = lastPiece ? new Set(need) : null;
      for (const c of need) {
        const up = isUpKey(c); const cur: [number, number, number[]][] = [];
        for (let p = 0; p < m; p++) { if (pl[t][p]) continue; const other = pl[1 - t][p];
          for (const op of O[p]) { if (op.up !== up) continue;
            const cells = new Array<number>(op.delta.length); let ok = true; let same = other !== null; let cov = 0;
            for (let i = 0; i < op.delta.length; i++) { const q = c + op.delta[i]; if (occ[t].has(q)) { ok = false; break; } cells[i] = q;
              if (same && occ[1 - t].get(q) !== p) same = false; if (needSet && needSet.has(q)) cov++; }
            if (!ok || same) continue; if (needSet && cov !== needSet.size) continue;
            cur.push([t, p, cells]); }
        }
        if (!best || cur.length < best.length) { best = cur; if (!cur.length) return null; }
      }
    }
    for (const [t, p, cells] of best!) { place(t, p, cells); const r = rec(); if (r) return r; unplace(t, p); }
    return null;
  };
  const r = rec(); return capped ? 'cap' : r;
}
