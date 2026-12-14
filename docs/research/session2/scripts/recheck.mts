import { makeBoard, type Cell } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
import { solve } from '/Users/tannerbrobers/dev/trihex/src/core/solver.ts';
import { orientations } from '/Users/tannerbrobers/dev/trihex/src/core/pieces.ts';
const B = makeBoard(4); const MV = { rotate: true, flip: false };
const sets = await (await fetch('http://localhost:5173/api/sets')).json();
for (const s of sets.filter((s: any) => s.name.startsWith('Session 2'))) {
  const ps = s.pieces; const k = ps.length;
  const sols: Int16Array[] = [];
  for (const e of solve(B, ps, { moves: MV, symmetryBreak: false })) { if (e.t === 'solution') sols.push(Int16Array.from(e.assign)); if (sols.length >= 3000) break; }
  // distance
  const sig = sols.map((a) => { const g: number[][] = ps.map(() => []); a.forEach((p, i) => g[p].push(i)); return g.map((x) => x.join(',')); });
  const hist: Record<number, number> = {};
  for (let a = 0; a < sig.length; a++) for (let b = a + 1; b < sig.length; b++) { let d = 0; for (let i = 0; i < k; i++) if (sig[a][i] !== sig[b][i]) d++; if (d < k) hist[d] = (hist[d] ?? 0) + 1; }
  // symmetric connected unions of 2..k-1 pieces, per solution
  let solsWithSym = 0, example = '';
  const adjOf = (a: Int16Array) => { const adj = ps.map(() => new Set<number>()); B.cells.forEach((c, i) => B.neighbors[i].forEach((j: number) => { if (a[i] !== a[j]) adj[a[i]].add(a[j]); })); return adj; };
  for (const a of sols) {
    const adj = adjOf(a); const cellsOf: Cell[][] = ps.map(() => []); a.forEach((p, i) => cellsOf[p].push(B.cells[i]));
    let found = '';
    // grow connected subsets (BFS over subsets via bitmask)
    const seen = new Set<number>(); let frontier: number[] = ps.map((_: any, i: number) => 1 << i);
    while (frontier.length && !found) {
      const next: number[] = [];
      for (const m of frontier) for (let i = 0; i < k && !found; i++) if (m & (1 << i)) for (const j of adj[i]) {
        const m2 = m | (1 << j); if (m2 === m || seen.has(m2)) continue; seen.add(m2);
        const cnt = m2.toString(2).replace(/0/g, '').length; if (cnt >= k) continue;
        const R: Cell[] = []; for (let t = 0; t < k; t++) if (m2 & (1 << t)) R.push(...cellsOf[t]);
        const o = orientations(R, MV).length; if (o < 6) { found = `${cnt} pieces, ${R.length} cells, ${6 / o}-fold`; break; }
        next.push(m2);
      }
      frontier = next;
    }
    if (found) { solsWithSym++; example ||= found; }
  }
  const minD = Math.min(...Object.keys(hist).map(Number));
  console.log(`${s.name}\n  raw ${sols.length}${sols.length >= 3000 ? '+' : ''}, min distance ${minD}, pairs at d=4: ${hist[4] ?? 0}, d≤4 total: ${[1,2,3,4].reduce((t, d) => t + (hist[d] ?? 0), 0)}\n  solutions with a rotationally symmetric multi-piece region: ${solsWithSym}/${sols.length} (e.g. ${example || '-'})`);
}
