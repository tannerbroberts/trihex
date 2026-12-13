import { type Cell, cellKey, neighborCells } from '../../src/core/geometry.ts';
import { normalize, shapeKey } from '../../src/core/pieces.ts';
import { ALL } from './sets.ts';

/** Free polyiamonds by size: entry s lists canonical cells of each shape of s triangles. */
export function polyiamonds(maxSize: number): Cell[][][] {
  const out: Cell[][][] = [[]];
  if (maxSize >= 1) out.push([normalize([{ x: 1, y: 1 }])]);
  for (let s = 2; s <= maxSize; s++) {
    const seen = new Map<string, Cell[]>();
    for (const shape of out[s - 1]) {
      const have = new Set(shape.map(cellKey));
      for (const c of shape)
        for (const nb of neighborCells(c)) {
          if (have.has(cellKey(nb))) continue;
          const grown = [...shape, nb];
          const k = shapeKey(grown, ALL);
          if (!seen.has(k)) seen.set(k, normalize(grown));
        }
    }
    out.push([...seen.values()]);
  }
  return out;
}
