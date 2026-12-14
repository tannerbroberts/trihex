// Per saved Session 2 set: every symmetric connected union in every solution, by piece count m, fold, and pieces fixed by the rotation (Lemma SD distance m - fixed).
import { readFileSync } from 'node:fs';
import { makeCtx, rawSolutions, solData } from './lib.ts';
import { rsymAll } from './ref.ts';
const sets = JSON.parse(readFileSync(new URL('./sets.json', import.meta.url), 'utf8'));
const rot = (p: number[], c: number[], f: number) => { let [x, y] = [p[0] - c[0], p[1] - c[1]]; const t = 6 / f; for (let i = 0; i < t; i++) [x, y] = [-y, x + y]; return [x + c[0], y + c[1]]; };
for (const set of sets) {
  const ctx = makeCtx(4, set.pieces.map((p: any) => p.cells));
  const sols = rawSolutions(ctx).map((o) => solData(ctx, o));
  const hist: Record<string, number> = {}; let solsHit = 0; let minM = 99;
  for (const s of sols) {
    const all = rsymAll(ctx, s); if (!all.length) continue; solsHit++;
    for (const u of all) {
      const idx = [...Array(ctx.k).keys()].filter((i) => (u.mask >> i) & 1);
      const pts = idx.flatMap((i) => s.cells[i].map((c) => ctx.B.cells[c]).map((c: any) => [c.x, c.y]));
      const cen = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
      let fixed = 0;
      for (const i of idx) { const P = s.cells[i].map((c) => ctx.B.cells[c]).map((c: any) => [c.x, c.y]); const K = new Set(P.map((p) => p.join())); if (P.every((p) => K.has(rot(p, cen, u.fold).map((v) => Math.round(v * 1e6) / 1e6).join()))) fixed++; }
      minM = Math.min(minM, u.pieces);
      const key = `m${u.pieces} f${u.fold} fixed${fixed} d${u.pieces - fixed}`; hist[key] = (hist[key] ?? 0) + 1;
    }
  }
  console.log(set.name, `k=${ctx.k} raw=${sols.length} solsWithSym=${solsHit} minPieces=${minM}`, JSON.stringify(Object.fromEntries(Object.entries(hist).sort())));
}
