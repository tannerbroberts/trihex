// Generates printable STLs for a trihex piece set: one file per piece, a
// "solved" plate with every piece in place (prints in one go), and a tray.
//
//   npx tsx print/make-stl.mts [set.json] [outDir]
//
// Pieces: flat top with a 45° chamfer on the outer edges, printed top-down. Bottom: every triangle-grid line under the piece is a 45°
// V-groove (outer edges become a chamfer), so the bottom shows the grid and
// the two faces differ. Tray: hex well with matching V-ridges on its floor, so
// pieces only sit flat bottom-down and click onto the grid.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Module from "manifold-3d";
import { makeBoard, vertices, type Cell } from "../src/core/geometry.ts";

// ---- parameters (mm) ------------------------------------------------------
const P = {
  side: 20, // triangle edge; the board is 8*side across the corners
  thick: 6, // piece thickness
  groove: 1.2, // depth of the bottom V-grooves/chamfer (45°)
  tol: 0.15, // inset of every outer piece edge (gap between pieces = 2*tol)
  ridgeClear: 0.35, // tray ridges are this much shorter than the grooves
  floor: 2, // tray floor under the ridges
  wall: 3, // tray wall thickness
  wallClear: 0.3, // gap between the board outline and the tray wall
  wallUp: 3.5, // wall height above the floor top (pieces stick out above it)
  plateGap: 0, // extra spread between pieces on the solved plate
};

const here = dirname(fileURLToPath(import.meta.url));
const setPath = resolve(process.argv[2] ?? join(here, "../docs/research/session2/round3/scripts/k1617/sets/k16-u16-256.json"));
const outDir = resolve(process.argv[3] ?? join(here, "k16-u16"));
mkdirSync(outDir, { recursive: true });

const raw = JSON.parse(readFileSync(setPath, "utf8"));
const pieceCells: [number, number][][] = (raw.cells ?? raw.pieces?.map((p: any) => p.cells.map((c: any) => [c.x, c.y])) ?? raw) as any;
if (!Array.isArray(pieceCells) || !Array.isArray(pieceCells[0]?.[0])) throw new Error(`no piece cells found in ${setPath}`);

const wasm = await Module();
wasm.setup();
const { Manifold, CrossSection } = wasm;

const H = Math.sqrt(3) / 2;
// lattice -> mm, y up (mirror of the screen's y-down so the print reads like the app)
const L = ([i, j]: [number, number]): [number, number] => [(i + j / 2) * P.side, j * H * P.side];
const tri = (c: Cell) => vertices(c).map(L) as [number, number][];

const ccw = (pts: [number, number][]) => {
  const a = pts.reduce((s, p, k) => { const q = pts[(k + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  return a < 0 ? [...pts].reverse() : pts;
};
const outline = (cells: Cell[]) => CrossSection.union(cells.map((c) => new CrossSection([ccw(tri(c))])));

// One grid triangle: flat top, bottom shrunk by the groove depth (45° walls).
function cellSolid(c: Cell) {
  const t = tri(c);
  const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
  const r = P.side / (2 * Math.sqrt(3)); // inradius
  const k = (r - P.groove) / r;
  const pts: [number, number, number][] = [];
  for (const [x, y] of t) {
    pts.push([cx + (x - cx) * k, cy + (y - cy) * k, 0]);
    pts.push([x, y, P.groove]);
    pts.push([x, y, P.thick]);
  }
  return Manifold.hull(pts);
}

// Top: a 45° chamfer of the same depth on the outer edges only (mirror of the
// bottom profile), cut by sweeping an inverted cone along each outline edge.
function topCut(cells: Cell[]) {
  const z0 = P.thick - P.groove, z1 = P.thick + 1, R = z1 - z0, seg = 32;
  const cuts: any[] = [];
  for (const poly of outline(cells).toPolygons()) poly.forEach((a: [number, number], k: number) => {
    const b = poly[(k + 1) % poly.length];
    const pts: [number, number, number][] = [];
    for (const [x, y] of [a, b]) {
      pts.push([x, y, z0]);
      for (let q = 0; q < seg; q++) pts.push([x + R * Math.cos((2 * Math.PI * q) / seg), y + R * Math.sin((2 * Math.PI * q) / seg), z1]);
    }
    cuts.push(Manifold.hull(pts));
  });
  return Manifold.union(cuts);
}

function pieceSolid(cells: Cell[]) {
  const body = Manifold.union(cells.map(cellSolid));
  const clip = outline(cells).offset(-P.tol, "Miter").extrude(P.thick + 1).translate([0, 0, -0.5]);
  return body.intersect(clip).subtract(topCut(cells));
}
// Print orientation: flat top on the bed (turned over about the x axis).
const forPrint = (m: any) => { const r = m.rotate([180, 0, 0]); return r.translate([0, 0, -r.boundingBox().min[2]]); };

// ---- STL ------------------------------------------------------------------
function stl(m: any, name: string) {
  const mesh = m.getMesh();
  const { vertProperties: v, triVerts: t, numProp: np } = mesh;
  const nTri = t.length / 3;
  const buf = Buffer.alloc(84 + nTri * 50);
  buf.write(`trihex ${name}`.slice(0, 79), 0, "ascii");
  buf.writeUInt32LE(nTri, 80);
  let o = 84;
  for (let f = 0; f < nTri; f++) {
    const p = [0, 1, 2].map((k) => [v[t[3 * f + k] * np], v[t[3 * f + k] * np + 1], v[t[3 * f + k] * np + 2]]);
    const u = p[1].map((x, d) => x - p[0][d]), w = p[2].map((x, d) => x - p[0][d]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    for (const x of n) { buf.writeFloatLE(x / len, o); o += 4; }
    for (const q of p) for (const x of q) { buf.writeFloatLE(x, o); o += 4; }
    buf.writeUInt16LE(0, o); o += 2;
  }
  writeFileSync(join(outDir, name), buf);
  return nTri;
}

const check = (m: any, what: string) => {
  if (m.status() !== "NoError") throw new Error(`${what}: ${m.status()}`);
  if (m.genus() !== 0) console.warn(`  note: ${what} has genus ${m.genus()} (a hole through it)`);
};

// ---- pieces ---------------------------------------------------------------
const board = makeBoard(4);
const boardKeys = new Set(board.cells.map((c) => `${c.x},${c.y}`));
const pieces = pieceCells.map((cs) => cs.map(([x, y]) => ({ x, y })));
const used = new Set<string>();
for (const cs of pieces) for (const c of cs) {
  const k = `${c.x},${c.y}`;
  if (!boardKeys.has(k) || used.has(k)) throw new Error(`cell ${k} off-board or reused`);
  used.add(k);
}
if (used.size !== board.cells.length) throw new Error(`pieces cover ${used.size}/${board.cells.length} cells`);

const placed: any[] = [];
const manifest: string[] = [];
pieces.forEach((cs, idx) => {
  const m = pieceSolid(cs);
  check(m, `piece ${idx + 1}`);
  placed.push(m);
  // own file: centered on its bounding box, sitting on z=0
  const f = forPrint(m), b = f.boundingBox();
  const local = f.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, 0]);
  const name = `piece-${String(idx + 1).padStart(2, "0")}-${cs.length}cells.stl`;
  const nt = stl(local, name);
  manifest.push(`${name}\t${cs.length} cells\tvol ${(m.volume() / 1000).toFixed(2)} cm³\t${nt} tris`);
});

// solved plate: all pieces in place, separated by 2*tol (+plateGap)
const plate = forPrint(Manifold.compose(placed));
stl(plate, "plate-solved-all-16.stl");

// ---- tray -----------------------------------------------------------------
const hex = outline(board.cells);
const fz = P.floor;
const hr = P.groove - P.ridgeClear;
const ridges: any[] = [];
{
  // every lattice line in the 3 directions, long enough to cross the board
  const dirs: [number, number][] = [[1, 0], [0, 1], [-1, 1]];
  for (const [di, dj] of dirs) for (let c = -12; c <= 12; c++) {
    const a: [number, number] = di === 1 ? [-12, c] : dj === 1 && di === 0 ? [c, -12] : [c + 12, -12];
    const b: [number, number] = [a[0] + di * 24, a[1] + dj * 24];
    const A = L(a), B = L(b);
    const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
    const nx = (-dy / len) * hr, ny = (dx / len) * hr;
    const pts: [number, number, number][] = [];
    for (const [x, y] of [A, B]) pts.push([x + nx, y + ny, fz - 0.01], [x - nx, y - ny, fz - 0.01], [x, y, fz + hr]);
    ridges.push(Manifold.hull(pts));
  }
}
const ridgeSet = Manifold.union(ridges).intersect(hex.extrude(fz + P.groove + 1));
const inner = hex.offset(P.wallClear, "Miter");
const outer = inner.offset(P.wall, "Round", 2, 48);
const tray = Manifold.union([
  outer.extrude(fz + P.wallUp).subtract(inner.extrude(10).translate([0, 0, fz])),
  ridgeSet,
]);
check(tray, "tray");
stl(tray, "tray.stl");

const tb = tray.boundingBox();
writeFileSync(join(outDir, "README.txt"), [
  `trihex print files — generated by print/make-stl.mts from ${setPath.split("/").slice(-1)[0]}`,
  `params: ${JSON.stringify(P)}`,
  `tray footprint: ${(tb.max[0] - tb.min[0]).toFixed(1)} x ${(tb.max[1] - tb.min[1]).toFixed(1)} mm`,
  ``,
  ...manifest,
].join("\n") + "\n");
console.log(`wrote ${pieces.length} pieces + plate + tray to ${outDir}`);
console.log(`tray ${(tb.max[0] - tb.min[0]).toFixed(1)} x ${(tb.max[1] - tb.min[1]).toFixed(1)} x ${(tb.max[2] - tb.min[2]).toFixed(1)} mm`);
console.log(manifest.join("\n"));
