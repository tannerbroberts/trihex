import { type Board, type Cell, trianglePoints, vertices, latticeToScreen, centroidScreen } from '../core/geometry.ts';

const NS = 'http://www.w3.org/2000/svg';
export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Jewel-tone colour for a piece id (golden-angle hue walk). */
export function pieceColor(id: number, light = 62): string {
  const h = (id * 137.508 + 200) % 360;
  return `hsl(${h.toFixed(1)} 72% ${light}%)`;
}

const pts = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');

interface Edge { a: [number, number]; b: [number, number]; c1: number; c2: number }

const edgeCache = new WeakMap<Board, Edge[]>();
export function boardEdges(board: Board): Edge[] {
  let e = edgeCache.get(board);
  if (e) return e;
  const map = new Map<string, Edge>();
  board.cells.forEach((c, i) => {
    const v = vertices(c);
    for (let k = 0; k < 3; k++) {
      const p = v[k], q = v[(k + 1) % 3];
      const key = [p, q].map((x) => x.join(',')).sort().join('|');
      const ex = map.get(key);
      if (ex) ex.c2 = i;
      else map.set(key, { a: latticeToScreen(p), b: latticeToScreen(q), c1: i, c2: -1 });
    }
  });
  e = [...map.values()];
  edgeCache.set(board, e);
  return e;
}

export function boardViewBox(board: Board, pad = 0.35) {
  const n = board.n, h = (Math.sqrt(3) / 2) * n;
  return `${-n - pad} ${-h - pad} ${2 * n + 2 * pad} ${2 * h + 2 * pad}`;
}

/** Path of borders between different owners (and the board rim). */
export function outlinePath(board: Board, owner: ArrayLike<number>, includeEmpty = false): string {
  let d = '';
  for (const e of boardEdges(board)) {
    const o1 = owner[e.c1], o2 = e.c2 >= 0 ? owner[e.c2] : -2;
    if (o1 === o2) continue;
    if (!includeEmpty && o1 < 0 && o2 < 0) continue;
    if (!includeEmpty && o1 < 0 && o2 === -2) continue;
    d += `M${e.a[0].toFixed(3)} ${e.a[1].toFixed(3)}L${e.b[0].toFixed(3)} ${e.b[1].toFixed(3)}`;
  }
  return d;
}

export type ColorOf = (id: number) => string;

/** Interactive board: one polygon per cell plus outline layers. */
export class BoardView {
  el: SVGSVGElement;
  polys: SVGPolygonElement[] = [];
  private outline: SVGPathElement;
  private overlay: SVGGElement;
  constructor(public board: Board, cls = 'board') {
    this.el = svgEl('svg', { viewBox: boardViewBox(board), class: cls });
    const defs = svgEl('defs');
    defs.innerHTML = `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.06" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    this.el.append(defs);
    const rim = svgEl('polygon', { class: 'rim', points: pts(hexCorners(board.n, 0.12)) });
    const cells = svgEl('g', { class: 'cells' });
    board.cells.forEach((c, i) => {
      const p = svgEl('polygon', { points: pts(trianglePoints(c)), class: 'cell', 'data-i': i });
      this.polys.push(p);
      cells.append(p);
    });
    const grid = svgEl('path', { class: 'grid', d: outlinePath(board, board.cells.map((_, i) => i), true) });
    this.outline = svgEl('path', { class: 'outline' });
    this.overlay = svgEl('g', { class: 'overlay' });
    this.el.append(rim, cells, grid, this.outline, this.overlay);
  }
  setOwner(owner: ArrayLike<number>, colorOf: ColorOf, fixedClass?: (id: number) => string | null) {
    for (let i = 0; i < this.polys.length; i++) {
      const o = owner[i];
      const p = this.polys[i];
      if (o >= 0) { p.style.fill = colorOf(o); p.style.stroke = colorOf(o); p.setAttribute('class', 'cell filled ' + (fixedClass?.(o) ?? '')); }
      else { p.style.fill = ''; p.style.stroke = ''; p.setAttribute('class', 'cell'); }
    }
    this.outline.setAttribute('d', outlinePath(this.board, owner));
  }
  /** Temporarily outline a set of cells (e.g. a dead pocket). */
  flash(cells: number[], cls: string, ms = 600) {
    const owner = this.board.cells.map((_, i) => (cells.includes(i) ? 1 : -1));
    const g = svgEl('path', { class: cls, d: outlinePath(this.board, owner) });
    const fill = svgEl('g', { class: cls + '-fill' });
    for (const c of cells) fill.append(svgEl('polygon', { points: pts(trianglePoints(this.board.cells[c])) }));
    this.overlay.append(fill, g);
    if (ms > 0) setTimeout(() => { g.remove(); fill.remove(); }, ms);
    return () => { g.remove(); fill.remove(); };
  }
  clearOverlay() { this.overlay.replaceChildren(); }
  get overlayLayer() { return this.overlay; }
  cellFromEvent(ev: Event): number {
    const t = ev.target as Element;
    const i = t?.getAttribute?.('data-i');
    return i == null ? -1 : Number(i);
  }
  /** Board-space point for client coords. */
  toBoard(clientX: number, clientY: number): [number, number] {
    const m = this.el.getScreenCTM()!.inverse();
    const p = new DOMPoint(clientX, clientY).matrixTransform(m);
    return [p.x, p.y];
  }
}

export function hexCorners(n: number, grow = 0): [number, number][] {
  const r = n + grow;
  return [0, 1, 2, 3, 4, 5].map((k) => [r * Math.cos((Math.PI / 3) * k), -r * Math.sin((Math.PI / 3) * k)] as [number, number]);
}

/** Cheap static SVG string (for galleries). `framed` adds the board rim and a grid in empty cells. */
export function boardThumb(board: Board, owner: ArrayLike<number>, colorOf: ColorOf, framed = false): string {
  let s = `<svg viewBox="${boardViewBox(board, framed ? 0.22 : 0.15)}" class="thumb">`;
  if (framed) s += `<polygon class="thumb-rim" points="${pts(hexCorners(board.n, 0.14))}"/>`;
  board.cells.forEach((c, i) => {
    const o = owner[i];
    const f = o >= 0 ? colorOf(o) : '#1b2142';
    // framed: empty triangles keep a faint grid so the gap reads as slots to fill
    const st = o < 0 && framed ? 'rgba(255,255,255,0.13)' : f;
    s += `<polygon points="${pts(trianglePoints(c))}" fill="${f}" stroke="${st}" stroke-width="${o < 0 && framed ? 0.04 : 0.02}"/>`;
  });
  s += `<path d="${outlinePath(board, owner)}" class="outline"/></svg>`;
  return s;
}

/** Stand-alone SVG of a piece shape, centred in its own viewBox. */
export function pieceSvg(cells: Cell[], color: string, cls = 'piece-svg'): SVGSVGElement {
  const all = cells.flatMap(trianglePoints);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const pad = 0.12;
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) - minX + pad, h = Math.max(...ys) - minY + pad;
  const svg = svgEl('svg', { viewBox: `${minX} ${minY} ${w} ${h}`, class: cls });
  svg.style.setProperty('--w', String(w));
  svg.style.setProperty('--h', String(h));
  const g = svgEl('g');
  for (const c of cells) g.append(svgEl('polygon', { points: pts(trianglePoints(c)), fill: color, stroke: color, 'stroke-width': 0.03 }));
  g.append(svgEl('path', { d: shapeOutline(cells), class: 'outline' }));
  svg.append(g);
  return svg;
}

/** Outline of a free-standing shape (edges not shared by two of its cells). */
export function shapeOutline(cells: Cell[]): string {
  const count = new Map<string, [[number, number], [number, number], number]>();
  for (const c of cells) {
    const v = vertices(c);
    for (let k = 0; k < 3; k++) {
      const p = v[k], q = v[(k + 1) % 3];
      const key = [p, q].map((x) => x.join(',')).sort().join('|');
      const ex = count.get(key);
      if (ex) ex[2]++; else count.set(key, [p, q, 1]);
    }
  }
  let d = '';
  for (const [p, q, n] of count.values()) if (n === 1) {
    const a = latticeToScreen(p), b = latticeToScreen(q);
    d += `M${a[0].toFixed(3)} ${a[1].toFixed(3)}L${b[0].toFixed(3)} ${b[1].toFixed(3)}`;
  }
  return d;
}

export { centroidScreen };
