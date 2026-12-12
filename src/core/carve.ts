import type { Board } from './geometry.ts';
import type { Piece } from './pieces.ts';
import { type Rng, pick, randInt } from './rng.ts';

export interface CarveBounds { min: number; max: number }

/**
 * Cut the board into pieces by random walks. Each piece gets a target size in [min,max];
 * the walk steps to a random free neighbour, and when stuck jumps back to any cell of the
 * piece that still has free neighbours. Remnants below `min` are merged into the smallest
 * adjacent carved piece. Cells already assigned in `preset` (manual pieces) are left alone.
 */
export function carve(board: Board, bounds: CarveBounds, rng: Rng, preset?: Int16Array): Piece[] {
  const N = board.cells.length;
  const owner = preset ? Int16Array.from(preset) : new Int16Array(N).fill(-1);
  const presetIds = new Set<number>([...owner].filter((v) => v >= 0));
  let nextId = presetIds.size ? Math.max(...presetIds) + 1 : 0;
  const freeNbrs = (i: number) => board.neighbors[i].filter((n) => owner[n] < 0);

  for (;;) {
    const free = [...owner.keys()].filter((i) => owner[i] < 0);
    if (!free.length) break;
    // start where the walk is most cornered, so we don't strand single cells
    const minDeg = Math.min(...free.map((i) => freeNbrs(i).length));
    let cur = pick(rng, free.filter((i) => freeNbrs(i).length === minDeg));
    const id = nextId++;
    const target = randInt(rng, bounds.min, bounds.max);
    const cells = [cur];
    owner[cur] = id;
    while (cells.length < target) {
      const opts = freeNbrs(cur);
      if (!opts.length) {
        const frontier = cells.filter((c) => freeNbrs(c).length);
        if (!frontier.length) break;
        cur = pick(rng, frontier);
        continue;
      }
      cur = pick(rng, opts);
      owner[cur] = id;
      cells.push(cur);
    }
  }

  // merge undersized carved remnants
  const size = new Map<number, number>();
  owner.forEach((v) => size.set(v, (size.get(v) ?? 0) + 1));
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, s] of [...size].sort((a, b) => a[1] - b[1])) {
      if (presetIds.has(id) || s >= bounds.min) continue;
      const adj = new Set<number>();
      owner.forEach((v, i) => { if (v === id) for (const n of board.neighbors[i]) if (owner[n] !== id && !presetIds.has(owner[n])) adj.add(owner[n]); });
      if (!adj.size) continue;
      const into = [...adj].sort((a, b) => size.get(a)! - size.get(b)!)[0];
      owner.forEach((v, i) => { if (v === id) owner[i] = into; });
      size.set(into, size.get(into)! + s);
      size.delete(id);
      changed = true;
      break;
    }
  }

  const byId = new Map<number, Piece>();
  owner.forEach((v, i) => {
    if (!byId.has(v)) byId.set(v, { id: v, cells: [] });
    byId.get(v)!.cells.push(board.cells[i]);
  });
  // renumber carved ids densely after presets
  const out = [...byId.values()].sort((a, b) => a.id - b.id);
  let k = presetIds.size ? Math.max(...presetIds) + 1 : 0;
  for (const p of out) if (!presetIds.has(p.id)) p.id = k++;
  return out;
}
