// Regions used in designs: H_4, H_2 (centre), ring thirds Q0..Q2, sectors.
import { makeBoard, type Cell, cellKey, centroidScreen } from '/Users/tannerbrobers/dev/trihex/src/core/geometry.ts';
export const H4 = makeBoard(4);
export const H2keys = new Set(makeBoard(2).cells.map(cellKey));
const ang = (c: Cell) => { const [x, y] = centroidScreen(c); let a = Math.atan2(-y, x) * 180 / Math.PI; if (a < 0) a += 360; return a; };
export function ringThird(j: number, theta0 = 0): Cell[] {
  return H4.cells.filter((c) => !H2keys.has(cellKey(c))).filter((c) => { const a = (ang(c) - theta0 - 120 * j + 720) % 360; return a < 120; });
}
export const H2 = H4.cells.filter((c) => H2keys.has(cellKey(c)));
export function sector(j: number, theta0 = 0, width = 60): Cell[] {
  return H4.cells.filter((c) => { const a = (ang(c) - theta0 - width * j + 720) % 360; return a < width; });
}
