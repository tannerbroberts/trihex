/**
 * Triangle lattice geometry.
 * A cell (unit triangle) is identified by 3× its centroid in lattice coords
 * (basis e1=(1,0), e2=(1/2, √3/2)). Up triangles have x≡y≡1 (mod 3), down ≡2.
 * Every board symmetry and every lattice translation is linear in these coords.
 */
export type Cell = { x: number; y: number };

export interface Board {
  n: number;
  cells: Cell[];
  index: Map<string, number>;
  neighbors: number[][];
}

export const cellKey = (c: Cell) => `${c.x},${c.y}`;
const mod3 = (v: number) => ((v % 3) + 3) % 3;
export const isUp = (c: Cell) => mod3(c.x) === 1;

/** Lattice-point vertices of a cell. */
export function vertices(c: Cell): [number, number][] {
  if (isUp(c)) {
    const i = (c.x - 1) / 3, j = (c.y - 1) / 3;
    return [[i, j], [i + 1, j], [i, j + 1]];
  }
  const i = (c.x - 2) / 3, j = (c.y - 2) / 3;
  return [[i + 1, j], [i + 1, j + 1], [i, j + 1]];
}

export function neighborCells(c: Cell): Cell[] {
  const { x, y } = c;
  return isUp(c)
    ? [{ x: x + 1, y: y + 1 }, { x: x - 2, y: y + 1 }, { x: x + 1, y: y - 2 }]
    : [{ x: x - 1, y: y - 1 }, { x: x + 2, y: y - 1 }, { x: x - 1, y: y + 2 }];
}

const inHex = (n: number, [px, py]: [number, number]) =>
  Math.abs(px) <= n && Math.abs(py) <= n && Math.abs(px + py) <= n;

export function makeBoard(n: number): Board {
  const cells: Cell[] = [];
  for (let y = -3 * n; y <= 3 * n; y++)
    for (let x = -3 * n; x <= 3 * n; x++) {
      const m = mod3(x);
      if (m === 0 || mod3(y) !== m) continue;
      const c = { x, y };
      if (vertices(c).every((v) => inHex(n, v))) cells.push(c);
    }
  // stable reading order: top row first, then left to right
  cells.sort((a, b) => b.y - a.y || a.x + a.y / 2 - (b.x + b.y / 2));
  const index = new Map(cells.map((c, i) => [cellKey(c), i]));
  const neighbors = cells.map((c) =>
    neighborCells(c).map((nc) => index.get(cellKey(nc))).filter((v): v is number => v !== undefined),
  );
  return { n, cells, index, neighbors };
}

const rot = (c: Cell): Cell => ({ x: -c.y, y: c.x + c.y });
const flip = (c: Cell): Cell => ({ x: c.y, y: c.x });
const rotK = (c: Cell, k: number) => { for (let i = 0; i < k; i++) c = rot(c); return c; };

/** 12 symmetries of the hexagon about the origin: 0..5 rotations by k·60°, 6..11 reflected then rotated. */
export const SYMS: ((c: Cell) => Cell)[] = [
  ...[0, 1, 2, 3, 4, 5].map((k) => (c: Cell) => rotK(c, k)),
  ...[0, 1, 2, 3, 4, 5].map((k) => (c: Cell) => rotK(flip(c), k)),
];

/** For each symmetry, perm[i] = index of the image of cell i. */
export function symPerms(board: Board): number[][] {
  return SYMS.map((s) => board.cells.map((c) => board.index.get(cellKey(s(c)))!));
}

const H = Math.sqrt(3) / 2;
/** Screen-space (y down) position of a lattice point, unit edge length. */
export const latticeToScreen = ([px, py]: [number, number]): [number, number] => [px + py / 2, -py * H];
export const trianglePoints = (c: Cell) => vertices(c).map(latticeToScreen);
export const centroidScreen = (c: Cell): [number, number] => latticeToScreen([c.x / 3, c.y / 3]);
