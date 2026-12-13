export type Verdict = 'pass' | 'fail' | 'open';
export type RuleCResult = { verdict: 'pass' } | { verdict: 'fail'; a: number; b: number; region: number[] };

/** Cells of each placed piece in a tiling, keyed by label. */
function pieces(sol: Int16Array): Map<number, number[]> {
  const m = new Map<number, number[]>();
  sol.forEach((v, i) => { const p = m.get(v); if (p) p.push(i); else m.set(v, [i]); });
  return m;
}

/**
 * Overlap-graph components of two tilings: link piece p of `a` and piece q of `b` when they share a
 * cell. Each component is a minimal region that is a union of pieces in both. Returns the regions
 * whose two fillings differ.
 */
function differingRegions(a: Int16Array, b: Int16Array): number[][] {
  const N = a.length;
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r; };
  const add = (x: string) => { if (!parent.has(x)) parent.set(x, x); };
  for (let i = 0; i < N; i++) {
    const p = `a${a[i]}`, q = `b${b[i]}`;
    add(p); add(q);
    const rp = find(p), rq = find(q);
    if (rp !== rq) parent.set(rp, rq);
  }
  const regions = new Map<string, number[]>();
  for (let i = 0; i < N; i++) {
    const r = find(`a${a[i]}`);
    const cells = regions.get(r);
    if (cells) cells.push(i); else regions.set(r, [i]);
  }
  // a region is filled identically iff it is one piece in each tiling
  return [...regions.values()].filter((cells) => {
    const pa = new Set(cells.map((i) => a[i])), pb = new Set(cells.map((i) => b[i]));
    return !(pa.size === 1 && pb.size === 1);
  });
}

/**
 * Rule C: no two distinct raw solutions may agree on a proper sub-region (a union of pieces in both)
 * while filling it differently. Equivalently every pair's overlap graph is connected.
 */
export function ruleC(solutions: Int16Array[]): RuleCResult {
  const report = (a: number, b: number): RuleCResult | null => {
    const regions = differingRegions(solutions[a], solutions[b]);
    if (regions.length === 1 && regions[0].length === solutions[a].length) return null;
    regions.sort((x, y) => x.length - y.length);
    return { verdict: 'fail', a, b, region: regions[0] };
  };
  // fast pre-pass: a placement used by two solutions fails at once
  const seen = new Map<string, number>();
  for (let s = 0; s < solutions.length; s++)
    for (const cells of pieces(solutions[s]).values()) {
      const k = cells.join(',');
      const t = seen.get(k);
      if (t !== undefined && t !== s) { const r = report(t, s); if (r) return r; }
      else seen.set(k, s);
    }
  for (let a = 0; a < solutions.length; a++)
    for (let b = a + 1; b < solutions.length; b++) { const r = report(a, b); if (r) return r; }
  return { verdict: 'pass' };
}
