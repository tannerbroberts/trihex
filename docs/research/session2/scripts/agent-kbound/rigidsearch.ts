import { B4, CAT, pl } from './board.ts';
import { refill } from './rigid.ts';
import type { Shape } from './lib.ts';
// DFS over first-empty-cell; prune any partial tiling containing a <=3-piece swap involving the newly placed piece.
export function rigidSearch(mand: Shape[], opt: Shape[], opts: { nodeCap: number; k?: number; onSol: (s: [Shape, number[]][]) => boolean; shuffle?: boolean; maxM?: number }) {
  const pieces = [...mand, ...opt]; const isMand = pieces.map((_, i) => i < mand.length);
  const N = B4.cells.length; const order = [...Array(N).keys()];
  // placements by cell for each piece, anchored at the minimal index cell
  const byCell: [number, number[]][][] = Array.from({ length: N }, () => []);
  pieces.forEach((p, pi) => pl(p).forEach((c) => byCell[Math.min(...c)].push([pi, c])));
  if (opts.shuffle) for (const L of byCell) for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  const filled = new Uint8Array(N); const used = new Uint8Array(pieces.length);
  const placed: [number, number[]][] = []; let nodes = 0; let mandLeft = mand.reduce((a, s) => a + s.size, 0); let free = N;
  const maxM = opts.maxM ?? 3; const maxSize = Math.max(...pieces.map((p) => p.size));
  const swapWithNew = (): boolean => {
    const k = placed.length; const [np, nc] = placed[k - 1];
    for (let a = 0; a < k - 1; a++) {
      const sub = [placed[a], placed[k - 1]];
      if (refill(new Set([...placed[a][1], ...nc]), [pieces[placed[a][0]], pieces[np]], 2) >= 2) return true;
      if (maxM >= 3) for (let b = a + 1; b < k - 1; b++) {
        if (refill(new Set([...placed[a][1], ...placed[b][1], ...nc]), [pieces[placed[a][0]], pieces[placed[b][0]], pieces[np]], 2) >= 2) return true;
      }
    }
    return false;
  };
  let stop = false;
  const rec = () => {
    if (stop) return; if (++nodes > opts.nodeCap) { stop = true; return; }
    let cell = -1; for (let i = 0; i < N; i++) if (!filled[i]) { cell = i; break; }
    if (cell < 0) { if (mandLeft === 0 && (!opts.k || placed.length === opts.k) && opts.onSol(placed.map(([p, c]) => [pieces[p], c]))) stop = true; return; }
    if (mandLeft > free) return;
    if (opts.k) { const r = opts.k - placed.length; if (r <= 0 || free < 2 * r || free > maxSize * r) return; }
    for (const [pi, c] of byCell[cell]) {
      if (used[pi] || c.some((x) => filled[x])) continue;
      used[pi] = 1; c.forEach((x) => (filled[x] = 1)); placed.push([pi, c]); free -= c.length; if (isMand[pi]) mandLeft -= c.length;
      if (!swapWithNew()) rec();
      used[pi] = 0; c.forEach((x) => (filled[x] = 0)); placed.pop(); free += c.length; if (isMand[pi]) mandLeft += c.length;
      if (stop) return;
    }
  };
  rec(); return { nodes, stopped: stop };
}
