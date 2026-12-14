// Printable sheet of every solution of a piece set (one per rotation class),
// numbered, pieces white with uniform black borders.
//
//   npx tsx print/solutions-sheet.mts [set.json] [out.html]
//   then print to PDF (see print/README or the command in the console output)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeBoard, vertices, cellKey, type Cell } from "../src/core/geometry.ts";
import { solve } from "../src/core/solver.ts";

const here = dirname(fileURLToPath(import.meta.url));
const setPath = resolve(process.argv[2] ?? join(here, "../docs/research/session2/round3/scripts/k1617/sets/k16-u16-256.json"));
const outPath = resolve(process.argv[3] ?? join(here, "k16-u16/solutions-sheet.html"));

const raw: [number, number][][] = JSON.parse(readFileSync(setPath, "utf8"));
const pieces = raw.map((cs, id) => ({ id, cells: cs.map(([x, y]) => ({ x, y })) }));
const B = makeBoard(4);
const k = pieces.length;

const sols: Int16Array[] = [];
for (const e of solve(B, pieces, { moves: { rotate: true, flip: false }, symmetryBreak: false }))
  if (e.t === "solution") sols.push(Int16Array.from(e.assign));

// group raw solutions into rotation classes
const rot = (c: Cell): Cell => ({ x: -c.y, y: c.x + c.y });
const rotIdx = B.cells.map((c) => B.index.get(cellKey(rot(c)))!);
const rotate = (a: Int16Array) => { const b = new Int16Array(a.length); a.forEach((p, i) => (b[rotIdx[i]] = p)); return b; };
const sig = (a: Int16Array) => a.join(",");
const seen = new Set<string>();
const classes: Int16Array[][] = [];
for (const a of sols) {
  if (seen.has(sig(a))) continue;
  const cls: Int16Array[] = [];
  let r = a;
  for (let t = 0; t < 6; t++) { if (!seen.has(sig(r))) { seen.add(sig(r)); cls.push(r); } r = rotate(r); }
  classes.push(cls);
}

// show each class in the rotation where the largest piece sits the same way every time
const big = pieces.reduce((m, p) => (p.cells.length > pieces[m].cells.length ? p.id : m), 0);
const shapeKey = (a: Int16Array) => {
  const cs = B.cells.filter((_, i) => a[i] === big).sort((p, q) => p.y - q.y || p.x - q.x);
  const c0 = cs[0], s = ((c0.x % 3) + 3) % 3; // 1 = up, 2 = down
  return cs.map((c) => `${c.x - c0.x + s},${c.y - c0.y + s}`).join(";");
};
const target = shapeKey(classes[0][0]);
const reps = classes.map((cls) => cls.find((a) => shapeKey(a) === target) ?? cls[0]);

// geometry: lattice -> page units (y down, same view as the app and the printed tops)
const H = Math.sqrt(3) / 2;
const P = ([i, j]: [number, number]): [number, number] => [i + j / 2, -j * H];
const nb = B.cells.map((c) => vertices(c));
function svgFor(a: Int16Array) {
  // one segment per cell edge whose two sides belong to different pieces (or the board edge)
  const owner = new Map<string, number>(); // edge key -> piece on the first side seen
  const segs: string[] = [];
  const done = new Set<string>();
  B.cells.forEach((_, i) => {
    const v = nb[i];
    for (let e = 0; e < 3; e++) {
      const p = v[e], q = v[(e + 1) % 3];
      const key = [p.join(","), q.join(",")].sort().join("|");
      if (!owner.has(key)) { owner.set(key, a[i]); continue; }
      done.add(key);
      if (owner.get(key) !== a[i]) segs.push(key);
    }
  });
  for (const key of owner.keys()) if (!done.has(key)) segs.push(key); // board edge
  const d = segs.map((key) => {
    const [p, q] = key.split("|").map((s) => P(s.split(",").map(Number) as [number, number]));
    return `M${p[0].toFixed(4)} ${p[1].toFixed(4)}L${q[0].toFixed(4)} ${q[1].toFixed(4)}`;
  }).join("");
  return `<svg viewBox="-4.1 -3.56 8.2 7.12"><path d="${d}"/></svg>`;
}

const cells = reps.map((a, n) => `<figure>${svgFor(a)}<figcaption>${n + 1}</figcaption></figure>`).join("\n");
writeFileSync(outPath, `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Trihex — ${reps.length} solutions</title>
<style>
  @page { size: letter portrait; margin: 0.5in; }
  html, body { margin: 0; background: #fff; color: #000; font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; }
  h1 { font-size: 13pt; font-weight: 500; letter-spacing: 0.04em; text-align: center; margin: 0.1in 0 0.4in; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.42in 0.14in; }
  figure { margin: 0; text-align: center; break-inside: avoid; }
  svg { width: 100%; height: auto; display: block; }
  path { fill: none; stroke: #000; stroke-width: 0.045; stroke-linecap: round; stroke-linejoin: round; }
  figcaption { font-size: 11pt; margin-top: 0.06in; font-variant-numeric: tabular-nums; }
</style></head>
<body><h1>Trihex · ${k} pieces · ${reps.length} solutions</h1>
<div class="grid">
${cells}
</div></body></html>
`);
console.log(`${sols.length} raw solutions -> ${reps.length} classes; wrote ${outPath}`);
